// /api 는 여기서, 나머지 화면은 정적 파일(ASSETS)이 처리한다.
import { Hono } from "hono";
import { type Background, type ChatColors, type Rule, defaultBackground, defaultChatColors, defaultProfile, normalizeRules, rules } from "../src/content";
import { type Bindings, bad, clean, describeError, ownerOnly, rateLimited } from "./lib";

const app = new Hono<{ Bindings: Bindings }>().basePath("/api");

app.use("*", async (c, next) => {
  await next();
  c.header("cache-control", "no-store");
  c.header("x-robots-tag", "noindex");
  c.header("x-content-type-options", "nosniff");
  c.header("referrer-policy", "no-referrer");
});

app.get("/health", c => c.json({ ok: true }));

type Profile = { nickname: string; bio: string; photo: string };
async function readProfile(db: D1Database): Promise<Profile> {
  const row = await db.prepare("SELECT nickname, bio, photo FROM profile WHERE id = 1").first<Profile>();
  return row ?? { ...defaultProfile, photo: "" };
}

// --- 방문자 ---
app.get("/profile", async c => c.json({ profile: await readProfile(c.env.DB) }));

app.get("/answers", async c => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, body, answer, answered_at, created_at FROM questions WHERE answer IS NOT NULL ORDER BY answered_at DESC LIMIT 200",
  ).all();
  return c.json({ rows: results });
});

app.post("/questions", async c => {
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const body = clean(b.body, 500);
  if (!body) return bad(c, "질문을 적어 주세요");
  if (await rateLimited(c, "question", 10, 600)) return bad(c, "질문을 너무 많이 보냈어요. 잠시 뒤 다시 보내 주세요", 429);
  const r = await c.env.DB.prepare("INSERT INTO questions (body) VALUES (?)").bind(body).run();
  return c.json({ id: r.meta.last_row_id }, 201);
});

app.post("/wishes", async c => {
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const body = clean(b.body, 1000);
  if (!body) return bad(c, "소원을 적어 주세요");
  if ((await readSetting(c.env.DB, "wishes_open", true)) === false) return bad(c, "지금은 소원 비는 게 불가능해요!", 403);
  if (await rateLimited(c, "wish", 10, 600)) return bad(c, "소원을 너무 많이 빌었어요. 잠시 뒤 다시 빌어 주세요", 429);
  await c.env.DB.prepare("INSERT INTO wishes (body) VALUES (?)").bind(body).run();
  return c.json({ ok: true }, 201);
});

// --- 답변자(관리자) ---
app.get("/admin/check", ownerOnly, c => c.json({ ok: true }));

app.get("/admin/questions", ownerOnly, async c => {
  const { results } = await c.env.DB.prepare("SELECT * FROM questions ORDER BY id DESC LIMIT 1000").all();
  return c.json({ rows: results });
});

app.patch("/admin/questions/:id", ownerOnly, async c => {
  const id = Number(c.req.param("id"));
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const answer = clean(b.answer, 2000);
  if (answer) {
    await c.env.DB.prepare("UPDATE questions SET answer = ?, answered_at = COALESCE(answered_at, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) WHERE id = ?").bind(answer, id).run();
  } else {
    await c.env.DB.prepare("UPDATE questions SET answer = NULL, answered_at = NULL WHERE id = ?").bind(id).run();
  }
  const row = await c.env.DB.prepare("SELECT * FROM questions WHERE id = ?").bind(id).first();
  if (!row) return bad(c, "없는 질문이에요", 404);
  return c.json({ row });
});

app.delete("/admin/questions/:id", ownerOnly, async c => {
  await c.env.DB.prepare("DELETE FROM questions WHERE id = ?").bind(Number(c.req.param("id"))).run();
  return c.json({ ok: true });
});

app.get("/admin/wishes", ownerOnly, async c => {
  const { results } = await c.env.DB.prepare("SELECT * FROM wishes ORDER BY id DESC LIMIT 1000").all();
  return c.json({ rows: results });
});

app.patch("/admin/wishes/:id", ownerOnly, async c => {
  const id = Number(c.req.param("id"));
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  await c.env.DB.prepare("UPDATE wishes SET is_read = ? WHERE id = ?").bind(b.is_read ? 1 : 0, id).run();
  return c.json({ row: await c.env.DB.prepare("SELECT * FROM wishes WHERE id = ?").bind(id).first() });
});

app.delete("/admin/wishes/:id", ownerOnly, async c => {
  await c.env.DB.prepare("DELETE FROM wishes WHERE id = ?").bind(Number(c.req.param("id"))).run();
  return c.json({ ok: true });
});

