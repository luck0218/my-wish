import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ApiError, api } from "../lib/api";
import { clearOwnerToken, ownerApi, ownerToken, setOwnerToken } from "../owner/ownerApi";
import { Avatar, StarIcon, dateKo, forgetSettings, type Profile } from "../components/sky";
import { PhotoCropper } from "../components/PhotoCropper";
import { pagesConfig } from "../pages-hosting/config";
import { BoldButton, Rich, wrapBold } from "../components/rich";
import { BackgroundForm, RulesForm } from "./AdminSettings";

type Question = { id: number | string; body: string; answer: string | null; answered_at: string | null; created_at: string };
type Wish = { id: number | string; body: string; is_read: number; created_at: string };
type Tab = "questions" | "wishes" | "profile" | "rules" | "background";

const ink = "text-[#11009E]";
const isPages = import.meta.env.MODE === "pages";

function PagesGate({ onIn }: { onIn: () => void }) {
  const [checking, setChecking] = useState(true);
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    import("../pages-hosting/backend").then(m => m.ownerSession()).then(ok => {
      if (active && ok) onIn();
    }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [onIn]);
  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChecking(true);
    setError("");
    try {
      if (await (await import("../pages-hosting/backend")).ownerLogin(id, password)) onIn();
    } catch (e) { setError((e as Error).message); }
    finally { setPassword(""); setChecking(false); }
  };
  return (
    <main className={`dream-bg grid min-h-dvh place-items-center px-5 ${ink}`}>
      <section className="w-full max-w-sm rounded-[28px] bg-white/80 p-6 shadow-sm [word-break:keep-all]">
        <h1 className="text-xl font-bold">로그인</h1>
        {error && <p role="alert" className="mt-3 text-sm text-[#A6223D]">{error}</p>}
        <form onSubmit={login} className="grid gap-2">
        {pagesConfig.provider === "supabase" && <>
          <label htmlFor="pages-id">아이디</label>
          <input id="pages-id" autoComplete="username" autoCapitalize="none" required value={id} onChange={e => setId(e.target.value)} className="rounded-xl bg-[#F1EDFF] p-3" />
          <label htmlFor="pages-password">비밀번호</label>
          <input id="pages-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="rounded-xl bg-[#F1EDFF] p-3" />
        </>}
        <button type="submit" disabled={checking} className="mt-4 w-full rounded-2xl bg-[#11009E] py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60">
          {checking ? "계정을 확인하고 있어요…" : pagesConfig.provider === "firebase" ? "Google 계정으로 로그인" : "로그인"}
        </button>
        </form>
      </section>
    </main>
  );
}

function Gate({ onIn }: { onIn: () => void }) {
  const [state, setState] = useState<{ checking: boolean; error?: string }>({ checking: !!ownerToken() });

  const check = useCallback(async () => {
    setState({ checking: true });
    try {
      await ownerApi("/api/admin/check");
      onIn();
    } catch (e) {
      clearOwnerToken();
      setState({ checking: false, error: e instanceof ApiError && e.status === 404 ? "비밀번호가 맞지 않아요" : (e as Error).message });
    }
  }, [onIn]);

  useEffect(() => { if (ownerToken()) void check(); }, [check]);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get("token") ?? "");
    if (!v) return setState({ checking: false, error: "비밀번호를 적어 주세요" });
    setOwnerToken(v);
    void check();
  };

  return (
    <main className={`dream-bg grid min-h-dvh place-items-center px-5 ${ink}`}>
      <form onSubmit={submit} className="w-full max-w-sm rounded-[28px] bg-white/80 p-6 backdrop-blur-md shadow-[0_20px_60px_-25px_rgba(73,66,228,0.4)]" noValidate>
        <h1 className="text-xl font-bold">로그인</h1>
        <label htmlFor="token" className="mt-5 block text-sm font-semibold">관리자 비밀번호</label>
        <input id="token" name="token" type="password" autoComplete="current-password" className="mt-2 w-full rounded-2xl bg-[#F1EDFF] px-4 py-3 outline-none focus:ring-2 focus:ring-[#11009E]" />
        {state.error && <p role="alert" className="mt-2 text-sm text-[#C2334D]">{state.error}</p>}
        <button disabled={state.checking} className="mt-4 w-full rounded-2xl bg-[#11009E] py-3 font-semibold text-white disabled:opacity-60">
          {state.checking ? "확인하고 있어요…" : "들어가기"}
        </button>
      </form>
    </main>
  );
}

