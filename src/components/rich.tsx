import { Fragment, type CSSProperties } from "react";
import { Bold } from "lucide-react";
import { defaultBackground, defaultChatColors, type Background, type ChatColors } from "../content";

const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

/** 글 속 주소(https://…, www.…)를 눌러 열 수 있는 링크로. 끝의 문장부호는 링크에서 뺀다. */
function Linked({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
        const tail = p.match(/[.,!?;:)\]}'"」』…]+$/)?.[0] ?? "";
        const url = tail ? p.slice(0, -tail.length) : p;
        return (
          <Fragment key={i}>
            <a href={/^www\./i.test(url) ? `https://${url}` : url} target="_blank" rel="noopener noreferrer nofollow ugc"
              className="break-all underline underline-offset-2 hover:opacity-80">{url}</a>
            {tail}
          </Fragment>
        );
      })}
    </>
  );
}

/** **글** 을 굵게, 주소는 링크로 보여 준다. 나머지는 그대로(줄바꿈은 부모의 whitespace-pre-wrap). */
export function Rich({ text, strongClass = "font-bold" }: { text: string; strongClass?: string }) {
  const parts = text.split(/\*\*([^*]+?)\*\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className={strongClass}><Linked text={p} /></strong> : <Linked key={i} text={p} />))}</>;
}

/** 미리보기·인용에 쓰는, 굵게 표시(**)를 뺀 글. */
export const plain = (text: string) => text.replace(/\*\*([^*]+?)\*\*/g, "$1");

/** 입력칸에서 고른 부분을 **…** 로 감싼다. 고른 게 없으면 빈 ** ** 사이에 커서를 둔다. */
export function wrapBold(el: HTMLTextAreaElement | HTMLInputElement | null, value: string, set: (v: string) => void) {
  if (!el) return;
  const a = el.selectionStart ?? value.length, b = el.selectionEnd ?? value.length;
  const picked = value.slice(a, b);
  const already = picked.startsWith("**") && picked.endsWith("**") && picked.length >= 4;
  const inner = already ? picked.slice(2, -2) : `**${picked}**`;
  set(value.slice(0, a) + inner + value.slice(b));
  requestAnimationFrame(() => {
    el.focus();
    if (picked) el.setSelectionRange(a, a + inner.length);
    else el.setSelectionRange(a + 2, a + 2);
  });
}

export function BoldButton({ onClick, dark = false, className = "" }: { onClick: () => void; dark?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onMouseDown={e => e.preventDefault()}
      onClick={onClick}
      aria-label="굵게"
      title="고른 글자를 굵게"
      className={`grid size-9 shrink-0 place-items-center rounded-full ${dark ? "text-white hover:bg-white/10" : "text-[#4942E4] hover:bg-[#C4B0FF]/30"} ${className}`}
    >
      <Bold className="size-[18px]" strokeWidth={2.75} />
    </button>
  );
}

/**
 * 방문자 화면 뒤에 깔리는 배경. 기본이면 아무것도 그리지 않는다(원래 배경 클래스가 보임).
 * 사진은 글자가 잘 보이도록 화면 분위기에 맞춰 살짝 덮는다.
 */
const isLight = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55;
};

/** 배경 스타일. 흰 글자 화면(dark)에 밝은 색을 고르면 글자가 보이도록 살짝 어둡게 덮는다. */
export function backgroundStyle(b: Background, tone: "dark" | "light"): CSSProperties | undefined {
  const veil = tone === "dark" ? "rgba(10,5,64,0.42)" : "rgba(245,242,255,0.35)";
  if (b.kind === "photo" && b.photo)
    return { backgroundImage: `linear-gradient(${veil}, ${veil}), url("${b.photo}")`, backgroundSize: "cover", backgroundPosition: "center" };
  if (b.kind === "color")
    return tone === "dark" && isLight(b.color)
      ? { backgroundColor: b.color, backgroundImage: "linear-gradient(rgba(10,5,64,0.45), rgba(10,5,64,0.45))" }
      : { backgroundColor: b.color };
  return undefined;
}

export function Backdrop({ bg, tone }: { bg: Background | null; tone: "dark" | "light" }) {
  const b = bg ?? defaultBackground;
  if (b.kind === "default") return null;
  return <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10" style={backgroundStyle(b, tone)} />;
}

/** 채팅 말풍선·글자 색을 inline style 로. 빈 값이면 원래 색(클래스)이 그대로 보인다. */
export function chatStyles(c: ChatColors | undefined) {
  const s = (bg?: string, fg?: string): CSSProperties | undefined =>
    bg || fg ? { ...(bg ? { backgroundColor: bg } : {}), ...(fg ? { color: fg } : {}) } : undefined;
  const x = c ?? defaultChatColors;
  return {
    q: s(x.qBubble, x.qText),
    a: s(x.aBubble, x.aText),
    quoteLabel: x.aText ? { color: x.aText, opacity: 0.85 } : undefined,
    quoteText: x.aText ? { color: x.aText, opacity: 0.6 } : undefined,
    meta: x.meta ? { color: x.meta } : undefined,
  };
}
