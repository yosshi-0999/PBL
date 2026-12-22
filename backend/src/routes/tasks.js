import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { parseId, TASK_COLUMNS, taskFromRow, taskInput } from "../lib/planner.js";

// タスクの API。すべてログイン必須で、RLS で本人のタスクだけが対象になる。
const router = Router();
router.use(requireAuth);

// GET /api/tasks … 自分のタスクを返す（未完了が先、期限の近い順）
router.get("/", async (req, res) => {
  const { data, error } = await req.supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .order("completed_at", { nullsFirst: true })
    .order("due_at", { nullsFirst: false })
    .order("id");
  if (error) throw error;
  res.json({ tasks: data.map(taskFromRow) });
});

// POST /api/tasks … タスクを追加する。body: { title, due?, priority? }
router.post("/", async (req, res) => {
  const input = taskInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });

  const { data, error } = await req.supabase.from("tasks").insert(input.value).select(TASK_COLUMNS).single();
  if (error) throw error;
  res.status(201).json({ task: taskFromRow(data) });
});

// PATCH /api/tasks/:id … タスクを変更する。送った項目だけ変わる。body: { title?, due?, priority?, done? }
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "タスクが見つかりません" });
  const input = taskInput(req.body, { partial: true });
  if (input.error) return res.status(400).json({ error: input.error });

  const { data, error } = await req.supabase
    .from("tasks")
    .update(input.value)
    .eq("id", id)
    .select(TASK_COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "タスクが見つかりません" });
  res.json({ task: taskFromRow(data) });
});

// DELETE /api/tasks/:id … タスクを削除する
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "タスクが見つかりません" });

  const { data, error } = await req.supabase.from("tasks").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) return res.status(404).json({ error: "タスクが見つかりません" });
  res.status(204).end();
});

export default router;
