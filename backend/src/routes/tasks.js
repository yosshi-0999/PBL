import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { parseId, parseSceneTagIds, TASK_COLUMNS, taskFromRow, taskInput } from "../lib/planner.js";
import { loadSceneTagMap, replaceSceneTags, SCENE_TAG_TABLES, sceneTagsExist } from "../lib/scene-tags.js";

// タスクの API。すべてログイン必須で、RLS で本人のタスクだけが対象になる。
const router = Router();
router.use(requireAuth);

const TAGS = SCENE_TAG_TABLES.task;

// タスクの入力と場面タグをまとめてチェックする。おかしければ { error }
async function readBody(req, options) {
  const input = taskInput(req.body, options);
  if (input.error) return input;
  const scene = parseSceneTagIds(req.body?.sceneTagIds);
  if (scene.error) return scene;
  if (scene.tagIds && !(await sceneTagsExist(req.supabase, scene.tagIds))) {
    return { error: "選べない場面が含まれています" };
  }
  return { value: input.value, tagIds: scene.tagIds };
}

// 書き込んだタスクの行に、場面タグを付けて返す（tagIds が undefined なら今のタグを読む）
async function withTags(req, row, tagIds) {
  if (tagIds) {
    await replaceSceneTags(req.supabase, TAGS, row.id, tagIds);
    return taskFromRow(row, tagIds);
  }
  const map = await loadSceneTagMap(req.supabase, TAGS, [row.id]);
  return taskFromRow(row, map.get(row.id) ?? []);
}

// GET /api/tasks … 自分のタスクを返す（未完了が先、期限の近い順）
router.get("/", async (req, res) => {
  const { data, error } = await req.supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .order("completed_at", { nullsFirst: true })
    .order("due_at", { nullsFirst: false })
    .order("id");
  if (error) throw error;
  const tags = await loadSceneTagMap(req.supabase, TAGS);
  res.json({ tasks: data.map((row) => taskFromRow(row, tags.get(row.id) ?? [])) });
});

// POST /api/tasks … タスクを追加する。body: { title, due?, priority?, sceneTagIds? }
router.post("/", async (req, res) => {
  const body = await readBody(req);
  if (body.error) return res.status(400).json({ error: body.error });

  const { data, error } = await req.supabase.from("tasks").insert(body.value).select(TASK_COLUMNS).single();
  if (error) throw error;
  res.status(201).json({ task: await withTags(req, data, body.tagIds ?? []) });
});

// PATCH /api/tasks/:id … タスクを変更する。送った項目だけ変わる。body: { title?, due?, priority?, done?, sceneTagIds? }
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "タスクが見つかりません" });
  const body = await readBody(req, { partial: true });
  if (body.error) return res.status(400).json({ error: body.error });

  const { data, error } = await req.supabase
    .from("tasks")
    .update(body.value)
    .eq("id", id)
    .select(TASK_COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "タスクが見つかりません" });
  res.json({ task: await withTags(req, data, body.tagIds) });
});

// DELETE /api/tasks/:id … タスクを削除する（場面タグは一緒に消える）
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "タスクが見つかりません" });

  const { data, error } = await req.supabase.from("tasks").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) return res.status(404).json({ error: "タスクが見つかりません" });
  res.status(204).end();
});

export default router;
