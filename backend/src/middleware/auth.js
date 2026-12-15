import { getSupabase, getSupabaseForUser } from "../lib/supabase.js";

// ログイン必須の API に付けるミドルウェア。
// フロントから `Authorization: Bearer <アクセストークン>` を受け取り、Supabase でトークンを確かめる。
// 通ったら req.user にユーザー、req.supabase にそのユーザーとして DB を読み書きするクライアントを入れる。
// req.supabase を使えば RLS が効くので、本人のデータしか読み書きできない。
export async function requireAuth(req, res, next) {
  const header = req.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) {
    return res.status(401).json({ error: "ログインが必要です" });
  }

  const { data, error } = await getSupabase().auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ error: "ログインの有効期限が切れています。もう一度ログインしてください" });
  }

  req.user = data.user;
  req.supabase = getSupabaseForUser(token);
  next();
}
