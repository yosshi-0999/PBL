import { getSupabase, getSupabaseForUser } from "../lib/supabase.js";

// `Authorization: Bearer <アクセストークン>` からトークンを取り出す。なければ空文字。
function readBearerToken(req) {
  const header = req.get("Authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
}

// トークンを Supabase で確かめ、通ったら req.user と req.supabase を用意する。
// 確かめられなければ 401 を返し、false を返す。
async function authenticate(token, req, res) {
  const { data, error } = await getSupabase().auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({ error: "ログインの有効期限が切れています。もう一度ログインしてください" });
    return false;
  }

  req.user = data.user;
  req.supabase = getSupabaseForUser(token);
  return true;
}

// ログイン必須の API に付けるミドルウェア。
// フロントから `Authorization: Bearer <アクセストークン>` を受け取り、Supabase でトークンを確かめる。
// 通ったら req.user にユーザー、req.supabase にそのユーザーとして DB を読み書きするクライアントを入れる。
// req.supabase を使えば RLS が効くので、本人のデータしか読み書きできない。
export async function requireAuth(req, res, next) {
  const token = readBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: "ログインが必要です" });
  }
  if (await authenticate(token, req, res)) next();
}

// ログインしていなくても使える API に付けるミドルウェア。
// トークンがなければそのまま通す（req.user は undefined）。
// トークンがあれば requireAuth と同じく確かめ、無効なら 401 を返す（期限切れに気づけるように）。
export async function optionalAuth(req, res, next) {
  const token = readBearerToken(req);
  if (!token) return next();
  if (await authenticate(token, req, res)) next();
}
