import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 から middleware は proxy という名前になった
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // 画像や JS などの静的ファイルには認証チェックをかけない
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
