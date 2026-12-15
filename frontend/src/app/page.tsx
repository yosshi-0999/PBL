import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { logout } from "@/lib/auth/actions";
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const accountControl: ReactNode = (
    <form action={logout}>
      <button
        type="submit"
        className="rounded-full border border-[#35363a] bg-[#242528] px-4 py-2 text-sm text-[#d1d2d5] transition hover:bg-[#292a2d]"
      >
        ログアウト
      </button>
    </form>
  );

  return <HomeDashboard accountControl={accountControl} />;
}
