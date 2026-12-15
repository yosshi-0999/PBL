import { createClient } from "@supabase/supabase-js";

let client;

const CLIENT_OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false },
};

function readEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL と SUPABASE_PUBLISHABLE_KEY を backend/.env に設定してください");
  }
  return { url, key };
}

// Supabase クライアントを返す。環境変数が未設定ならエラーにする。
// サーバー起動時ではなく最初に使うときに作るので、未設定でも /api/health などは動く。
export function getSupabase() {
  if (client) return client;

  const { url, key } = readEnv();
  client = createClient(url, key, CLIENT_OPTIONS);
  return client;
}

// ログイン中のユーザーとして DB にアクセスするクライアントを返す。
// アクセストークンを付けて問い合わせるので、RLS で本人のデータだけに絞られる。
// リクエストごとにトークンが違うので、使い回さずに毎回作る。
export function getSupabaseForUser(accessToken) {
  const { url, key } = readEnv();
  return createClient(url, key, {
    ...CLIENT_OPTIONS,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
