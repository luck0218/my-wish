// 이 앱의 기본 문구. Worker 도 이 파일을 import 한다 — 이미지·컴포넌트를 import 하지 않는다.

export const content = {
  title: "My wish",
  description: "",
};

/** 답변자가 관리 화면에서 프로필을 저장하기 전까지 보이는 값. */
export const defaultProfile = {
  nickname: "달토끼",
  bio: "",
};

/** 「규칙 보기」 기본값. 관리 화면에서 저장하면 그 값이 대신 보인다. **글** 은 굵게. */
export type Rule = { title: string; body: string };
export const rules: { items: Rule[] } = {
  items: [
    { title: "인터넷 기본 예절을 지켜서 질문해주세요.", body: "욕설 사용시 무통보 삭제합니다." },
    { title: "타작가님 언급은 삼가해주세요.", body: "불필요한 경우라 판단되는 경우 무통보 삭제합니다." },
    { title: "연재 재촉은 금합니다.", body: "연재 요청·소재 신청의 경우 **'별에게 소원 빌기'**란을 활용해주세요." },
  ],
};

/** 방문자 화면 배경. default 는 원래 밤하늘·연보라 그라데이션. */
/** 채팅 말풍선·글자 색. 빈 칸("")은 원래 색. */
export type ChatColors = { qBubble: string; qText: string; aBubble: string; aText: string; meta: string };
export const defaultChatColors: ChatColors = { qBubble: "", qText: "", aBubble: "", aText: "", meta: "" };
export type Background = { kind: "default" | "color" | "photo"; color: string; photo: string; colors: ChatColors };
export const defaultBackground: Background = { kind: "default", color: "#4942E4", photo: "", colors: defaultChatColors };

/** 예전 형식([글, 굵게?][])의 규칙도 **글** 문자열로 바꿔 읽는다. */
export function normalizeRules(v: unknown): Rule[] {
  if (!Array.isArray(v)) return rules.items;
  return v.map(r => {
    const x = (r ?? {}) as { title?: unknown; body?: unknown };
    const body = Array.isArray(x.body)
      ? x.body.map(p => (Array.isArray(p) ? (p[1] ? `**${p[0]}**` : String(p[0] ?? "")) : String(p ?? ""))).join("")
      : typeof x.body === "string" ? x.body : "";
    return { title: typeof x.title === "string" ? x.title : "", body };
  });
}
