// 予定・タスクに付けた場面タグ（schedule_tags / task_tags）の読み書き。
// どれも req.supabase（本人として接続）を渡して使うので、RLS で本人の行だけが対象になる。

// 予定（schedule_tags）とタスク（task_tags）で、持ち主の列の名前だけが違う
export const SCENE_TAG_TABLES = {
  schedule: { table: "schedule_tags", column: "schedule_id" },
  task: { table: "task_tags", column: "task_id" },
};

// 持ち主の id → 場面タグの id の一覧 の Map を返す。ownerIds を渡せばその行だけ読む
export async function loadSceneTagMap(supabase, { table, column }, ownerIds) {
  let query = supabase.from(table).select(`${column}, tag_id`).order("tag_id");
  if (ownerIds) {
    if (ownerIds.length === 0) return new Map();
    query = query.in(column, ownerIds);
  }
  const { data, error } = await query;
  if (error) throw error;

  const map = new Map();
  for (const row of data) {
    const list = map.get(row[column]) ?? [];
    list.push(row.tag_id);
    map.set(row[column], list);
  }
  return map;
}

// 渡した id がすべて場面タグとして存在するか確かめる
export async function sceneTagsExist(supabase, tagIds) {
  if (tagIds.length === 0) return true;
  const { data, error } = await supabase.from("tags").select("id").eq("type", "scene").in("id", tagIds);
  if (error) throw error;
  return data.length === tagIds.length;
}

// 予定・タスクの場面タグを、渡した一覧に置き換える
export async function replaceSceneTags(supabase, { table, column }, ownerId, tagIds) {
  const removed = await supabase.from(table).delete().eq(column, ownerId);
  if (removed.error) throw removed.error;
  if (tagIds.length === 0) return;

  const { error } = await supabase.from(table).insert(tagIds.map((tagId) => ({ [column]: ownerId, tag_id: tagId })));
  if (error) throw error;
}
