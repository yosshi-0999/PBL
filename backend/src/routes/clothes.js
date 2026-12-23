import { randomUUID } from "node:crypto";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const BUCKET = "clothes-photos";
const CATEGORIES = ["トップス", "ボトムス", "アウター", "靴", "小物"];
const COLUMNS = "id,name,category,color,photo_path,favorite";
router.use(requireAuth);

function validId(id) {
  return typeof id === "string" && /^[1-9]\d*$/.test(id);
}

function readTags(value) {
  if (!Array.isArray(value) || value.length > 20 || value.some((id) => !Number.isSafeInteger(id) || id < 1)) return null;
  return [...new Set(value)];
}

async function tagsExist(db, ids) {
  if (!ids.length) return true;
  const { data, error } = await db.from("tags").select("id").eq("type", "item").in("id", ids);
  if (error) throw error;
  return data.length === ids.length;
}

async function present(db, rows, userId) {
  if (!rows.length) return [];
  const { data: links, error } = await db.from("clothes_tags").select("clothes_id,tag_id").eq("user_id", userId).in("clothes_id", rows.map((row) => row.id));
  if (error) throw error;
  const { data: urls, error: urlError } = await db.storage.from(BUCKET).createSignedUrls(rows.map((row) => row.photo_path), 3600);
  if (urlError) throw urlError;
  return rows.map((row, index) => {
    if (!urls[index]?.signedUrl) throw new Error("写真を読み込めませんでした");
    return { id: String(row.id), name: row.name, category: row.category, color: row.color ?? "", favorite: row.favorite,
      image: urls[index].signedUrl, tagIds: links.filter((link) => String(link.clothes_id) === String(row.id)).map((link) => link.tag_id) };
  });
}

async function replaceTags(db, userId, id, ids) {
  const { data, error } = await db.from("clothes_tags").select("tag_id").eq("clothes_id", id).eq("user_id", userId);
  if (error) throw error;
  const existing = data.map((link) => link.tag_id);
  const added = ids.filter((tagId) => !existing.includes(tagId));
  const removed = existing.filter((tagId) => !ids.includes(tagId));
  if (added.length) {
    const { error: insertError } = await db.from("clothes_tags").insert(added.map((tag_id) => ({ clothes_id: id, user_id: userId, tag_id })));
    if (insertError) throw insertError;
  }
  if (removed.length) {
    const { error: deleteError } = await db.from("clothes_tags").delete().eq("clothes_id", id).eq("user_id", userId).in("tag_id", removed);
    if (deleteError) throw deleteError;
  }
}

router.get("/", async (req, res) => {
  const { data, error } = await req.supabase.from("clothes").select(COLUMNS).eq("user_id", req.user.id).order("id", { ascending: false });
  if (error) throw error;
  res.json({ clothes: await present(req.supabase, data, req.user.id) });
});

router.post("/", async (req, res) => {
  const { name, category, color = "", image } = req.body ?? {};
  const tagIds = readTags(req.body?.tagIds ?? []);
  if (typeof name !== "string" || !name.trim() || name.trim().length > 50 || !CATEGORIES.includes(category) ||
      typeof color !== "string" || color.trim().length > 30 || !tagIds || typeof image !== "string" ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > 900000) {
    return res.status(400).json({ error: "服の入力内容または写真を確認してください" });
  }
  if (!(await tagsExist(req.supabase, tagIds))) return res.status(400).json({ error: "服の種類を確認してください" });
  const bytes = Buffer.from(image.split(",")[1], "base64");
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return res.status(400).json({ error: "JPEG 写真を指定してください" });
  const path = `${req.user.id}/${randomUUID()}.jpg`;
  const { error: uploadError } = await req.supabase.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg" });
  if (uploadError) {
    console.error("服の写真の保存に失敗しました", uploadError.message);
    return res.status(500).json({ error: "写真を保存できませんでした。" });
  }
  const { data, error } = await req.supabase.from("clothes").insert({ name: name.trim(), category, color: color.trim(), photo_path: path }).select(COLUMNS).single();
  if (error) {
    await req.supabase.storage.from(BUCKET).remove([path]);
    console.error("服の情報の保存に失敗しました", error.message);
    return res.status(500).json({ error: "服の情報を保存できませんでした。" });
  }
  try {
    await replaceTags(req.supabase, req.user.id, data.id, tagIds);
  } catch (tagError) {
    console.error("服タグの保存に失敗しました", tagError.message);
    return res.status(500).json({ error: "服は保存されましたが、タグを保存できませんでした。一覧を再読み込みしてください。" });
  }
  res.status(201).json({ clothes: (await present(req.supabase, [data], req.user.id))[0] });
});

router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) return res.status(404).json({ error: "服が見つかりません" });
  const { favorite, tagIds: rawTags } = req.body ?? {};
  const tagIds = rawTags === undefined ? undefined : readTags(rawTags);
  if ((favorite !== undefined && typeof favorite !== "boolean") || tagIds === null ||
      (tagIds && !(await tagsExist(req.supabase, tagIds)))) return res.status(400).json({ error: "入力内容を確認してください" });
  const { data: row, error } = await req.supabase.from("clothes").select(COLUMNS).eq("id", id).eq("user_id", req.user.id).maybeSingle();
  if (error) throw error;
  if (!row) return res.status(404).json({ error: "服が見つかりません" });
  if (favorite !== undefined) {
    const { error: updateError } = await req.supabase.from("clothes").update({ favorite }).eq("id", id);
    if (updateError) throw updateError;
  }
  if (tagIds) await replaceTags(req.supabase, req.user.id, id, tagIds);
  res.json({ clothes: (await present(req.supabase, [{ ...row, ...(favorite === undefined ? {} : { favorite }) }], req.user.id))[0] });
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) return res.status(404).json({ error: "服が見つかりません" });
  const { data, error } = await req.supabase.from("clothes").delete().eq("id", id).eq("user_id", req.user.id).select("photo_path");
  if (error) throw error;
  if (!data.length) return res.status(404).json({ error: "服が見つかりません" });
  const { error: photoError } = await req.supabase.storage.from(BUCKET).remove([data[0].photo_path]);
  if (photoError) console.error("服の写真を削除できませんでした", photoError.message);
  res.status(204).end();
});

export default router;
