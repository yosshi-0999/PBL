import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { parseId, parseSceneTagIds, SCHEDULE_COLUMNS, scheduleFromRow, scheduleInput } from "../lib/planner.js";
import { loadSceneTagMap, replaceSceneTags, SCENE_TAG_TABLES, sceneTagsExist } from "../lib/scene-tags.js";

// 予定の API。すべてログイン必須で、req.supabase（本人として接続）を使うので RLS で本人の予定だけが対象になる。
const router = Router();
router.use(requireAuth);

const TAGS = SCENE_TAG_TABLES.schedule;

// 予定の入力と場面タグをまとめてチェックする。おかしければ { error }
async function readBody(req) {
  const input = scheduleInput(req.body);
  if (input.error) return input;
  const scene = parseSceneTagIds(req.body?.sceneTagIds);
  if (scene.error) return scene;
  if (scene.tagIds && !(await sceneTagsExist(req.supabase, scene.tagIds))) {
    return { error: "選べない場面が含まれています" };
  }
  return { value: input.value, tagIds: scene.tagIds };
}

// 書き込んだ予定の行に、場面タグを付けて返す（tagIds が undefined なら今のタグを読む）
async function withTags(req, row, tagIds) {
  if (tagIds) {
    await replaceSceneTags(req.supabase, TAGS, row.id, tagIds);
    return scheduleFromRow(row, tagIds);
  }
  const map = await loadSceneTagMap(req.supabase, TAGS, [row.id]);
  return scheduleFromRow(row, map.get(row.id) ?? []);
}

// GET /api/schedules … 自分の予定を日時の順に返す
router.get("/", async (req, res) => {
  const { data, error } = await req.supabase.from("schedules").select(SCHEDULE_COLUMNS).order("starts_at").order("id");
  if (error) throw error;
  const tags = await loadSceneTagMap(req.supabase, TAGS);
  res.json({ schedules: data.map((row) => scheduleFromRow(row, tags.get(row.id) ?? [])) });
});

// POST /api/schedules … 予定を追加する。body: { title, date, time?, memo?, sceneTagIds? }
router.post("/", async (req, res) => {
  const body = await readBody(req);
  if (body.error) return res.status(400).json({ error: body.error });

  const { data, error } = await req.supabase.from("schedules").insert(body.value).select(SCHEDULE_COLUMNS).single();
  if (error) throw error;
  res.status(201).json({ schedule: await withTags(req, data, body.tagIds ?? []) });
});

// PATCH /api/schedules/:id … 予定を変更する。body は追加と同じ（sceneTagIds を省くとタグはそのまま）
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "予定が見つかりません" });
  const body = await readBody(req);
  if (body.error) return res.status(400).json({ error: body.error });

  const { data, error } = await req.supabase
    .from("schedules")
    .update(body.value)
    .eq("id", id)
    .select(SCHEDULE_COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "予定が見つかりません" });
  res.json({ schedule: await withTags(req, data, body.tagIds) });
});

// DELETE /api/schedules/:id … 予定を削除する（ぶら下がっていたタスクは残る。場面タグは一緒に消える）
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "予定が見つかりません" });

  const { data, error } = await req.supabase.from("schedules").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) return res.status(404).json({ error: "予定が見つかりません" });
  res.status(204).end();
});

export default router;
