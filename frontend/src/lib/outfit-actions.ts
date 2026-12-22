"use server";

import { backendFetch, toErrorMessage } from "./api";
import type { SuggestionRequest, SuggestionResponse } from "./outfit-types";

// コーデの点数をバックエンドに計算してもらう Server Action（服はブラウザにあるので画面から送る）
export async function suggestOutfit(
  input: SuggestionRequest,
): Promise<{ ok: true; data: SuggestionResponse } | { ok: false; error: string }> {
  try {
    const data = await backendFetch<SuggestionResponse>("/api/suggestions", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}
