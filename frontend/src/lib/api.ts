import { createClient } from "@/lib/supabase/server";
import type { PlannerData, Schedule, TagOption, Task } from "./planner-types";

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

export const getTags = (type?: Tag["type"]) =>
  backendFetch<{ tags: Tag[] }>(type ? `/api/tags?type=${type}` : "/api/tags");

// 画面で選ぶためのタグの一覧（id と名前だけ）。読めなければ null
export async function getTagOptions(type: Tag["type"]): Promise<TagOption[] | null> {
  try {
    const { tags } = await getTags(type);
    return tags.map(({ id, name }) => ({ id, name }));
  } catch {
    return null;
  }
}

// --- 予定・タスク（型は planner-types.ts。画面からも使うので分けてある） ---

export async function getPlanner(): Promise<PlannerData> {
  const [{ schedules }, { tasks }] = await Promise.all([
    backendFetch<{ schedules: Schedule[] }>("/api/schedules"),
    backendFetch<{ tasks: Task[] }>("/api/tasks"),
  ]);
  return { schedules, tasks };
}

// 画面に出すエラーメッセージ。バックエンドが起動していないときは fetch 自体が失敗する
export function toErrorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return "バックエンドにつながりません。npm run dev:backend で起動しているか確認してください";
}
