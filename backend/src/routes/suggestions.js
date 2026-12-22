import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { jstToIso } from "../lib/planner.js";
import { loadSceneTagMap, SCENE_TAG_TABLES } from "../lib/scene-tags.js";
import { scenesForDate, scoreSuggestions, suggestionInput } from "../lib/suggest.js";

// コーデ提案の API。服はまだブラウザに保存しているので、画面から服の一覧を受け取って点数を付ける。
// 予定・タスク・タグ・相性表は DB から読む（req.supabase なので RLS で本人の予定・タスクだけ）。
const router = Router();
router.use(requireAuth);

// その日の予定と、その日が期限の未完了タスクから、場面タグの id を集める
async function loadDayScenes(supabase, date) {
  const start = jstToIso(date);
  if (!start) return null;
  const end = new Date(new Date(start).getTime() + 24 * 60 * 60 * 1000).toISOString();

  const [schedules, tasks] = await Promise.all([
    supabase.from("schedules").select("id, starts_at").gte("starts_at", start).lt("starts_at", end),
    supabase.from("tasks").select("id, due_at, completed_at").is("completed_at", null).gte("due_at", start).lt("due_at", end),
  ]);
  if (schedules.error) throw schedules.error;
  if (tasks.error) throw tasks.error;

  const [scheduleTags, taskTags] = await Promise.all([
    loadSceneTagMap(supabase, SCENE_TAG_TABLES.schedule, schedules.data.map((row) => row.id)),
    loadSceneTagMap(supabase, SCENE_TAG_TABLES.task, tasks.data.map((row) => row.id)),
  ]);
  return scenesForDate(
    date,
    schedules.data.map((row) => ({ ...row, sceneTagIds: scheduleTags.get(row.id) ?? [] })),
    tasks.data.map((row) => ({ ...row, sceneTagIds: taskTags.get(row.id) ?? [] })),
  );
}

// POST /api/suggestions … 服ごとの点数と理由を返す
// body: { date, items: [{ id, category, tagIds }], sceneTagIds?, weather?: { maxTemp, precipitation } }
// sceneTagIds を省くと、その日の予定・タスクに付いた場面を使う
router.post("/", async (req, res) => {
  const input = suggestionInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const { date, items, weather } = input.value;

  const sceneTagIds = input.value.sceneTagIds ?? (await loadDayScenes(req.supabase, date));
  if (!sceneTagIds) return res.status(400).json({ error: "存在しない日付です" });

  // タグの名前（理由の表示と天気のルールに使う）。RLS でシステムタグと本人の独自タグだけが読める
  const tagsResult = await req.supabase.from("tags").select("id, type, name").in("type", ["scene", "item"]);
  if (tagsResult.error) throw tagsResult.error;
  const tagNames = new Map(tagsResult.data.map((tag) => [tag.id, tag.name]));

  let compatRows = [];
  if (sceneTagIds.length > 0) {
    const { data, error } = await req.supabase
      .from("tag_compat")
      .select("scene_tag_id, item_tag_id, score, is_forbidden")
      .in("scene_tag_id", sceneTagIds);
    if (error) throw error;
    compatRows = data.map((row) => ({
      taskTagId: row.scene_tag_id,
      fashionTagId: row.item_tag_id,
      score: row.score,
      isForbidden: row.is_forbidden,
    }));
  }

  res.json({
    date,
    scenes: sceneTagIds.map((id) => ({ id, name: tagNames.get(id) ?? `#${id}` })),
    weather,
    items: scoreSuggestions({ sceneTagIds, items, compatRows, tagNames, weather }),
  });
});

export default router;
