import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInAnonymously, signInWithPopup, signOut } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, getFirestore, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type DocumentSnapshot, type Timestamp } from "firebase/firestore/lite";
import { defaultProfile } from "../content";
import { missingSetup, notOwner, PageError } from "./backend";
import { pagesConfig } from "./config";
import { cleanBackground, cleanRules, readSettings } from "./settings";

const config = pagesConfig.firebase;
function services() {
  if (!Object.values(config).every(Boolean)) throw missingSetup();
  const app = initializeApp(config);
  return { db: getFirestore(app), auth: getAuth(app) };
}

export async function ownerSession() {
  const { auth, db } = services();
  await auth.authStateReady();
  if (!auth.currentUser || auth.currentUser.isAnonymous) return false;
  return (await getDoc(doc(db, "operators", auth.currentUser.uid))).exists();
}

export async function ownerLogin() {
  const { auth } = services();
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch { throw new PageError("Google 로그인을 완료하지 못했어요. 팝업이 허용되어 있는지 확인해 주세요."); }
  if (!await ownerSession()) {
    await signOut(auth);
    throw notOwner();
  }
  return true;
}

export async function ownerLogout() { await signOut(services().auth); }

let visitorSignIn: Promise<unknown> | undefined;
const iso = (t: Timestamp | null | undefined) => t?.toDate().toISOString() ?? null;
function row(d: DocumentSnapshot) {
  const x = d.data();
  if (!x) throw new PageError("이미 삭제된 글이에요.");
  return { id: d.id, body: x.body, answer: x.answer ?? null, answered_at: iso(x.answered_at), created_at: iso(x.created_at), is_read: x.is_read ? 1 : 0 };
}

export async function request(path: string, method: string, input: Record<string, unknown>) {
  const { db, auth } = services();
  const profileRef = doc(db, "profile", "public");
  const privateRef = doc(db, "profile", "original");
  const admin = path.startsWith("/api/admin/");
  const [, , section, adminSection, id] = path.split("/");
  const group = admin ? adminSection : section;

  if (group === "profile") {
    if (method === "PUT" && admin) {
      const p = { nickname: text(input.nickname), bio: text(input.bio), photo: text(input.photo) };
      const photo_src = p.photo ? text(input.photo_src) || p.photo : "";
      if (!p.nickname) throw new PageError("닉네임을 적어 주세요.");
      if (photo_src.length > 950_000) throw new PageError("사진이 너무 커요. 다른 사진을 골라 주세요.");
      const batch = writeBatch(db);
      batch.set(profileRef, p);
      batch.set(privateRef, { photo_src });
      await batch.commit();
      return { profile: { ...p, photo_src } };
    }
    const [p, original] = await Promise.all([getDoc(profileRef), admin ? getDoc(privateRef) : null]);
    return { profile: { ...(p.data() ?? { ...defaultProfile, photo: "" }), ...(admin ? { photo_src: original?.data()?.photo_src ?? "" } : {}) } };
  }

  if (path === "/api/settings") {
    const [r, b, w] = await Promise.all(["rules", "background", "wish_box"].map(k => getDoc(doc(db, "settings", k))));
    return readSettings(r.data()?.value, b.data()?.value, w.data()?.open);
  }
  if (admin && method === "PUT" && (group === "rules" || group === "background" || group === "wish-box")) {
    if (!await ownerSession()) throw notOwner();
    if (group === "rules") {
      const items = cleanRules(input.rules);
      await setDoc(doc(db, "settings", "rules"), { value: JSON.stringify(items) });
      return { rules: items };
    }
    if (group === "background") {
      const value = cleanBackground(input, true);
      await setDoc(doc(db, "settings", "background"), { value: JSON.stringify(value) });
      return { background: value };
    }
    const open = input.open !== false;
    await setDoc(doc(db, "settings", "wish_box"), { open });
    return { wishesOpen: open };
  }

  if (path === "/api/answers") {
    const docs = await getDocs(query(collection(db, "questions"), where("published", "==", true), orderBy("answered_at", "desc"), limit(200)));
    return { rows: docs.docs.map(row) };
  }

  if (admin && group === "check") {
    if (!await ownerSession()) throw notOwner();
    return { ok: true };
  }

  if (group !== "questions" && group !== "wishes") throw new PageError("이 기능은 사용할 수 없어요.");
  const list = collection(db, group);
  if (!admin && method === "POST") {
    const body = text(input.body);
    if (!body || body.length > (group === "questions" ? 500 : 1000)) throw new PageError("보낼 글의 길이를 확인해 주세요.");
    await auth.authStateReady();
    if (!auth.currentUser) {
      visitorSignIn ??= signInAnonymously(auth).finally(() => { visitorSignIn = undefined; });
      await visitorSignIn;
    }
    const uid = auth.currentUser?.uid;
    if (!uid) throw new PageError("익명 전송을 시작할 수 없어요.");
    const entry = doc(list);
    const batch = writeBatch(db);
    batch.set(entry, group === "questions"
      ? { body, created_at: serverTimestamp(), published: false, answer: null, answered_at: null }
      : { body, created_at: serverTimestamp(), is_read: false });
    batch.set(doc(db, "submission_limits", uid), { at: serverTimestamp(), group, entry: entry.id });
    try { await batch.commit(); }
    catch (e) {
      if ((e as { code?: string }).code === "permission-denied" && group === "wishes" && (await getDoc(doc(db, "settings", "wish_box"))).data()?.open === false)
        throw new PageError("지금은 소원 비는 게 불가능해요!");
      if ((e as { code?: string }).code === "permission-denied") throw new PageError("글을 보내지 못했어요. 연달아 보냈다면 잠시 기다린 뒤 다시 시도해 주세요.");
      throw e;
    }
    return { id: entry.id, ok: true };
  }
  if (!admin) throw notOwner();
  if (!id && method === "GET") return { rows: (await getDocs(query(list, orderBy("created_at", "desc"), limit(1000)))).docs.map(row) };
  if (!id) throw new PageError("글을 찾을 수 없어요.");
  const entry = doc(list, id);
  if (method === "DELETE") { await deleteDoc(entry); return { ok: true }; }
  if (group === "questions") {
    const answer = text(input.answer);
    const old = await getDoc(entry);
    await updateDoc(entry, { answer: answer || null, published: !!answer, answered_at: answer ? old.data()?.answered_at ?? serverTimestamp() : null });
  } else {
    await updateDoc(entry, { is_read: !!input.is_read });
  }
  return { row: row(await getDoc(entry)) };
}

const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
