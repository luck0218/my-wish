import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { ownerApi } from "../owner/ownerApi";
import { Avatar, Composer, TopBar, dateTimeKo, useProfile, useSettings } from "../components/sky";
import { Backdrop, Rich, chatStyles, plain } from "../components/rich";

type Question = { id: number | string; body: string; answer: string | null; answered_at: string | null; created_at: string };
type Mine = { id: number | string; body: string; at: string };

const IS_PAGES = import.meta.env.MODE === "pages";
const MINE = IS_PAGES ? `asked.pages.v1:${location.pathname}` : "asked.v1";
const readMine = (): Mine[] => { try { return JSON.parse(localStorage.getItem(MINE) ?? "[]"); } catch { return []; } };
const saveMine = (m: Mine[]) => { try { localStorage.setItem(MINE, JSON.stringify(m.slice(-50))); } catch { /* 저장소가 막히면 이번 화면에만 */ } };

type Look = ReturnType<typeof chatStyles>;

function Mine({ children, meta, id, look }: { children: string; meta: string; id?: string; look: Look }) {
  return (
    <div className="flex flex-col items-end">
      <p id={id} className="max-w-[78%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-[#4942E4] px-4 py-2.5 text-[15px] leading-[1.6] text-white" style={{ wordBreak: "keep-all", ...look.q }}>
        <Rich text={children} />
      </p>
      <span className="mt-1 pr-1 text-[11px] text-[#6C6FC0]" style={look.meta}>{meta}</span>
    </div>
  );
}

function jumpTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
}