app.get("/admin/profile", ownerOnly, async c => {
  const row = await c.env.DB.prepare("SELECT photo_src FROM profile WHERE id = 1").first<{ photo_src: string }>();
  return c.json({ profile: { ...(await readProfile(c.env.DB)), photo_src: row?.photo_src ?? "" } });
});

app.put("/admin/profile", ownerOnly, async c => {
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const nickname = clean(b.nickname, 30);
  const bio = clean(b.bio, 120);
  const photo = typeof b.photo === "string" ? b.photo : "";
  if (!nickname) return bad(c, "닉네임을 적어 주세요");
  const photoSrc = typeof b.photo_src === "string" && photo ? b.photo_src : "";
  const isImg = (v: string, max: number) => /^data:image\/(jpeg|png|webp);base64,/.test(v) && v.length <= max;
  if (photo && !isImg(photo, 400_000)) return bad(c, "사진을 다시 골라 주세요");
  if (photoSrc && !isImg(photoSrc, 1_500_000)) return bad(c, "사진이 너무 커요. 다른 사진을 골라 주세요");
  await c.env.DB.prepare(
    "INSERT INTO profile (id, nickname, bio, photo, photo_src, updated_at) VALUES (1, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(id) DO UPDATE SET nickname = excluded.nickname, bio = excluded.bio, photo = excluded.photo, photo_src = excluded.photo_src, updated_at = excluded.updated_at",
  ).bind(nickname, bio, photo, photoSrc || photo).run();
  return c.json({ profile: { ...(await readProfile(c.env.DB)), photo_src: photoSrc || photo } });
});

// --- 규칙·배경 (settings 표의 rules, background 줄) ---
async function readSetting<T>(db: D1Database, key: string, fallback: T): Promise<T> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first<{ value: string }>();
  if (!row) return fallback;
  try { return JSON.parse(row.value) as T; } catch { return fallback; }
}
const writeSetting = (db: D1Database, key: string, value: unknown) =>
  db.prepare("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(key, JSON.stringify(value)).run();

app.get("/settings", async c => {
  const [r, background, wishesOpen] = await Promise.all([
    readSetting(c.env.DB, "rules", rules.items),
    readSetting(c.env.DB, "background", defaultBackground),
    readSetting(c.env.DB, "wishes_open", true),
  ]);
  return c.json({
    rules: normalizeRules(r),
    background: { ...defaultBackground, ...background, colors: { ...defaultChatColors, ...(background.colors ?? {}) } },
    wishesOpen: wishesOpen !== false,
  });
});

app.put("/admin/wish-box", ownerOnly, async c => {
  const b = (await c.req.json().catch(() => ({}))) as { open?: unknown };
  const open = b.open !== false;
  await writeSetting(c.env.DB, "wishes_open", open);
  return c.json({ wishesOpen: open });
});

app.put("/admin/rules", ownerOnly, async c => {
  const b = (await c.req.json().catch(() => ({}))) as { rules?: unknown };
  if (!Array.isArray(b.rules) || b.rules.length > 12) return bad(c, "규칙은 12개까지 적을 수 있어요");
  const items: Rule[] = b.rules
    .map(r => ({ title: clean((r as Rule)?.title, 100), body: clean((r as Rule)?.body, 600) }))
    .filter(r => r.title || r.body);
  await writeSetting(c.env.DB, "rules", items);
  return c.json({ rules: items });
});

app.put("/admin/background", ownerOnly, async c => {
  const b = (await c.req.json().catch(() => ({}))) as Partial<Background>;
  const kind = b.kind === "color" || b.kind === "photo" ? b.kind : "default";
  const color = typeof b.color === "string" && /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color : defaultBackground.color;
  const photo = kind === "photo" && typeof b.photo === "string" ? b.photo : "";
  if (kind === "photo" && !(/^data:image\/(jpeg|png|webp);base64,/.test(photo) && photo.length <= 1_500_000))
    return bad(c, "사진이 너무 크거나 열 수 없어요. 다른 사진을 골라 주세요");
  const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : "");
  const raw = (b.colors ?? {}) as Partial<ChatColors>;
  const colors: ChatColors = { qBubble: hex(raw.qBubble), qText: hex(raw.qText), aBubble: hex(raw.aBubble), aText: hex(raw.aText), meta: hex(raw.meta) };
  const value: Background = { kind, color, photo, colors };
  await writeSetting(c.env.DB, "background", value);
  return c.json({ background: value });
});

app.notFound(c => c.json({ error: "not found" }, 404));
app.onError((err, c) => {
  console.error(`[api] ${c.req.method} ${c.req.path} 500\n${describeError(err)}`);
  return c.json({ error: "잠시 뒤 다시 시도해 주세요" }, 500);
});

export default app;
