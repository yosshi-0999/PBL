"use client";

import { useMemo } from "react";
import { parseJson, storageKey, useStoredString, useUserId, writeStored } from "./local-store";

// クローゼットの服。服のテーブル（#5）ができるまでは、ブラウザにユーザーごとに保存する。

export const CATEGORIES = ["トップス", "ボトムス", "アウター", "靴", "小物"] as const;
export type Category = (typeof CATEGORIES)[number];

export type ClothingItem = {
  id: string;
  name: string;
  category: Category;
  color: string;
  image: string; // 縮小した写真（data URL）
  favorite?: boolean;
};

export function useCloset() {
  const userId = useUserId();
  const key = userId ? storageKey("clothes", userId) : null;
  const raw = useStoredString(key);

  const items = useMemo(() => {
    const value = parseJson<unknown>(raw, []);
    return Array.isArray(value) ? (value as ClothingItem[]) : [];
  }, [raw]);

  // 保存できたら true。容量オーバーなどで保存できなければ false。
  const save = (next: ClothingItem[]) => (key ? writeStored(key, JSON.stringify(next)) : false);

  return { items, ready: key !== null, save };
}

// ホームの MY CLOSET に出す数字
export function closetStats(items: ClothingItem[]) {
  const colorCounts = new Map<string, number>();
  for (const item of items) {
    const color = item.color.trim();
    if (color) colorCounts.set(color, (colorCounts.get(color) ?? 0) + 1);
  }
  const top = [...colorCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    count: items.length,
    favorites: items.filter((item) => item.favorite).length,
    topColor: top ? top[0] : "—",
  };
}

// カテゴリーごとに1着ずつ選んで組み合わせる（HTML の試作と同じ、ランダムに選ぶ方式）
export function pickOutfit(items: ClothingItem[]) {
  const selected: ClothingItem[] = [];
  for (const category of CATEGORIES) {
    const choices = items.filter((item) => item.category === category);
    if (choices.length) selected.push(choices[Math.floor(Math.random() * choices.length)]);
  }
  return selected;
}

export function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

// 写真を、保存容量を抑えるため長辺 800px の JPEG に縮小して data URL にする
export function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("写真の読み込みに失敗しました。"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("この画像を読み込めませんでした。"));
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
