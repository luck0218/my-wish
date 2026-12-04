import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";

const FRAME = 260;
const OUT = 320;

/** 사진을 끌어서 위치를, 슬라이더로 크기를 맞춘 뒤 원 안에 보이는 부분만 정사각형으로 잘라 돌려준다. */
export function PhotoCropper({ src, onDone, onCancel }: { src: string; onDone: (dataUrl: string) => void; onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => setError(true);
    i.src = src;
  }, [src]);

  const base = img ? FRAME / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const w = img ? img.naturalWidth * base * zoom : FRAME;
  const h = img ? img.naturalHeight * base * zoom : FRAME;
  const clamp = (p: { x: number; y: number }, ww = w, hh = h) => ({
    x: Math.max(-(ww - FRAME) / 2, Math.min((ww - FRAME) / 2, p.x)),
    y: Math.max(-(hh - FRAME) / 2, Math.min((hh - FRAME) / 2, p.y)),
  });

  const rangeX = Math.max(0, (w - FRAME) / 2);

  const setZoomKeep = (z: number) => {
    const nz = Math.max(1, Math.min(4, z));
    const k = nz / zoom;
    setZoom(nz);
    if (img) setPos(p => clamp({ x: p.x * k, y: p.y * k }, img.naturalWidth * base * nz, img.naturalHeight * base * nz));
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    setPos(clamp({ x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy }));
  };
  const up = () => { drag.current = null; };

  const apply = () => {
    if (!img) return;
    const scale = base * zoom;
    const sw = FRAME / scale;
    const sx = (w / 2 - FRAME / 2 - pos.x) / scale;
    const sy = (h / 2 - FRAME / 2 - pos.y) / scale;
    const c = Object.assign(document.createElement("canvas"), { width: OUT, height: OUT });
    c.getContext("2d")!.drawImage(img, sx, sy, sw, sw, 0, 0, OUT, OUT);
    onDone(c.toDataURL("image/jpeg", 0.88));
  };

  return (
    <dialog
      ref={dialog}
      onCancel={e => { e.preventDefault(); onCancel(); }}
      aria-labelledby="crop-title"
      className="m-auto w-[min(92vw,360px)] rounded-[28px] bg-[#F5F2FF] p-5 text-[#11009E] backdrop:bg-[#0A0540]/60 backdrop:backdrop-blur-sm"
    >
      <h2 id="crop-title" className="text-lg font-bold">사진 조정</h2>
      <p className="mt-1 text-sm text-[#4942E4]">사진을 끌거나 아래 막대로 위치와 크기를 맞추세요.</p>

      <div
        className="relative mx-auto mt-4 cursor-grab touch-none select-none overflow-hidden rounded-full bg-[#11009E]/10 ring-4 ring-white active:cursor-grabbing"
        style={{ width: FRAME, height: FRAME }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={e => {
          const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
          if (dx && Math.abs(dx) >= Math.abs(e.shiftKey ? 0 : e.deltaY)) setPos(p => clamp({ x: p.x - dx, y: p.y }));
          else setZoomKeep(zoom - e.deltaY * 0.002);
        }}
      >
        {img && (
          <img
            src={src}
            alt="조정 중인 프로필 사진"
            draggable={false}
            className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
            style={{ width: w, height: h, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` }}
          />
        )}
        {!img && <p className="grid h-full place-items-center text-sm text-[#4942E4]">{error ? "이 사진은 열 수 없어요" : "불러오는 중…"}</p>}
      </div>

      <div className="mt-5 flex items-center gap-2">
        <label htmlFor="crop-x" className="w-8 shrink-0 text-sm font-semibold">좌우</label>
        <button type="button" aria-label="왼쪽 보기" disabled={rangeX <= 0} onClick={() => setPos(p => clamp({ x: p.x + 20, y: p.y }))} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[#C4B0FF]/30 disabled:opacity-40">
          <ChevronLeft className="size-4" />
        </button>
        <input
          id="crop-x"
          type="range"
          min={-1}
          max={1}
          step={0.005}
          value={rangeX > 0 ? -pos.x / rangeX : 0}
          disabled={rangeX <= 0}
          onChange={e => setPos(p => clamp({ x: -Number(e.target.value) * rangeX, y: p.y }))}
          className="h-2 min-w-0 flex-1 accent-[#4942E4] disabled:opacity-40"
        />
        <button type="button" aria-label="오른쪽 보기" disabled={rangeX <= 0} onClick={() => setPos(p => clamp({ x: p.x - 20, y: p.y }))} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[#C4B0FF]/30 disabled:opacity-40">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <label htmlFor="crop-zoom" className="w-8 shrink-0 text-sm font-semibold">크기</label>
        <button type="button" aria-label="작게" onClick={() => setZoomKeep(zoom - 0.25)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[#C4B0FF]/30 disabled:opacity-40">
          <Minus className="size-4" />
        </button>
        <input
          id="crop-zoom"
          type="range"
          min={1}
          max={4}
          step={0.01}
          value={zoom}
          onChange={e => setZoomKeep(Number(e.target.value))}
          className="h-2 min-w-0 flex-1 accent-[#4942E4]"
        />
        <button type="button" aria-label="크게" onClick={() => setZoomKeep(zoom + 0.25)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[#C4B0FF]/30 disabled:opacity-40">
          <Plus className="size-4" />
        </button>
      </div>

      <div className="mt-5 flex gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-2xl border border-[#C4B0FF] py-3 font-semibold text-[#4942E4]">취소</button>
        <button type="button" onClick={apply} disabled={!img} className="flex-1 rounded-2xl bg-[#4942E4] py-3 font-semibold text-white disabled:opacity-50">적용</button>
      </div>
    </dialog>
  );
}