function QuestionItem({ q, onChange, onDelete }: { q: Question; onChange: (q: Question) => void; onDelete: () => void }) {
  const [draft, setDraft] = useState(q.answer ?? "");
  const [editing, setEditing] = useState(!q.answer);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const answerBox = useRef<HTMLTextAreaElement>(null);

  const save = async (answer: string) => {
    setBusy(true);
    try {
      const r = await ownerApi<{ row: Question }>(`/api/admin/questions/${q.id}`, { method: "PATCH", body: JSON.stringify({ answer }) });
      onChange(r.row);
      setEditing(!r.row.answer);
    } catch (e) { alert((e as Error).message); }
    setBusy(false);
  };

  return (
    <li className="rounded-[24px] bg-white/80 p-5 backdrop-blur-md">
      <div className="flex items-start justify-between gap-3">
        <p className="whitespace-pre-wrap text-[16px] font-semibold leading-snug" style={{ wordBreak: "keep-all" }}><Rich text={q.body} strongClass="font-extrabold" /></p>
        <span className="shrink-0 text-xs text-[#6C6FC0]">{dateKo(q.created_at)}</span>
      </div>
      {editing ? (
        <div className="mt-3">
          <label htmlFor={`a${q.id}`} className="sr-only">답변</label>
          <textarea id={`a${q.id}`} ref={answerBox} rows={3} value={draft} onChange={e => setDraft(e.target.value)} placeholder="답변을 적으면 첫 화면에 공개돼요"
            className="w-full resize-none rounded-2xl bg-[#F1EDFF] p-3 text-[15px] leading-relaxed outline-none focus:ring-2 focus:ring-[#11009E]" />
          <div className="mt-2 flex items-center gap-2">
            <BoldButton onClick={() => wrapBold(answerBox.current, draft, setDraft)} />
            <button disabled={busy || !draft.trim()} onClick={() => void save(draft)} className="rounded-xl bg-[#11009E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">답변 올리기</button>
            {q.answer && <button onClick={() => { setDraft(q.answer ?? ""); setEditing(false); }} className="rounded-xl px-3 py-2 text-sm text-[#4942E4]">취소</button>}
          </div>
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-wrap border-l-2 border-[#F5C84B] pl-3 leading-relaxed text-[#1B1366]"><Rich text={q.answer ?? ""} /></p>
      )}
      <div className="mt-3 flex flex-wrap gap-1 text-sm">
        {!editing && <button onClick={() => setEditing(true)} className="rounded-lg px-2 py-1 text-[#4942E4] hover:bg-[#F1EDFF]">답변 고치기</button>}
        {q.answer && <button disabled={busy} onClick={() => { setDraft(""); void save(""); }} className="rounded-lg px-2 py-1 text-[#4942E4] hover:bg-[#F1EDFF]">공개 내리기</button>}
        <button onClick={() => (confirmDel ? onDelete() : setConfirmDel(true))} onBlur={() => setConfirmDel(false)}
          className="ml-auto rounded-lg px-2 py-1 text-[#C2334D] hover:bg-[#FCEEF1]">{confirmDel ? "한 번 더 누르면 삭제" : "삭제"}</button>
      </div>
    </li>
  );
}

function Questions() {
  const [rows, setRows] = useState<Question[] | null>(null);
  const [filter, setFilter] = useState<"todo" | "done">("todo");
  useEffect(() => { ownerApi<{ rows: Question[] }>("/api/admin/questions").then(r => setRows(r.rows), e => alert(e.message)); }, []);
  if (!rows) return <p className="text-[#4942E4]">불러오는 중…</p>;
  const shown = rows.filter(r => (filter === "todo" ? !r.answer : !!r.answer));
  const todo = rows.filter(r => !r.answer).length;
  return (
    <>
      <div className="flex gap-2" role="tablist">
        {([["todo", `답변 기다리는 질문 ${todo}`], ["done", `답변한 질문 ${rows.length - todo}`]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === k ? "bg-[#11009E] text-white" : "bg-white text-[#4942E4]"}`}>{l}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="mt-6 text-center text-[#4942E4]">{filter === "todo" ? "새 질문이 없어요." : "아직 답변한 질문이 없어요."}</p>}
      <ul className="mt-4 space-y-3">
        {shown.map(q => (
          <QuestionItem key={q.id} q={q}
            onChange={n => setRows(rs => rs!.map(r => (r.id === n.id ? n : r)))}
            onDelete={() => ownerApi(`/api/admin/questions/${q.id}`, { method: "DELETE" }).then(() => setRows(rs => rs!.filter(r => r.id !== q.id)), e => alert(e.message))} />
        ))}
      </ul>
    </>
  );
}

function WishSwitch() {
  const [open, setOpen] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ wishesOpen: boolean }>("/api/settings").then(r => setOpen(r.wishesOpen !== false), () => setOpen(true)); }, []);
  const toggle = async () => {
    if (open === null) return;
    setBusy(true);
    try {
      const r = await ownerApi<{ wishesOpen: boolean }>("/api/admin/wish-box", { method: "PUT", body: JSON.stringify({ open: !open }) });
      setOpen(r.wishesOpen);
      forgetSettings();
    } catch (e) { alert((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="flex items-center gap-3 rounded-[22px] border border-[#C4B0FF]/25 bg-white/[0.06] p-4">
      <div className="min-w-0 flex-1">
        <p id="wish-switch" className="font-semibold">별에게 소원 빌기 {open === null ? "" : open ? "열림" : "닫힘"}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-[#B8ADE8]" style={{ wordBreak: "keep-all" }}>
          {open === false ? "방문자에게 「지금은 소원 비는 게 불가능해요!」가 보여요." : "방문자가 소원을 보낼 수 있어요."}
        </p>
      </div>
      <button type="button" role="switch" aria-checked={!!open} aria-labelledby="wish-switch" disabled={busy || open === null} onClick={() => void toggle()}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${open ? "bg-[#F5C84B]" : "bg-white/20"}`}>
        <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-[left] ${open ? "left-7" : "left-1"}`} />
      </button>
    </div>
  );
}

function Wishes({ onCount }: { onCount: (n: number) => void }) {
  const [rows, setRows] = useState<Wish[] | null>(null);
  useEffect(() => { ownerApi<{ rows: Wish[] }>("/api/admin/wishes").then(r => setRows(r.rows), e => alert(e.message)); }, []);
  useEffect(() => { if (rows) onCount(rows.filter(r => !r.is_read).length); }, [rows, onCount]);
  if (!rows) return <p className="text-[#C4B0FF]">불러오는 중…</p>;
  const setRead = (w: Wish, is_read: boolean) =>
    ownerApi<{ row: Wish }>(`/api/admin/wishes/${w.id}`, { method: "PATCH", body: JSON.stringify({ is_read }) })
      .then(r => setRows(rs => rs!.map(x => (x.id === w.id ? r.row : x))), e => alert(e.message));
  const del = (w: Wish) => {
    if (!confirm("이 소원을 지울까요? 되돌릴 수 없어요.")) return;
    ownerApi(`/api/admin/wishes/${w.id}`, { method: "DELETE" }).then(() => setRows(rs => rs!.filter(x => x.id !== w.id)), e => alert(e.message));
  };
  return (
    <div className="night-bg rounded-[28px] p-4 text-[#ECE6FF] shadow-[0_20px_60px_-20px_rgba(17,0,158,0.45)] sm:p-6">
      <WishSwitch />
      <p className="mt-4 text-sm text-[#B8ADE8]">별에게 들어온 소원이에요. 방문자에게는 보이지 않아요.</p>
      {rows.length === 0 && <p className="py-10 text-center text-[#B8ADE8]">아직 빈 소원이 없어요.</p>}
      <ul className="mt-4 space-y-3">
        {rows.map(w => (
          <li key={w.id} className={`rounded-[22px] border p-4 ${w.is_read ? "border-white/[0.06] bg-white/[0.02] opacity-75" : "border-[#C4B0FF]/25 bg-[#C4B0FF]/[0.07] shadow-[0_0_24px_-6px_rgba(196,176,255,0.35)] backdrop-blur-sm"}`}>
            <div className="flex items-center gap-2 text-xs text-[#9F95D6]">
              {!w.is_read && <span className="inline-flex items-center gap-1 rounded-full border border-[#F5D98A]/30 bg-[#F5D98A]/10 px-2 py-0.5 font-semibold text-[#F5D98A]"><StarIcon className="size-3" />새 소원</span>}
              <span>{dateKo(w.created_at)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-[16px] leading-[1.9]" style={{ wordBreak: "keep-all" }}>{w.body}</p>
            <div className="mt-2 flex gap-1 text-sm">
              <button onClick={() => void setRead(w, !w.is_read)} className="rounded-lg px-2 py-1 text-[#B8ADE8] hover:bg-white/[0.06]">{w.is_read ? "안 읽음으로" : "읽음으로 표시"}</button>
              <button onClick={() => del(w)} className="ml-auto rounded-lg px-2 py-1 text-[#E8A6C0] hover:bg-white/[0.06]">삭제</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 다시 조정할 때 쓸 원본: 긴 변 1000px 로 줄인 사진. */
async function shrinkOriginal(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally { URL.revokeObjectURL(url); }
}

type AdminProfile = Profile & { photo_src: string };

function ProfileForm() {
  const [p, setP] = useState<AdminProfile | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [crop, setCrop] = useState<string | null>(null);
  useEffect(() => { ownerApi<{ profile: AdminProfile }>("/api/admin/profile").then(r => setP(r.profile), e => setMsg({ ok: false, text: e.message })); }, []);
  if (!p) return <p className={msg ? "text-[#C2334D]" : "text-[#4942E4]"}>{msg?.text ?? "불러오는 중…"}</p>;

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ ok: false, text: "사진 파일을 골라 주세요" });
    setMsg(null);
    try {
      const src = await shrinkOriginal(f);
      setCrop(src);
    } catch { setMsg({ ok: false, text: "이 사진은 열 수 없어요. 다른 사진을 골라 주세요" }); }
  };
  const closeCrop = () => setCrop(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await ownerApi<{ profile: AdminProfile }>("/api/admin/profile", { method: "PUT", body: JSON.stringify(p) });
      setP(r.profile);
      setMsg({ ok: true, text: "프로필을 저장했어요" });
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
    setBusy(false);
  };

  return (
    <form onSubmit={save} className="rounded-[28px] bg-white/80 p-5 backdrop-blur-md sm:p-6" noValidate>
      {crop && (
        <PhotoCropper
          src={crop}
          onCancel={closeCrop}
          onDone={photo => { setP({ ...p, photo, photo_src: crop }); closeCrop(); setMsg({ ok: true, text: "사진을 맞췄어요. 「프로필 저장」을 눌러야 반영돼요" }); }}
        />
      )}
      <div className="flex items-center gap-4">
        <Avatar profile={p} size={88} />
        <div className="flex flex-col gap-2">
          <label className="cursor-pointer rounded-xl bg-[#F1EDFF] px-4 py-2 text-sm font-semibold focus-within:ring-2 focus-within:ring-[#11009E]">
            사진 바꾸기
            <input type="file" accept="image/*" className="sr-only" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {p.photo && <button type="button" onClick={() => setCrop(p.photo_src || p.photo)} className="rounded-xl border border-[#C4B0FF] px-4 py-2 text-sm font-semibold">위치·크기 조정</button>}
          {p.photo && <button type="button" onClick={() => setP({ ...p, photo: "", photo_src: "" })} className="text-left text-sm text-[#4942E4]">사진 빼기</button>}
        </div>
      </div>
      <label htmlFor="nick" className="mt-6 block text-sm font-semibold">닉네임 *</label>
      <input id="nick" maxLength={30} value={p.nickname} onChange={e => setP({ ...p, nickname: e.target.value })} className="mt-2 w-full rounded-2xl bg-[#F1EDFF] px-4 py-3 outline-none focus:ring-2 focus:ring-[#11009E]" />
      <label htmlFor="bio" className="mt-4 block text-sm font-semibold">한 줄 소개</label>
      <input id="bio" maxLength={120} value={p.bio} onChange={e => setP({ ...p, bio: e.target.value })} className="mt-2 w-full rounded-2xl bg-[#F1EDFF] px-4 py-3 outline-none focus:ring-2 focus:ring-[#11009E]" />
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-3 text-sm ${msg.ok ? "text-[#1B1366]" : "text-[#C2334D]"}`}>{msg.text}</p>}
      <button disabled={busy} className="mt-5 w-full rounded-2xl bg-[#11009E] py-3 font-semibold text-white disabled:opacity-60">{busy ? "저장하는 중…" : "프로필 저장"}</button>
    </form>
  );
}

