import { pagesConfig } from "./config";

function backend() {
  return pagesConfig.provider === "supabase" ? import("./supabase") : import("./firebase");
}

export const ownerSession = async () => (await backend()).ownerSession();
export const ownerLogin = async (id = "", password = "") => pagesConfig.provider === "firebase" ? (await import("./firebase")).ownerLogin() : (await import("./supabase")).ownerLogin(id, password);
export const ownerLogout = async () => (await backend()).ownerLogout();
export async function pagesApi<T>(path: string, init: RequestInit): Promise<T> {
  try {
    return await (await backend()).request(path, init.method ?? "GET", typeof init.body === "string" ? JSON.parse(init.body) : {}) as T;
  } catch (e) {
    if (e instanceof PageError) throw e;
    throw new Error("저장 공간에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
  }
}

export class PageError extends Error {}
export const missingSetup = () => new PageError("아직 저장 공간이 연결되지 않았어요. 운영자가 배포 안내서의 설정을 마쳐야 해요.");
export const notOwner = () => new PageError("이 사이트의 관리자 계정만 들어갈 수 있어요.");
