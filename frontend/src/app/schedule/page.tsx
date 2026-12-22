import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPlanner, toErrorMessage } from "@/lib/api";
import type { PlannerData } from "@/lib/planner-types";
import { ScheduleView } from "./schedule-view";

export const metadata: Metadata = { title: "予定・タスク | MONO FIT." };

export default function SchedulePage() {
  return (
    <Suspense fallback={<p className="p-8 text-[#a6a7ac]">読み込み中…</p>}>
      <PlannerLoader />
    </Suspense>
  );
}

// 予定・タスクはログイン中のユーザーのものをバックエンドから読むので、リクエストのたびに実行する
async function PlannerLoader() {
  await connection();
  let data: PlannerData = { schedules: [], tasks: [] };
  let loadError = "";
  try {
    data = await getPlanner();
  } catch (error) {
    loadError = toErrorMessage(error);
  }
  return <ScheduleView initialData={data} loadError={loadError} />;
}