export default function Chat() {
  const profile = useProfile();
  const settings = useSettings();
  const look = chatStyles(settings?.background.colors);
  const [rows, setRows] = useState<Question[] | null>(null);
  const [mine, setMine] = useState<Mine[]>(readMine);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [owner, setOwner] = useState(false);
  const [editing, setEditing] = useState<Question["id"] | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [replyError, setReplyError] = useState("");
  useEffect(() => {
    if (import.meta.env.MODE !== "pages") return;
    let active = true;
    void import("../pages-hosting/backend").then(m => m.ownerSession()).then(ok => {
      if (active) setOwner(ok);
    }).catch(() => { if (active) setOwner(false); });
    return () => { active = false; };
  }, []);
  const reply = async (id: Question["id"]) => {
    if (!owner || saving || deleting !== null || !draft.trim()) return;
    setSaving(true);
    setReplyError("");
    try {
      const { row } = await ownerApi<{ row: Question }>(`/api/admin/questions/${id}`, {
        method: "PATCH", body: JSON.stringify({ answer: draft.trim() }),
      });
      setRows(current => current?.map(q => q.id === id ? row : q) ?? [row]);
      setEditing(null);
    } catch (error) { setReplyError((error as Error).message); }
    finally { setSaving(false); }
  };
  const [deleting, setDeleting] = useState<Question["id"] | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const deleteQuestion = async (id: Question["id"]) => {
    if (!owner || saving || deleting !== null || !window.confirm("이 질문을 삭제할까요? 달린 답변도 함께 삭제돼요.")) return;
    setDeleting(id);
    setDeleteError("");
    try {
      await ownerApi(`/api/admin/questions/${id}`, { method: "DELETE" });
      setRows(current => current?.filter(q => q.id !== id) ?? []);
      setEditing(current => current === id ? null : current);
    } catch (error) { setDeleteError((error as Error).message); }
    finally { setDeleting(null); }
  };
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let request = 0;
    const refresh = () => {
      const current = ++request;
      void api<{ rows: Question[] }>("/api/answers").then(r => {
        if (active && current === request) { setRows([...r.rows].reverse()); setLoadError(""); }
      }, e => {
        if (active && current === request) setLoadError(e.message);
      });
    };
    refresh();
    if (IS_PAGES) window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, []);

  const visibleIds = new Set(rows?.map(r => r.id));
  const pending = IS_PAGES ? [] : mine.filter(m => !visibleIds.has(m.id));

  useEffect(() => {
    if (rows) end.current?.scrollIntoView({ block: "end" });
  }, [rows, pending.length]);

  const send = async (body: string) => {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ id: number | string }>("/api/questions", { method: "POST", body: JSON.stringify({ body }) });
      const at = new Date().toISOString();
      if (IS_PAGES) {
        setRows(current => current?.some(q => q.id === r.id) ? current : [...(current ?? []), {
          id: r.id, body, answer: null, answered_at: null, created_at: at,
        }]);
      } else {
        const next = [...mine, { id: r.id, body, at }];
        setMine(next);
        saveMine(next);
      }
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dream-bg relative isolate flex min-h-dvh flex-col text-[#11009E]">
      <Backdrop bg={settings?.background ?? null} tone="light" />
      <TopBar profile={profile} back />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-6">
        {loadError && <p role="status" className="mt-4 rounded-2xl bg-white px-4 py-3 text-sm leading-relaxed text-[#A6223D] [word-break:keep-all]">{loadError}</p>}

        {deleteError && <p role="alert" className="mt-4 text-sm text-[#A6223D]">{deleteError}</p>}
        <ol className="space-y-6 pt-6" aria-label="대화">
          {rows?.map(it => (
            <li key={it.id} className="space-y-2">
              <Mine id={`q${it.id}`} look={look} meta={dateTimeKo(it.created_at)}>{it.body}</Mine>
              {owner && (
                <div className="flex flex-col items-end gap-2">
                  {!it.answer && (editing === it.id ? (
                    <form className="grid w-full max-w-sm gap-2" onSubmit={e => { e.preventDefault(); void reply(it.id); }}>
                      <textarea aria-label="답변" maxLength={2000} rows={3} value={draft} onChange={e => setDraft(e.target.value)} className="rounded-xl bg-white p-3" />
                      {replyError && <p role="alert" className="text-sm text-[#A6223D]">{replyError}</p>}
                      <div className="flex justify-end gap-2">
                        <button type="button" disabled={saving} onClick={() => setEditing(null)}>취소</button>
                        <button type="submit" disabled={saving || !draft.trim()} className="rounded-xl bg-[#11009E] px-3 py-2 text-white">답변 올리기</button>
                      </div>
                    </form>
                  ) : <button type="button" disabled={saving} onClick={() => { setEditing(it.id); setDraft(""); setReplyError(""); }} className="rounded-xl bg-white px-3 py-1.5 text-sm font-semibold text-[#4942E4]">답변하기</button>)}
                  <button type="button" disabled={saving || deleting !== null} onClick={() => void deleteQuestion(it.id)} className="rounded-xl bg-white px-3 py-1.5 text-sm font-semibold text-[#A6223D] disabled:opacity-60">{deleting === it.id ? "삭제 중…" : "삭제"}</button>
                </div>
              )}
              {it.answer !== null && it.answered_at !== null && <div className="flex items-start gap-2">
                <Avatar profile={profile} size={34} />
                <div className="min-w-0 max-w-[78%]">
                  <p className="mb-1 text-sm font-semibold text-[#4942E4]" style={look.meta}>{profile?.nickname}</p>
                  <div className="w-fit max-w-full rounded-[20px] rounded-tl-md bg-white px-4 py-2.5 text-[15px] leading-[1.6] text-[#1B1366] shadow-[0_1px_0_#C4B0FF]" style={look.a}>
                    <button
                      type="button"
                      onClick={() => jumpTo(`q${it.id}`)}
                      className="mb-2 block w-full border-b border-[#C4B0FF]/60 pb-2 text-left"
                      aria-label={`답장한 질문 보기: ${plain(it.body)}`}
                    >
                      <span className="block text-[12px] font-semibold text-[#4942E4]" style={look.quoteLabel}>피가로에게 답장</span>
                      <span className="block truncate text-[13px] text-[#6C6FC0]" style={look.quoteText}>{plain(it.body)}</span>
                    </button>
                    <p className="whitespace-pre-wrap" style={{ wordBreak: "keep-all" }}><Rich text={it.answer} /></p>
                  </div>
                  <span className="mt-1 block pl-1 text-[11px] text-[#6C6FC0]" style={look.meta}>{dateTimeKo(it.answered_at)}</span>
                </div>
              </div>}
            </li>
          ))}
          {pending.map(m => (
            <li key={`m${m.id}`}>
              <Mine look={look} meta={`전송됨 ${dateTimeKo(m.at)}`}>{m.body}</Mine>
            </li>
          ))}
        </ol>
        <div ref={end} />
      </main>

      <Composer label="질문 보내기" placeholder="메시지 입력" max={500} busy={busy} onSend={send}>
        {error && <p role="alert" className="mb-2 px-1 text-sm text-[#C2334D]">{error}</p>}
      </Composer>
    </div>
  );
}
