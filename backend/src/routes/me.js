import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/me
// ログイン中のユーザーの情報を返す。ログイン必須 API の見本も兼ねる。
router.get("/", requireAuth, (req, res) => {
  res.json({ user: { id: req.user.id, email: req.user.email } });
});

export default router;
