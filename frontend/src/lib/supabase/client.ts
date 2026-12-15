import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

// Client Component（ブラウザ）で使う Supabase クライアント。
// ログイン情報はサーバー側と同じ Cookie から読む。
export function createClient() {
  const { url, key } = getSupabaseEnv();
  return createBrowserClient(url, key);
}
