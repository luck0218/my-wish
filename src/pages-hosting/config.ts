// GitHub Pages 공개 설정. Publishable key만 사용하고 비밀 키는 절대 넣지 마세요.
export const pagesConfig = {
  provider: "supabase" as "firebase" | "supabase",
  firebase: { apiKey: "", authDomain: "", projectId: "", appId: "" },
  supabase: {
    url: "https://ygxddymednuckfmgvnws.supabase.co",
    publishableKey: "sb_publishable_i4GEMpkGdfA6LJ2gweckKQ_1P3Fral0",
  },
};
