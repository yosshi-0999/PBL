import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTagOptions } from "@/lib/api";
import { ClosetView } from "./closet-view";

export const metadata: Metadata = { title: "クローゼット | MONO FIT." };

export default function ClosetPage() {
  return (
    <Suspense fallback={<p className="p-8 text-[#a6a7ac]">読み込み中…</p>}>
      <ClosetLoader />
    </Suspense>
  );
}

// 服の種類（服タグ）はログイン中のユーザーの独自タグも含むので、リクエストのたびに読む
async function ClosetLoader() {
  await connection();
  return <ClosetView itemTags={await getTagOptions("item")} />;
}
