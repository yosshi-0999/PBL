"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useUserId } from "./local-store";
import { createClothing, deleteClothing, listClothes, updateClothing } from "./closet-actions";
import type { ItemSuggestion } from "./outfit-types";

// クローゼットの服。写真は Storage、服の情報は DB に保存する。

export const CATEGORIES = ["トップス", "ボトムス", "アウター", "靴", "小物"] as const;
export type Category = (typeof CATEGORIES)[number];

export type ClothingItem = {
  id: string;
  name: string;
  category: Category;
  color: string;
  image: string; // 表示用の写真 URL
  favorite?: boolean;
  tagIds?: number[]; // 服の種類（服タグの id）。コーデ提案の点数に使う。前に登録した服にはない
};

type ClosetState = { items: ClothingItem[]; ready: boolean; error: string };
const initial: ClosetState = { items: [], ready: false, error: "" };
const states = new Map<string, ClosetState>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(userId: string, state: ClosetState) {
  states.set(userId, state);
  listeners.forEach((listener) => listener());
}
async function loadCloset(userId: string) {
  if (loading.has(userId)) return;
  loading.add(userId);
  const result = await listClothes();
  loading.delete(userId);
  publish(userId, result.ok ? { items: result.data.clothes, ready: true, error: "" } : { items: [], ready: true, error: result.error });
}

export function useCloset() {
  const userId = useUserId();
  const state = useSyncExternalStore(subscribe, () => userId ? states.get(userId) ?? initial : initial, () => initial);
  useEffect(() => {
    if (userId) void loadCloset(userId);
  }, [userId]);

  async function add(input: Omit<ClothingItem, "id">) {
    if (!userId) return "ログインが必要です。";
    const result = await createClothing(input);
    if (!result.ok) return result.error;
    const current = states.get(userId) ?? initial;
    publish(userId, { ...current, items: [result.data.clothes, ...current.items], error: "" });
    return "";
  }
  async function update(id: string, input: { favorite?: boolean; tagIds?: number[] }) {
    if (!userId) return "ログインが必要です。";
    const result = await updateClothing(id, input);
    if (!result.ok) return result.error;
    const current = states.get(userId) ?? initial;
    publish(userId, { ...current, items: current.items.map((item) => item.id === id ? result.data.clothes : item) });
    return "";
  }
  async function remove(id: string) {
    if (!userId) return "ログインが必要です。";
    const result = await deleteClothing(id);
    if (!result.ok) return result.error;
    const current = states.get(userId) ?? initial;
    publish(userId, { ...current, items: current.items.filter((item) => item.id !== id) });
    return "";
  }
  return { ...state, add, update, remove };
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

export type OutfitPiece = { item: ClothingItem; suggestion: ItemSuggestion };

// カテゴリーごとに、点数がいちばん高い服を1着ずつ選んで組み合わせる。
// 同点が複数あればその中からランダムに選ぶ（押すたびに違う組み合わせが出る）。禁止の服は選ばない。
export function buildOutfit(items: ClothingItem[], suggestions: ItemSuggestion[]): OutfitPiece[] {
  const byId = new Map(suggestions.map((suggestion) => [suggestion.id, suggestion]));
  const selected: OutfitPiece[] = [];
  for (const category of CATEGORIES) {
    const choices = items
      .filter((item) => item.category === category)
      .map((item) => ({ item, suggestion: byId.get(item.id) }))
      .filter((piece): piece is OutfitPiece => piece.suggestion !== undefined && !piece.suggestion.forbidden);
    if (choices.length === 0) continue;
    const best = Math.max(...choices.map((piece) => piece.suggestion.score));
    const top = choices.filter((piece) => piece.suggestion.score === best);
    selected.push(top[Math.floor(Math.random() * top.length)]);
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
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("写真の変換に失敗しました。"));
          return;
        }
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
