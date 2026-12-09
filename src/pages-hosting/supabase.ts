import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { defaultProfile } from "../content";
import { missingSetup, notOwner, PageError } from "./backend";
import { pagesConfig } from "./config";
import { cleanBackground, cleanRules, readSettings } from "./settings";

let client: SupabaseClient | undefined;
let visitorSignIn: Promise<unknown> | undefined;
function db() {
  const { url, publishableKey } = pagesConfig.supabase;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !/^sb_publishable_/.test(publishableKey)) throw missingSetup();
  return client ??= createClient(url, publishableKey, { auth: { flowType: "pkce" } });
}
function check<T extends { data?: unknown; error: { message: string } | null }>(r: T): T["data"] {
  if (r.error?.message === "askbox_wishes_closed") throw new PageError("지금은 소원 비는 게 불가능해요!");
  if (r.error?.message === "askbox_slow_down") throw new PageError("연달아 보냈다면 잠시 기다린 뒤 다시 시도해 주세요.");
  if (r.error) throw new PageError("요청을 완료할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
  return r.data;
}

export async function ownerSession() {
  const c = db();
  if (!check(await c.auth.getSession()).session) return false;
  return check(await c.rpc("askbox_is_owner")) === true;
}

export async function ownerLogin(id: string, password: string) {
  const message = "아이디 또는 비밀번호를 확인해 주세요.";
  if (id.trim().toLowerCase() !== "admin" || !password) throw new PageError(message);
  const c = db();
  const result = await c.auth.signInWithPassword({ email: "askbox-admin@example.com", password });
  if (result.error) throw new PageError(message);
  try {
    if (await ownerSession()) return true;
    throw notOwner();
  } catch (error) {
    await ownerLogout();
    throw error;
  }
}

export async function ownerLogout() { check(await db().auth.signOut({ scope: "local" })); }

export async function request(path: string, method: string, input: Record<string, unknown>) {
  const c = db();
  const admin = path.startsWith("/api/admin/");
  const [, , section, adminSection, id] = path.split("/");
  const group = admin ? adminSection : section;
  if (group === "profile") {
    if (method === "PUT" && admin) {
      const p = { nickname: text(input.nickname), bio: text(input.bio), photo: text(input.photo) };
      if (!p.nickname) throw new PageError("닉네임을 적어 주세요.");
      const photo_src = p.photo ? text(input.photo_src) || p.photo : "";
      if (photo_src.length > 950_000) throw new PageError("사진이 너무 커요. 다른 사진을 골라 주세요.");
      check(await c.rpc("askbox_save_profile", { ...p, original: photo_src }));
      return { profile: { ...p, photo_src } };
    }
    const [p, original] = await Promise.all([
      c.from("askbox_profile").select("nickname,bio,photo").eq("id", true).maybeSingle(),
      admin ? c.from("askbox_original").select("photo_src").eq("id", true).maybeSingle() : null,
    ]);
    return { profile: { ...(check(p) ?? { ...defaultProfile, photo: "" }), ...(original ? { photo_src: check(original)?.photo_src ?? "" } : {}) } };
  }
  if (path === "/api/settings") {
    const rows = check(await c.from("askbox_settings").select("key,value")) as { key: string; value: unknown }[] | null;
    const get = (k: string) => rows?.find(r => r.key === k)?.value;
    const json = (v: unknown) => (v === undefined ? undefined : JSON.stringify(v));
    return readSettings(json(get("rules")), json(get("background")), get("wish_box"));
  }
  if (admin && method === "PUT" && (group === "rules" || group === "background" || group === "wish-box")) {
    if (!await ownerSession()) throw notOwner();
    const save = async (key: string, value: unknown) => { check(await c.from("askbox_settings").upsert({ key, value })); };
    if (group === "rules") { const items = cleanRules(input.rules); await save("rules", items); return { rules: items }; }
    if (group === "background") { const value = cleanBackground(input, true); await save("background", value); return { background: value }; }
    const open = input.open !== false;
    await save("wish_box", open);
    return { wishesOpen: open };
  }
  if (path === "/api/answers") {
    return { rows: check(await c.from("askbox_questions").select("*").not("answered_at", "is", null).order("answered_at", { ascending: false }).limit(200)) };
  }
  if (admin && group === "check") {
    if (!await ownerSession()) throw notOwner();
    return { ok: true };
  }
  if (group !== "questions" && group !== "wishes") throw new PageError("이 기능은 사용할 수 없어요.");
  if (!admin && method === "POST") {
    const body = text(input.body);
    if (!body || body.length > (group === "questions" ? 500 : 1000)) throw new PageError("보낼 글의 길이를 확인해 주세요.");
    if (!check(await c.auth.getSession()).session) {
      visitorSignIn ??= c.auth.signInAnonymously().then(check).finally(() => { visitorSignIn = undefined; });
      await visitorSignIn;
    }
    return { id: check(await c.rpc("askbox_submit", { kind: group, body })), ok: true };
  }
  if (!admin || !await ownerSession()) throw notOwner();
  const table = c.from(`askbox_${group}`);
  if (!id) return { rows: check(await table.select("*").order("created_at", { ascending: false }).limit(1000)) };
  if (method === "DELETE") { check(await table.delete().eq("id", id)); return { ok: true }; }
  const row = group === "questions"
    ? check(await c.rpc("askbox_answer", { question_id: id, reply: text(input.answer) }))
    : check(await table.update({ is_read: input.is_read ? 1 : 0 }).eq("id", id).select().single());
  if (!row) throw new PageError("이미 삭제된 글이에요.");
  return { row };
}

const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
