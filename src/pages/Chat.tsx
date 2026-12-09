import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { Avatar, Composer, TopBar, dateTimeKo, useProfile, useSettings } from "../components/sky";
import { Backdrop, Rich, chatStyles, plain } from "../components/rich";

type Answered = { id: number | string; body: string; answer: string; answered_at: string; created_at: string };
type Mine = { id: number | string; body: string; at: string };

const MINE = import.meta.env.MODE === "pages" ? `asked.pages.v1:${location.pathname}` : "asked.v1";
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
  const [rows, setRows] = useState<Answered[] | null>(null);
  const [mine, setMine] = useState<Mine[]>(readMine);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    api<{ rows: Answered[] }>("/api/answers").then(r => {
      if (active) setRows([...r.rows].reverse());
    }, e => {
      if (active) { setRows([]); setLoadError(e.message); }
    });
    return () => { active = false; };
  }, []);

  const answeredIds = new Set(rows?.map(r => r.id));
  const pending = mine.filter(m => !answeredIds.has(m.id));

  useEffect(() => {
    if (rows) end.current?.scrollIntoView({ block: "end" });
  }, [rows, pending.length]);

  const send = async (body: string) => {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ id: number | string }>("/api/questions", { method: "POST", body: JSON.stringify({ body }) });
      const next = [...mine, { id: r.id, body, at: new Date().toISOString() }];
      setMine(next);
      saveMine(next);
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

        <ol className="space-y-6 pt-6" aria-label="대화">
          {rows?.map(it => (
            <li key={it.id} className="space-y-2">
              <Mine id={`q${it.id}`} look={look} meta={dateTimeKo(it.created_at)}>{it.body}</Mine>
              <div className="flex items-start gap-2">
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
              </div>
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
