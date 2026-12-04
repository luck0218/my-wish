import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowUp, ChevronLeft, EllipsisVertical } from "lucide-react";
import { api } from "../lib/api";
import { defaultBackground, defaultProfile, rules, type Background, type Rule } from "../content";
import { BoldButton, wrapBold } from "./rich";

export type Profile = { nickname: string; bio: string; photo: string };

export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    api<{ profile: Profile }>("/api/profile")
      .then(r => setProfile(r.profile))
      .catch(() => setProfile({ ...defaultProfile, photo: "" }));
  }, []);
  return profile;
}

export type Settings = { rules: Rule[]; background: Background; wishesOpen: boolean };
const fallbackSettings: Settings = { rules: rules.items, background: defaultBackground, wishesOpen: true };
let settingsLoad: Promise<Settings> | null = null;

/** 규칙·배경. 화면을 옮겨 다녀도 한 번만 불러온다. */
export function useSettings() {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => {
    let on = true;
    settingsLoad ??= api<Settings>("/api/settings").catch(() => { settingsLoad = null; return fallbackSettings; });
    settingsLoad.then(v => { if (on) setS(v); });
    return () => { on = false; };
  }, []);
  return s;
}
/** 관리 화면에서 저장한 뒤, 방문자 화면이 새 값을 다시 불러오게 한다. */
export const forgetSettings = () => { settingsLoad = null; };

export function StarIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </svg>
  );
}

export function Avatar({ profile, size = 96 }: { profile: Profile | null; size?: number }) {
  const style = { width: size, height: size };
  const ring = size >= 64 ? "ring-4 ring-white" : "";
  if (profile?.photo)
    return <img src={profile.photo} alt={`${profile.nickname} 프로필 사진`} style={style} className={`shrink-0 rounded-full object-cover ${ring}`} />;
  return (
    <div style={style} className={`grid shrink-0 place-items-center rounded-full bg-[#11009E] text-[#F5C84B] ${ring}`} aria-hidden="true">
      <StarIcon className="w-1/2" />
    </div>
  );
}

/** 위쪽 바. 왼쪽은 뒤로가기(+프로필), 오른쪽에 별(소원빌기)과 세로 점 세 개(로그인). */
export function TopBar({ profile, dark = false, title, back = false }: { profile?: Profile | null; dark?: boolean; title?: string; back?: boolean }) {
  const tone = dark
    ? "border-white/10 bg-[#0B0070]/70 text-white"
    : "border-[#C4B0FF]/60 bg-white/85 text-[#11009E]";
  return (
    <header className={`sticky top-0 z-20 border-b backdrop-blur-md ${tone}`}>
      <div className="mx-auto flex h-14 max-w-xl items-center gap-1 px-3">
        {back && (
          <Link to="/" className="flex min-w-0 items-center gap-2 rounded-full py-1 pr-2" aria-label="처음 화면으로">
            <ChevronLeft className="size-6 shrink-0" />
            {profile !== undefined && <Avatar profile={profile} size={34} />}
            <span className="truncate text-[18px] font-bold">{title ?? profile?.nickname}</span>
          </Link>
        )}
        <div className="ml-auto flex items-center">
          <Link
            to="/wish"
            aria-label="별에게 소원빌기"
            title="별에게 소원빌기"
            className="star-btn grid size-10 place-items-center rounded-full text-[#F5C84B]"
          >
            <StarIcon className={`size-7 ${dark ? "drop-shadow-[0_0_8px_rgba(245,200,75,0.7)]" : "drop-shadow-[0_1px_0_#C9A13A]"}`} />
          </Link>
          <Link
            to="/admin"
            aria-label="로그인"
            title="로그인"
            className={`grid size-10 place-items-center rounded-full ${dark ? "hover:bg-white/10" : "hover:bg-[#C4B0FF]/30"}`}
          >
            <EllipsisVertical className="size-5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

/** 대화창 아래 입력줄. 줄바꿈은 Shift+Enter, Enter 는 보내기. */
export function Composer({
  label, placeholder, max, busy, dark = false, onSend, children, inputRef,
}: {
  label: string; placeholder: string; max: number; busy: boolean; dark?: boolean;
  onSend: (text: string) => Promise<boolean>; children?: ReactNode; inputRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const [text, setText] = useState("");
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || busy) return;
    const sent = text;
    setText("");
    if (!(await onSend(sent))) setText(sent);
  };

  return (
    <div className={`sticky bottom-0 z-10 border-t pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md ${dark ? "border-white/10 bg-[#0B0070]/70" : "border-[#C4B0FF]/60 bg-white/90"}`}>
      <div className="mx-auto max-w-xl px-3">
        {children}
        <form onSubmit={submit} className="flex items-end gap-2" noValidate>
          <BoldButton dark={dark} className="mb-1" onClick={() => wrapBold(ta.current, text, setText)} />
          <div ref={inputRef} className={`flex-1 rounded-[22px] px-4 py-2.5 focus-within:ring-2 ${dark ? "bg-white/10 focus-within:ring-[#F5C84B]" : "bg-[#F1EDFF] focus-within:ring-[#8696FE]"}`}>
            <label htmlFor="composer" className="sr-only">{label}</label>
            <textarea
              id="composer"
              ref={ta}
              rows={1}
              maxLength={max}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); }
              }}
              placeholder={placeholder}
              className={`block max-h-[140px] min-h-0 w-full resize-none rounded-none border-0 bg-transparent p-0 text-[15px] focus-visible:outline-none leading-[1.6] outline-none ${dark ? "text-white placeholder:text-[#C4B0FF]/70" : "text-[#11009E] placeholder:text-[#8696FE]"}`}
            />
          </div>
          <button
            disabled={busy || !text.trim()}
            aria-label={label}
            className={`grid size-11 shrink-0 place-items-center rounded-full transition-opacity disabled:opacity-40 ${dark ? "bg-[#F5C84B] text-[#11009E]" : "bg-[#4942E4] text-white"}`}
          >
            <ArrowUp className="size-5" strokeWidth={2.5} />
          </button>
        </form>
      </div>
    </div>
  );
}

export const dateKo = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

/** 「12월 4일 오후 5:57」 */
export const dateTimeKo = (iso: string) =>
  `${dateKo(iso)} ${new Date(iso).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`;

/** 밤하늘의 반짝이는 작은 별들(별에게 소원빌기·처음 화면). */
export function Stars() {
  const dots = useMemo(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    return Array.from({ length: 70 }, () => ({ x: rnd() * 100, y: rnd() * 100, s: rnd() * 2 + 0.6, o: rnd() * 0.6 + 0.25, d: rnd() * 4 }));
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0" aria-hidden="true">
      {dots.map((d, i) => (
        <span
          key={i}
          className="twinkle absolute rounded-full bg-white"
          style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, opacity: d.o, animationDelay: `${d.d}s` }}
        />
      ))}
    </div>
  );
}
