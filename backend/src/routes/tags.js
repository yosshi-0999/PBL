import { Router } from "express";
import { getSupabase } from "../lib/supabase.js";
import { optionalAuth } from "../middleware/auth.js";

const TAG_TYPES = ["scene", "item", "style"];

const router = Router();

// GET /api/tags?type=scene
// タグの一覧を返す。type を指定するとその種類だけ返す。
// - 未ログイン：システムタグだけ
// - ログイン中：システムタグと本人の独自タグ（is_custom が true）
router.get("/", optionalAuth, async (req, res) => {
  const { type } = req.query;
  if (type !== undefined && !TAG_TYPES.includes(type)) {
    return res.status(400).json({ error: `type は ${TAG_TYPES.join(" / ")} のどれかを指定してください` });
  }

  // ログイン中は本人として読むので RLS が効く。念のため条件でも本人とシステムのタグに絞る。
  let query = (req.supabase ?? getSupabase())
    .from("tags")
    .select("id, type, name, sort_order, user_id")
    .order("type")
    .order("sort_order")
    .order("id");
  query = req.user
    ? query.or(`user_id.is.null,user_id.eq.${req.user.id}`)
    : query.is("user_id", null);
  if (type) query = query.eq("type", type);

  const { data, error } = await query;
  if (error) throw error;

  // user_id はそのまま返さず、独自タグかどうかだけ返す
  res.json({
    tags: data.map(({ user_id, ...tag }) => ({ ...tag, is_custom: user_id !== null })),
  });
});

export default router;
