"use server";

import { backendFetch, toErrorMessage } from "./api";
import type { ClothingItem } from "./closet";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function request<T>(path: string, method = "GET", body?: unknown): Promise<Result<T>> {
  try {
    const data = await backendFetch<T>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}

export async function listClothes() {
  return request<{ clothes: ClothingItem[] }>("/api/clothes");
}

export async function createClothing(input: Omit<ClothingItem, "id">) {
  return request<{ clothes: ClothingItem }>("/api/clothes", "POST", input);
}

export async function updateClothing(id: string, input: { favorite?: boolean; tagIds?: number[] }) {
  return request<{ clothes: ClothingItem }>(`/api/clothes/${encodeURIComponent(id)}`, "PATCH", input);
}

export async function deleteClothing(id: string) {
  return request<void>(`/api/clothes/${encodeURIComponent(id)}`, "DELETE");
}
