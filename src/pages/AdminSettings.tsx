import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { ownerApi } from "../owner/ownerApi";
import { defaultBackground, defaultChatColors, rules as defaultRules, type Background, type ChatColors, type Rule } from "../content";
import { forgetSettings, type Settings } from "../components/sky";
import { BoldButton, Rich, backgroundStyle, chatStyles, wrapBold } from "../components/rich";

const card = "rounded-[28px] bg-white/80 p-5 backdrop-blur-md sm:p-6";
const field = "w-full rounded-2xl bg-[#F1EDFF] px-3 py-2.5 text-[15px] leading-relaxed outline-none focus:ring-2 focus:ring-[#11009E]";
type Msg = { ok: boolean; text: string } | null;

function useSettingsFresh() {
  const [s, setS] = useState<Settings | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<Settings>("/api/settings").then(setS, e => setErr(e.message)); }, []);
  return { s, err };
}

function Note({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return <p role="status" aria-live="polite" className={`text-sm ${msg.ok ? "text-[#2E7D4F]" : "text-[#C2334D]"}`}>{msg.text}</p>;
}

function RuleEditor({ r, i, count, onChange, onMove, onRemove }: {
  r: Rule; i: number; count: number;
  onChange: (r: Rule) => void; onMove: (d: -1 | 1) => void; onRemove: () => void;
}) {
  const title = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const [focus, setFocus] = useState<"title" | "body">("body");
  const bold = () => focus === "title"
    ? wrapBold(title.current, r.title, v => onChange({ ...r, title: v }))
    : wrapBold(body.current, r.body, v => onChange({ ...r, body: v }));
  return (
    <li className="rounded-[22px] border border-[#C4B0FF]/50 bg-white p-4">
      <div className="flex items-center gap-1">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#4942E4] text-sm font-bold text-white">{i + 1}</span>
        <span className="ml-1 text-sm font-semibold">규칙 {i + 1}</span>
        <div className="ml-auto flex items-center">
          <BoldButton onClick={bold} />
          <button type="button" disabled={i === 0} onClick={() => onMove(-1)} aria-label="위로" className="grid size-9 place-items-center rounded-full text-[#4942E4] hover:bg-[#C4B0FF]/30 disabled:opacity-30"><ArrowUp className="size-4" /></button>
          <button type="button" disabled={i === count - 1} onClick={() => onMove(1)} aria-label="아래로" className="grid size-9 place-items-center rounded-full text-[#4942E4] hover:bg-[#C4B0FF]/30 disabled:opacity-30"><ArrowDown className="size-4" /></button>
          <button type="button" onClick={onRemove} aria-label={`규칙 ${i + 1} 지우기`} className="grid size-9 place-items-center rounded-full text-[#C2334D] hover:bg-[#FCEEF1]"><Trash2 className="size-4" /></button>
        </div>
      </div>
      <label htmlFor={`rt${i}`} className="mt-3 block text-sm font-semibold">제목</label>
      <input id={`rt${i}`} ref={title} value={r.title} maxLength={100} onFocus={() => setFocus("title")}
        onChange={e => onChange({ ...r, title: e.target.value })} className={`${field} mt-1 font-semibold`} />
      <label htmlFor={`rb${i}`} className="mt-3 block text-sm font-semibold">설명</label>
      <textarea id={`rb${i}`} ref={body} rows={2} value={r.body} maxLength={600} onFocus={() => setFocus("body")}
        onChange={e => onChange({ ...r, body: e.target.value })} className={`${field} mt-1 resize-y`} />
    </li>
  );
}

export function RulesForm() {
  const { s, err } = useSettingsFresh();
  const [items, setItems] = useState<Rule[] | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (s) setItems(s.rules); }, [s]);
  if (!items) return <p className={err ? "text-[#C2334D]" : "text-[#4942E4]"}>{err || "불러오는 중…"}</p>;

  const set = (i: number, r: Rule) => setItems(xs => xs!.map((x, j) => (j === i ? r : x)));
  const move = (i: number, d: -1 | 1) => setItems(xs => { const a = [...xs!]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await ownerApi<{ rules: Rule[] }>("/api/admin/rules", { method: "PUT", body: JSON.stringify({ rules: items }) });
      setItems(r.rules);
      forgetSettings();
      setMsg({ ok: true, text: "규칙을 저장했어요. 첫 화면 「규칙 보기」에 바로 보여요" });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-[17px] font-bold">규칙 보기</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#4942E4]" style={{ wordBreak: "keep-all" }}>
          굵게 하고 싶은 글자를 고른 뒤 <strong>B</strong> 버튼을 누르세요. 글자 양쪽에 ** 가 붙으면 굵게 보여요.
        </p>
        <ol className="mt-4 space-y-3">
          {items.map((r, i) => (
            <RuleEditor key={i} r={r} i={i} count={items.length} onChange={n => set(i, n)} onMove={d => move(i, d)}
              onRemove={() => setItems(xs => xs!.filter((_, j) => j !== i))} />
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={items.length >= 12} onClick={() => setItems(xs => [...xs!, { title: "", body: "" }])}
            className="inline-flex items-center gap-1 rounded-xl bg-[#F1EDFF] px-3 py-2 text-sm font-semibold text-[#4942E4] hover:bg-[#E5DEFF] disabled:opacity-40">
            <Plus className="size-4" />규칙 더하기
          </button>
          <button type="button" onClick={() => setItems(defaultRules.items)} className="rounded-xl px-3 py-2 text-sm text-[#4942E4] hover:bg-[#F1EDFF]">처음 규칙으로 되돌리기</button>
        </div>
      </section>

      <section className="rounded-[28px] bg-[#F5F2FF] p-5 text-[#11009E] ring-1 ring-[#C4B0FF]/60 sm:p-6" aria-label="미리 보기">
        <p className="text-xs font-semibold text-[#6C6FC0]">방문자에게 보이는 모습</p>
        <ol className="mt-3 space-y-4">
          {items.filter(r => r.title.trim() || r.body.trim()).map((r, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#4942E4] text-sm font-bold text-white">{i + 1}</span>
              <div style={{ wordBreak: "keep-all" }}>
                {r.title && <p className="font-bold"><Rich text={r.title} /></p>}
                {r.body && <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-[1.7] text-[#3D3699]"><Rich text={r.body} strongClass="font-bold text-[#11009E]" /></p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex items-center gap-3">
        <button type="button" disabled={busy} onClick={() => void save()} className="shrink-0 whitespace-nowrap rounded-2xl bg-[#11009E] px-6 py-3 font-semibold text-white disabled:opacity-60">
          {busy ? "저장하는 중…" : "규칙 저장"}
        </button>
        <Note msg={msg} />
      </div>
    </div>
  );
}

/** 배경 사진: 긴 변 1600px JPEG 로 줄인다. */
async function shrinkBackground(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const max = import.meta.env.MODE === "pages" ? 900_000 : 1_400_000;
    for (const q of [0.82, 0.7, 0.55, 0.45]) {
      const out = c.toDataURL("image/jpeg", q);
      if (out.length <= max) return out;
    }
    throw new Error("too big");
  } finally { URL.revokeObjectURL(url); }
}

const swatches = ["#11009E", "#4942E4", "#8696FE", "#C4B0FF", "#1B1B2F", "#F5F2FF"];
const kinds: [Background["kind"], string][] = [["default", "기본"], ["color", "단색"], ["photo", "사진"]];

const shown: ChatColors = { qBubble: "#4942E4", qText: "#FFFFFF", aBubble: "#FFFFFF", aText: "#1B1366", meta: "#6C6FC0" };
const colorFields: [keyof ChatColors, string][] = [
  ["qBubble", "질문 말풍선"], ["qText", "질문 글자"], ["aBubble", "답변 말풍선"], ["aText", "답변 글자"], ["meta", "이름·날짜 글자"],
];

/** 채팅 화면 미리 보기: 배경 + 말풍선 색이 실제 채팅과 같은 방식으로 칠해진다. */
function Sample({ bg }: { bg: Background }) {
  const look = chatStyles(bg.colors);
  return (
    <div className={`space-y-3 overflow-hidden rounded-[22px] p-4 ring-1 ring-[#C4B0FF]/50 ${bg.kind === "default" ? "dream-bg" : ""}`} style={backgroundStyle(bg, "light")} aria-label="채팅 화면 미리 보기">
      <div className="flex flex-col items-end">
        <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-[#4942E4] px-4 py-2.5 text-[15px] leading-[1.6] text-white" style={look.q}>요즘 자주 듣는 노래는 <strong>뭐예요?</strong></p>
        <span className="mt-1 pr-1 text-[11px] text-[#6C6FC0]" style={look.meta}>12월 4일 오후 5:42</span>
      </div>
      <div className="max-w-[80%]">
        <p className="mb-1 text-sm font-semibold text-[#4942E4]" style={look.meta}>닉네임</p>
        <div className="w-fit rounded-[20px] rounded-tl-md bg-white px-4 py-2.5 text-[15px] leading-[1.6] text-[#1B1366] shadow-[0_1px_0_#C4B0FF]" style={look.a}>
          <span className="block border-b border-[#C4B0FF]/60 pb-2 text-[12px] font-semibold text-[#4942E4]" style={look.quoteLabel}>피가로에게 답장</span>
          <p className="mt-2">잔잔한 노래요. <strong>추천 받아요!</strong></p>
        </div>
        <span className="mt-1 block pl-1 text-[11px] text-[#6C6FC0]" style={look.meta}>12월 4일 오후 5:50</span>
      </div>
    </div>
  );
}

/** #RGB·#RRGGBB(# 생략 가능)를 #rrggbb 로. 아니면 null. */
function parseHex(raw: string): string | null {
  const v = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(v)) return `#${[...v].map(ch => ch + ch).join("")}`.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v}`.toLowerCase();
  return null;
}

function HexInput({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  const [text, setText] = useState(value.toUpperCase());
  const [wrong, setWrong] = useState(false);
  useEffect(() => { setText(value.toUpperCase()); setWrong(false); }, [value]);
  const commit = () => {
    if (!text.trim()) { setWrong(false); return; }
    const hex = parseHex(text);
    if (!hex) return setWrong(true);
    setWrong(false);
    if (hex !== value.toLowerCase()) onChange(hex);
    else setText(hex.toUpperCase());
  };
  return (
    <span className="inline-flex flex-col">
      <input type="text" inputMode="text" spellCheck={false} autoComplete="off" maxLength={7} aria-label={`${label} 색 코드`} aria-invalid={wrong}
        value={text} placeholder={placeholder}
        onChange={e => { setText(e.target.value); const hex = parseHex(e.target.value); if (hex && e.target.value.replace("#", "").length === 6) { setWrong(false); onChange(hex); } }}
        onBlur={commit} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); commit(); } }}
        className={`w-[6.5rem] rounded-lg border bg-white px-2 py-1.5 font-mono text-sm uppercase outline-none focus:ring-2 focus:ring-[#8696FE] ${wrong ? "border-[#C2334D]" : "border-[#C4B0FF]"}`} />
      {wrong && <span className="mt-0.5 text-xs text-[#C2334D]">예: #4942E4</span>}
    </span>
  );
}

function ColorRow({ label, value, fallback, onChange }: { label: string; value: string; fallback: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-1.5">
      <label className="flex flex-1 cursor-pointer items-center gap-3">
        <input type="color" value={value || fallback} onChange={e => onChange(e.target.value)} className="size-9 shrink-0 cursor-pointer overflow-hidden rounded-full border border-[#C4B0FF] bg-transparent p-0" />
        <span className="text-[15px] font-semibold">{label}</span>
      </label>
      <HexInput value={value} onChange={onChange} label={label} placeholder="원래 색" />
      {value && <button type="button" onClick={() => onChange("")} className="rounded-lg px-2 py-1 text-sm text-[#4942E4] hover:bg-[#F1EDFF]">원래 색</button>}
    </div>
  );
}

export function BackgroundForm() {
  const { s, err } = useSettingsFresh();
  const [bg, setBg] = useState<Background | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (s) setBg({ ...defaultBackground, ...s.background, colors: { ...defaultChatColors, ...s.background.colors } }); }, [s]);
  if (!bg) return <p className={err ? "text-[#C2334D]" : "text-[#4942E4]"}>{err || "불러오는 중…"}</p>;

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ ok: false, text: "사진 파일을 골라 주세요" });
    setMsg(null);
    try { setBg({ ...bg, kind: "photo", photo: await shrinkBackground(f) }); }
    catch { setMsg({ ok: false, text: "이 사진은 열 수 없거나 너무 커요. 다른 사진을 골라 주세요" }); }
  };
  const save = async () => {
    if (bg.kind === "photo" && !bg.photo) return setMsg({ ok: false, text: "배경으로 쓸 사진을 골라 주세요" });
    setBusy(true); setMsg(null);
    try {
      const r = await ownerApi<{ background: Background }>("/api/admin/background", { method: "PUT", body: JSON.stringify(bg) });
      setBg(r.background);
      forgetSettings();
      setMsg({ ok: true, text: "배경을 저장했어요" });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-[17px] font-bold">채팅 배경</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#4942E4]" style={{ wordBreak: "keep-all" }}>
          채팅 화면 뒤에 깔려요. 사진은 글자가 잘 보이도록 살짝 밝게 덮어요.
        </p>
        <div className="mt-4 flex gap-1 rounded-2xl bg-[#F1EDFF] p-1" role="radiogroup" aria-label="배경 종류">
          {kinds.map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={bg.kind === k} onClick={() => setBg({ ...bg, kind: k })}
              className={`flex-1 rounded-xl py-2.5 text-[15px] font-semibold ${bg.kind === k ? "bg-white shadow-[0_1px_0_#C4B0FF]" : "text-[#4942E4]"}`}>{l}</button>
          ))}
        </div>

        {bg.kind === "color" && (
          <div className="mt-4">
            <p className="text-sm font-semibold">색 고르기</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {swatches.map(c => (
                <button key={c} type="button" onClick={() => setBg({ ...bg, color: c })} aria-label={`색 ${c}`} aria-pressed={bg.color.toLowerCase() === c.toLowerCase()}
                  className={`size-10 rounded-full ring-1 ring-[#C4B0FF] ${bg.color.toLowerCase() === c.toLowerCase() ? "outline-3 outline-offset-2 outline-[#11009E]" : ""}`} style={{ backgroundColor: c }} />
              ))}
              <label className="ml-1 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F1EDFF] py-1 pl-1 pr-3 text-sm font-semibold text-[#4942E4]">
                <input type="color" value={bg.color} onChange={e => setBg({ ...bg, color: e.target.value })} className="size-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                다른 색
              </label>
              <HexInput value={bg.color} onChange={c => setBg({ ...bg, color: c })} label="배경" placeholder="#RRGGBB" />
            </div>
          </div>
        )}

        {bg.kind === "photo" && (
          <div className="mt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#F1EDFF] px-4 py-2.5 text-sm font-semibold text-[#4942E4] hover:bg-[#E5DEFF] focus-within:ring-2 focus-within:ring-[#11009E]">
              <ImagePlus className="size-4" />{bg.photo ? "다른 사진 고르기" : "사진 고르기"}
              <input type="file" accept="image/*" className="sr-only" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </div>
        )}

      </section>
      <section className={card}>
        <h2 className="text-[17px] font-bold">말풍선·글자 색</h2>
        <div className="mt-2 divide-y divide-[#C4B0FF]/30">
          {colorFields.map(([k, l]) => (
            <ColorRow key={k} label={l} value={bg.colors[k]} fallback={shown[k]} onChange={v => setBg({ ...bg, colors: { ...bg.colors, [k]: v } })} />
          ))}
        </div>
        <button type="button" onClick={() => setBg({ ...bg, colors: defaultChatColors })} className="mt-2 rounded-xl px-3 py-2 text-sm text-[#4942E4] hover:bg-[#F1EDFF]">색 모두 원래대로</button>
      </section>
      <section className={card}>
        <p className="mb-3 text-xs font-semibold text-[#6C6FC0]">채팅 화면 미리 보기</p>
        <Sample bg={bg} />
      </section>
      <div className="flex items-center gap-3">
        <button type="button" disabled={busy} onClick={() => void save()} className="shrink-0 whitespace-nowrap rounded-2xl bg-[#11009E] px-6 py-3 font-semibold text-white disabled:opacity-60">
          {busy ? "저장하는 중…" : "배경·색 저장"}
        </button>
        <Note msg={msg} />
      </div>
    </div>
  );
}