export default function Admin() {
  const [inside, setInside] = useState(false);
  const [tab, setTab] = useState<Tab>("questions");
  const [unread, setUnread] = useState(0);
  const onIn = useCallback(() => setInside(true), []);
  useEffect(() => {
    if (inside) ownerApi<{ rows: Wish[] }>("/api/admin/wishes").then(r => setUnread(r.rows.filter(w => !w.is_read).length), () => {});
  }, [inside]);
  if (!inside) return isPages ? <PagesGate onIn={onIn} /> : <Gate onIn={onIn} />;

  const tabs: [Tab, string][] = [["questions", "질문"], ["wishes", unread ? `소원 ${unread}` : "소원"], ["profile", "프로필"], ["rules", "규칙"], ["background", "배경"]];
  return (
    <div className={`dream-bg min-h-dvh ${ink}`}>
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-5">
        <h1 className="text-lg font-bold">답변자 관리</h1>
        <div className="flex gap-3 text-sm">
          <Link to="/" className="text-[#4942E4] underline-offset-4 hover:underline">질문함 보기</Link>
          <button onClick={() => {
            if (isPages) {
              void import("../pages-hosting/backend").then(m => m.ownerLogout()).then(() => setInside(false)).catch(() => alert("로그아웃하지 못했어요. 다시 시도해 주세요."));
            } else { clearOwnerToken(); setInside(false); }
          }} className="text-[#4942E4]">나가기</button>
        </div>
      </header>
      <nav className="mx-auto mt-5 flex max-w-2xl gap-1 px-5" aria-label="관리 메뉴">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined}
            className={`flex-1 whitespace-nowrap rounded-2xl py-3 text-[14px] font-semibold sm:text-[15px] ${tab === k ? "bg-white shadow-[0_1px_0_#C4B0FF]" : "text-[#4942E4]"}`}>
            {k === "wishes" && <StarIcon className="mr-1 inline size-4 text-[#E0AE2B]" />}{l}
          </button>
        ))}
      </nav>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-5">
        {tab === "questions" && <Questions />}
        {tab === "wishes" && <Wishes onCount={setUnread} />}
        {tab === "profile" && <ProfileForm />}
        {tab === "rules" && <RulesForm />}
        {tab === "background" && <BackgroundForm />}
      </main>
    </div>
  );
}
