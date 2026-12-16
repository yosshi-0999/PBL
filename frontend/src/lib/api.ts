import { createClient } from "@/lib/supabase/server";

// バックエンド（Express）を呼ぶための関数。Server Component・Server Action から使う。
// Next.js のサーバーから呼ぶので、ブラウザの CORS の制限は受けない。

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getBackendUrl() {
  // 未設定なら開発用のバックエンドを使う
  return (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");
}

// ログイン中ならアクセストークンを `Authorization: Bearer` で付けて呼ぶ。
// トークンが本物かどうかはバックエンドが Supabase に問い合わせて確かめる。
// バックエンドがエラーを返したら ApiError、つながらなければ fetch のエラーを投げる。
export async function backendFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers = new Headers(init.headers);
  if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const response = await fetch(getBackendUrl() + path, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(body.error ?? `バックエンドの呼び出しに失敗しました（${response.status}）`, response.status);
  }
  return body as T;
}

// --- API ごとの型と関数 ---

export type Me = { user: { id: string; email: string } };

export type Tag = {
  id: number;
  type: "scene" | "item" | "style";
  name: string;
  sort_order: number;
  is_custom: boolean;
};

export const getMe = () => backendFetch<Me>("/api/me");

export const getTags = () => backendFetch<{ tags: Tag[] }>("/api/tags");
