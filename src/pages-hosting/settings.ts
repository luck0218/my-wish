// GitHub Pages판 규칙·배경 설정. Worker(worker/index.ts)와 같은 검사를 브라우저에서도 하고,
// 읽을 때도 한 번 더 걸러서 화면에 이상한 값이 들어가지 않게 한다.
import { type Background, type ChatColors, type Rule, defaultBackground, normalizeRules, rules } from "../content";
import { PageError } from "./backend";

/** Firestore 문서 하나가 1MiB 라 배경 사진은 이보다 작아야 한다. */
export const PAGES_PHOTO_MAX = 900_000;

const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : "");
const isPhoto = (v: unknown): v is string => typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= PAGES_PHOTO_MAX;
const cut = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function cleanRules(input: unknown): Rule[] {
  if (!Array.isArray(input) || input.length > 12) throw new PageError("규칙은 12개까지 적을 수 있어요.");
  return input
    .map(r => ({ title: cut((r as Rule)?.title, 100), body: cut((r as Rule)?.body, 600) }))
    .filter(r => r.title || r.body);
}

export function cleanBackground(input: unknown, strict: boolean): Background {
  const b = (input ?? {}) as Partial<Background>;
  let kind: Background["kind"] = b.kind === "color" || b.kind === "photo" ? b.kind : "default";
  const photo = kind === "photo" && isPhoto(b.photo) ? b.photo : "";
  if (kind === "photo" && !photo) {
    if (strict) throw new PageError("사진이 너무 크거나 열 수 없어요. 다른 사진을 골라 주세요.");
    kind = "default";
  }
  const raw = (b.colors ?? {}) as Partial<ChatColors>;
  return {
    kind,
    color: hex(b.color) || defaultBackground.color,
    photo,
    colors: { qBubble: hex(raw.qBubble), qText: hex(raw.qText), aBubble: hex(raw.aBubble), aText: hex(raw.aText), meta: hex(raw.meta) },
  };
}

const parse = (v: unknown) => { try { return typeof v === "string" ? JSON.parse(v) : undefined; } catch { return undefined; } };

/** 저장된 JSON 글자를 GET /api/settings 와 같은 모양으로. */
export function readSettings(rulesJson: unknown, backgroundJson: unknown, wishesOpen: unknown) {
  const r = parse(rulesJson);
  return {
    rules: r === undefined ? rules.items : normalizeRules(r),
    background: cleanBackground(parse(backgroundJson), false),
    wishesOpen: wishesOpen !== false,
  };
}
