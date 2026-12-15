import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

// Server Component・Server Action で使う Supabase クライアント。
// ログイン情報は Cookie に入っているので、リクエストの Cookie を読み書きする。
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component からは Cookie を書けない。
          // セッションの更新は proxy で毎回行っているので、ここでは無視してよい。
        }
      },
    },
  });
}
