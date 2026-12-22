import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTagOptions } from "@/lib/api";
import { OutfitsView } from "./outfits-view";

export const metadata: Metadata = { title: "コーデ | MONO FIT." };

export default function OutfitsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-[#a6a7ac]">読み込み中…</p>}>
      <OutfitsLoader />
    </Suspense>
  );
}

// 場面の一覧（手で選び直すとき用）をバックエンドから読む
async function OutfitsLoader() {
  await connection();
  return <OutfitsView sceneTags={(await getTagOptions("scene")) ?? []} />;
}
