"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { AppShell } from "@/components/app-shell";
import { CATEGORIES, resizeImage, useCloset, type Category, type ClothingItem } from "@/lib/closet";
import type { TagOption } from "@/lib/planner-types";

const FILTERS = ["すべて", ...CATEGORIES] as const;
type Filter = (typeof FILTERS)[number];

// itemTags は服の種類（服タグ）の一覧。バックエンドから読めなければ null（種類は選べない）
export function ClosetView({ itemTags }: { itemTags: TagOption[] | null }) {
  const { items, ready, error, add, update, remove } = useCloset();
  const [typeId, setTypeId] = useState("");
  const [image, setImage] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("トップス");
  const [color, setColor] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<Filter>("すべて");
  const fileInput = useRef<HTMLInputElement>(null);
  const imageRequest = useRef(0);

  const visible = filter === "すべて" ? items : items.filter((item) => item.category === filter);

  async function handleImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const request = ++imageRequest.current;
    setImage("");
    setImageLoading(false);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage("画像ファイルを選択してください。");
      event.target.value = "";
      return;
    }
    setImageLoading(true);
    setMessage("写真を読み込み中です。");
    try {
      const resized = await resizeImage(file);
      if (request !== imageRequest.current) return;
      setImage(resized);
      setMessage("写真を読み込みました。");
    } catch (error) {
      if (request !== imageRequest.current) return;
      setMessage(error instanceof Error ? error.message : "写真の読み込みに失敗しました。");
      if (fileInput.current) fileInput.current.value = "";
    } finally {
      if (request === imageRequest.current) setImageLoading(false);
    }
  }

  async function addItem() {
    const trimmed = name.trim();
    if (!trimmed || !image) {
      setMessage("写真とアイテム名を入力してください。");
      return;
    }
    const item = {
      name: trimmed,
      category,
      color: color.trim(),
      image,
      tagIds: typeId ? [Number(typeId)] : [],
    };
    setSaving(true);
    const failure = await add(item);
    setSaving(false);
    if (failure) {
      setMessage(failure);
      return;
    }
    setName("");
    setColor("");
    setTypeId("");
    setImage("");
    if (fileInput.current) fileInput.current.value = "";
    setMessage("登録しました。");
  }

  async function toggleFavorite(target: ClothingItem) {
    setSaving(true);
    const failure = await update(target.id, { favorite: !target.favorite });
    setSaving(false);
    if (failure) setMessage(failure);
  }

  // 服の種類を変える（前に登録した服にもあとから付けられる）
  async function changeType(target: ClothingItem, value: string) {
    const tagIds = value ? [Number(value)] : [];
    setSaving(true);
    const failure = await update(target.id, { tagIds });
    setSaving(false);
    if (failure) setMessage(failure);
  }

  const typeName = (item: ClothingItem) =>
    itemTags?.find((tag) => tag.id === item.tagIds?.[0])?.name ?? "";

  async function removeItem(target: ClothingItem) {
    if (!confirm(`「${target.name}」を削除しますか？`)) return;
    setSaving(true);
    const failure = await remove(target.id);
    setSaving(false);
    if (failure) setMessage(failure);
  }

  return (
    <AppShell
      eyebrow="CLOSET / YOUR WARDROBE"
      title="クローゼット"
      subtitle="手持ちの服を整理して、新しい組み合わせを見つける。"
    >
      <section className="card closet-form">
        <div className="card-head">
          <h2>
            <span>＋</span> 服を登録する
          </h2>
        </div>
        <p className="muted small">写真を選び、アイテム情報を入力してください。</p>
        <div className="form-grid">
          <div className="form-field form-field-wide">
            <label htmlFor="clothingImage">服の写真</label>
            <input id="clothingImage" ref={fileInput} type="file" accept="image/*" onChange={handleImage} />
            {/* 縮小した写真（data URL）を表示するだけなので next/image は使わない */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {image && <img className="image-preview" src={image} alt="選択した服のプレビュー" />}
          </div>
          <div className="form-field">
            <label htmlFor="clothingName">アイテム名</label>
            <input
              id="clothingName"
              type="text"
              maxLength={50}
              placeholder="例：白のオーバーサイズシャツ"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="clothingCategory">カテゴリー</label>
            <select
              id="clothingCategory"
              value={category}
              onChange={(event) => setCategory(event.target.value as Category)}
            >
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="clothingType">服の種類（コーデ提案に使います）</label>
            {itemTags ? (
              <select id="clothingType" value={typeId} onChange={(event) => setTypeId(event.target.value)}>
                <option value="">選ばない</option>
                {itemTags.map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="small muted">服の種類を読み込めませんでした（バックエンドが起動しているか確認してください）</span>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="clothingColor">カラー</label>
            <input
              id="clothingColor"
              type="text"
              maxLength={30}
              placeholder="例：BLACK"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </div>
          <div className="form-field form-field-wide form-actions">
            <button type="button" className="chip active" onClick={addItem} disabled={!ready || imageLoading || saving}>
              ＋ 服を登録する
            </button>
            <span className="small muted" role="status">
              {message || error}
            </span>
          </div>
        </div>
      </section>

      <div className="section-title">
        <div>
          <h2>MY CLOSET</h2>
          <p>登録した服を一覧で管理できます。</p>
        </div>
        <span className="small muted">{items.length} ITEMS</span>
      </div>

      <div className="toolbar closet-filters">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            className={`chip${filter === value ? " active" : ""}`}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value}
          </button>
        ))}
      </div>

      {visible.length > 0 ? (
        <div className="closet-layout">
          {visible.map((item) => (
            <article key={item.id} className="item-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="closet-item-image" src={item.image} alt={item.name} />
              <div className="item-info">
                <div className="item-name">{item.name}</div>
                <div className="item-detail">
                  {[item.color, item.category, typeName(item)].filter(Boolean).join(" · ")}
                </div>
                {itemTags && (
                  <select
                    className="item-type-select"
                    disabled={saving}
                    aria-label={`「${item.name}」の服の種類`}
                    value={item.tagIds?.[0] ?? ""}
                    onChange={(event) => changeType(item, event.target.value)}
                  >
                    <option value="">種類：未設定</option>
                    {itemTags.map((tag) => (
                      <option key={tag.id} value={tag.id}>
                        種類：{tag.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="item-actions">
                  <button
                    type="button"
                    className="favorite-item"
                    disabled={saving}
                    aria-pressed={Boolean(item.favorite)}
                    aria-label={item.favorite ? "お気に入りを解除" : "お気に入りにする"}
                    onClick={() => toggleFavorite(item)}
                  >
                    {item.favorite ? "♥" : "♡"}
                  </button>
                  <button type="button" className="delete-item" disabled={saving} onClick={() => removeItem(item)}>
                    削除
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">
          {error ? "服を読み込めませんでした。" : !ready
            ? "読み込み中…"
            : items.length > 0
              ? "このカテゴリーにはまだ服がありません。"
              : "まだ服が登録されていません。上のフォームから最初の1着を登録しましょう。"}
        </p>
      )}
    </AppShell>
  );
}
