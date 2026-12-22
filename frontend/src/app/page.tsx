import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getPlanner, toErrorMessage } from "@/lib/api";
import type { PlannerData } from "@/lib/planner-types";
import { createClient } from "@/lib/supabase/server";
import HomeDashboard from "./home-dashboard";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-8 text-[#a6a7ac]">読み込み中…</p>}>
      <AuthenticatedHome />
    </Suspense>
  );
}

async function AuthenticatedHome() {
  // ログイン情報の確認には現在時刻（トークンの期限）を使うので、リクエストのたびに実行する
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // 今日の予定・タスク。バックエンドにつながらなくても、ホームの他の部分は表示する
  let planner: PlannerData = { schedules: [], tasks: [] };
  let plannerError = "";
  try {
    planner = await getPlanner();
  } catch (error) {
    plannerError = toErrorMessage(error);
  }

  return <HomeDashboard initialPlanner={planner} plannerError={plannerError} />;
}
