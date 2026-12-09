import { useRef } from "react";
import { Link } from "react-router";
import { MessageCircle, X } from "lucide-react";
import type { Rule } from "../content";
import { Avatar, StarIcon, Stars, useProfile, useSettings } from "../components/sky";
import { Rich } from "../components/rich";

function RulesSheet({ dialog, items }: { dialog: React.RefObject<HTMLDialogElement | null>; items: Rule[] }) {
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      aria-labelledby="rules-title"
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      className="rules-sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-[#0A0540]/60 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      <div className="mx-auto max-h-[85dvh] overflow-y-auto rounded-t-[28px] bg-[#F5F2FF] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 text-[#11009E] sm:rounded-[28px] sm:pt-6">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#C4B0FF] sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <h2 id="rules-title" className="text-[20px] font-bold">질문함 규칙</h2>
          <button onClick={close} aria-label="닫기" className="-mr-2 -mt-1 grid size-10 place-items-center rounded-full hover:bg-[#C4B0FF]/30">
            <X className="size-5" />
          </button>
        </div>
        <ol className="mt-4 space-y-4">
          {items.length === 0 && <li className="text-[15px] text-[#3D3699]">아직 적힌 규칙이 없어요.</li>}
          {items.map((r, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#4942E4] text-sm font-bold text-white">{i + 1}</span>
              <div>
                {r.title && <p className="font-bold" style={{ wordBreak: "keep-all" }}><Rich text={r.title} /></p>}
                {r.body && (
                  <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-[1.7] text-[#3D3699]" style={{ wordBreak: "keep-all" }}>
                    <Rich text={r.body} strongClass="font-bold text-[#11009E]" />
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
        <button onClick={close} className="mt-6 w-full rounded-2xl bg-[#4942E4] py-3.5 font-semibold text-white">확인</button>
      </div>
    </dialog>
  );
}

export default function Home() {
  const profile = useProfile();
  const settings = useSettings();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="wish-sky relative flex min-h-dvh flex-col overflow-hidden text-white">
      <Stars />
      <main className="relative mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 pb-12 text-center">
        <div className="relative">
          <div className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(196,176,255,0.45),transparent)]" aria-hidden="true" />
          <div className="relative"><Avatar profile={profile} size={132} /></div>
        </div>
        <h1 className="mt-6 min-h-10 text-[30px] font-bold tracking-[-0.02em]">{profile?.nickname}</h1>
        {profile?.bio && (
          <p className="mt-2 text-[15px] leading-[1.7] text-[#D6CCFF]" style={{ wordBreak: "keep-all" }}>
            {profile.bio}
          </p>
        )}
        <div className="mt-10 flex w-full flex-col gap-3">
          <Link to="/chat" className="flex items-center justify-center gap-2 rounded-2xl bg-white py-4 text-[16px] font-semibold text-[#11009E] shadow-[0_12px_30px_-12px_rgba(196,176,255,0.7)] hover:bg-[#F1EDFF]">
            <MessageCircle className="size-5" />
            채팅하기
          </Link>
          <Link to="/wish" className="flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 py-4 text-[16px] font-semibold text-white backdrop-blur-sm hover:bg-white/15">
            <StarIcon className="size-5 text-[#F5C84B]" />
            별에게 소원 빌기
          </Link>
        </div>
        <p className="mt-8 text-sm">
          <button onClick={() => dialog.current?.showModal()} className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
            규칙 보기
          </button>
        </p>
      </main>
      <RulesSheet dialog={dialog} items={settings?.rules ?? []} />
    </div>
  );
}
