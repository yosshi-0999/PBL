import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { parseId, SCHEDULE_COLUMNS, scheduleFromRow, scheduleInput } from "../lib/planner.js";

// 予定の API。すべてログイン必須で、req.supabase（本人として接続）を使うので RLS で本人の予定だけが対象になる。
const router = Router();
router.use(requireAuth);

// GET /api/schedules … 自分の予定を日時の順に返す
router.get("/", async (req, res) => {
  const { data, error } = await req.supabase.from("schedules").select(SCHEDULE_COLUMNS).order("starts_at").order("id");
  if (error) throw error;
  res.json({ schedules: data.map(scheduleFromRow) });
});

// POST /api/schedules … 予定を追加する。body: { title, date, time?, memo? }
router.post("/", async (req, res) => {
  const input = scheduleInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });

  const { data, error } = await req.supabase.from("schedules").insert(input.value).select(SCHEDULE_COLUMNS).single();
  if (error) throw error;
  res.status(201).json({ schedule: scheduleFromRow(data) });
});

// PATCH /api/schedules/:id … 予定を変更する。body は追加と同じ
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "予定が見つかりません" });
  const input = scheduleInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });

  const { data, error } = await req.supabase
    .from("schedules")
    .update(input.value)
    .eq("id", id)
    .select(SCHEDULE_COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "予定が見つかりません" });
  res.json({ schedule: scheduleFromRow(data) });
});

// DELETE /api/schedules/:id … 予定を削除する（ぶら下がっていたタスクは残る）
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "予定が見つかりません" });

  const { data, error } = await req.supabase.from("schedules").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) return res.status(404).json({ error: "予定が見つかりません" });
  res.status(204).end();
});

export default router;
