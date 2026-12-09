import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../lib/api";
import { Stars, StarIcon, TopBar, useSettings } from "../components/sky";

export default function Wish() {
  const settings = useSettings();
  const [text, setText] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "sent" } | { kind: "error"; msg: string }>({ kind: "idle" });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return setState({ kind: "error", msg: "소원을 적어 주세요" });
    setState({ kind: "sending" });
    try {
      await api("/api/wishes", { method: "POST", body: JSON.stringify({ body: text }) });
      setText("");
      setState({ kind: "sent" });
    } catch (err) {
      setState({ kind: "error", msg: (err as Error).message });
    }
  };

  return (
    <div className="wish-sky relative min-h-dvh overflow-hidden text-white">
      <Stars />
      <div className="relative">
        <TopBar dark back />
        <main className="mx-auto max-w-xl px-5 pb-20 pt-10">
          <div className="flex flex-col items-center text-center">
            <div className="relative grid size-20 place-items-center">
              {state.kind === "sent" && <span className="wish-ring" aria-hidden="true" />}
              <span className={`wish-star text-[#F5C84B] ${state.kind === "sent" ? "is-sent" : ""}`}>
                <StarIcon className="size-16 drop-shadow-[0_0_18px_rgba(245,200,75,0.7)]" />
              </span>
            </div>
            <h1 className="font-display mt-5 text-[36px] tracking-[-0.01em]">별에게 소원빌기</h1>
          </div>

          {!settings ? (
            <p className="mt-10 text-center text-[#C4B0FF]" role="status">불러오는 중…</p>
          ) : !settings.wishesOpen ? (
            <div className="mt-10 rounded-[28px] border border-[#C4B0FF]/45 bg-[#2A22A8]/70 p-6 text-center shadow-[0_18px_50px_-18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md" role="status">
              <p className="font-display text-xl">지금은 소원 비는 게 불가능해요!</p>
              <Link to="/" className="mt-6 inline-block rounded-2xl bg-[#F5C84B] px-5 py-3 font-semibold text-[#11009E] hover:bg-[#FFD866]">
                질문함으로 돌아가기
              </Link>
            </div>
          ) : state.kind === "sent" ? (
            <div className="mt-10 rounded-[28px] border border-[#C4B0FF]/45 bg-[#2A22A8]/70 p-6 text-center shadow-[0_18px_50px_-18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md" role="status">
              <p className="font-display text-xl">소원이 별에게 닿았어요</p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button onClick={() => setState({ kind: "idle" })} className="rounded-2xl bg-[#F5C84B] px-5 py-3 font-semibold text-[#11009E]">
                  소원 하나 더 빌기
                </button>
                <Link to="/" className="rounded-2xl border border-white/25 px-5 py-3 font-semibold text-white">
                  질문함으로 돌아가기
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="mt-10">
              <label htmlFor="wish" className="sr-only">소원</label>
              <textarea
                id="wish"
                rows={6}
                maxLength={1000}
                value={text}
                onChange={e => { setText(e.target.value); if (state.kind === "error") setState({ kind: "idle" }); }}
                placeholder="별님, 제 소원은요…"
                className={`w-full resize-none rounded-[28px] border border-white/15 bg-white/[0.07] p-5 text-[16px] leading-[1.9] text-white placeholder:text-[#C4B0FF]/70 outline-none focus:border-[#F5C84B] focus-visible:outline-none`}
              />
              <div className="mt-1 text-right text-xs text-[#C4B0FF]">{text.length}/1000</div>
              {state.kind === "error" && <p role="alert" className="mt-1 text-sm text-[#FF9AAE]">{state.msg}</p>}
              <button
                disabled={state.kind === "sending"}
                className="mt-3 w-full rounded-2xl bg-[#F5C84B] py-3.5 font-semibold text-[#11009E] disabled:opacity-60"
              >
                {state.kind === "sending" ? "별에게 보내는 중…" : "별에게 전달하기"}
              </button>
            </form>
          )}
        </main>
      </div>

    </div>
  );
}
