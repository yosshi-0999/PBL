// Supabase の接続情報を環境変数から読む。未設定なら分かりやすいエラーにする。
// NEXT_PUBLIC_ が付いた値はブラウザにも渡る。publishable key は公開してよい鍵なので問題ない。
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL と NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY を frontend/.env.local に設定してください（frontend/.env.example 参照）",
    );
  }
  return { url, key };
}
