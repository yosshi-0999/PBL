import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ApiError, getMe, getTags } from "@/lib/api";
import { logout } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";

// ホーム画面（仮）。ログインしたユーザーごとに表示が変わることを確認するためのページ。
// デザインの各画面はこのあと別の issue で作り込む。
export default function Home() {
  return (
    <main className="flex flex-1 flex-col bg-[#101112] px-6 py-10 text-[#f3f3f4]">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-10 flex items-center justify-between">
          <div className="text-2xl font-bold tracking-wider">MONO FIT.</div>
          <form action={logout}>
            <button
              type="submit"
              className="rounded-[10px] border border-[#303135] px-4 py-2 text-sm text-[#d1d2d5] transition hover:bg-[#202124]"
            >
              ログアウト
            </button>
          </form>
        </header>

        {/* ログイン情報は Cookie から読むので、Cache Components では Suspense の中に置く */}
        <Suspense fallback={<p className="text-[#a6a7ac]">読み込み中…</p>}>
          <Greeting />
        </Suspense>

        {/* バックエンドにログイン中のユーザーとして接続できているかを確かめる */}
        <Suspense fallback={<p className="mt-6 text-[#a6a7ac]">バックエンドに接続中…</p>}>
          <BackendStatus />
        </Suspense>
      </div>
    </main>
  );
}

async function Greeting() {
  // ログイン情報の確認には現在時刻（トークンの期限）を使うので、リクエストのたびに実行する
  await connection();
  const supabase = await createClient();
  // getUser() は Supabase に問い合わせてユーザーを確認するので、Cookie の改ざんに強い
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <section className="rounded-[14px] border border-[#303135] bg-[#18191b] p-7">
      <div className="text-xs tracking-[0.2em] text-[#a6a7ac]">YOUR DAILY STYLE</div>
      <h1 className="mt-2 text-2xl font-semibold">ようこそ</h1>
      <p className="mt-3 text-[#d1d2d5]">{user.email} でログインしています。</p>
    </section>
  );
}

// バックエンドから、ログイン中のユーザーと使えるタグを読む。失敗したら画面に出すメッセージを返す。
async function loadBackendStatus() {
  await connection(); // Greeting と同じく、リクエストのたびに実行する
  try {
    const [{ user }, { tags }] = await Promise.all([getMe(), getTags()]);
    return { ok: true as const, email: user.email, tagCount: tags.length, customCount: tags.filter((t) => t.is_custom).length };
  } catch (error) {
    const message =
      error instanceof ApiError
        ? error.message
        : "バックエンドにつながりません。npm run dev:backend で起動しているか確認してください";
    return { ok: false as const, message };
  }
}

async function BackendStatus() {
  const status = await loadBackendStatus();

  return (
    <section className="mt-6 rounded-[14px] border border-[#303135] bg-[#18191b] p-7">
      <div className="text-xs tracking-[0.2em] text-[#a6a7ac]">BACKEND</div>
      {status.ok ? (
        <>
          <p className="mt-3 text-[#d1d2d5]">{status.email} としてバックエンドに接続しています。</p>
          <p className="mt-1 text-sm text-[#a6a7ac]">
            使えるタグ：{status.tagCount} 件（うち自分のタグ {status.customCount} 件）
          </p>
        </>
      ) : (
        <p className="mt-3 text-[#f0a0a0]">{status.message}</p>
      )}
    </section>
  );
}
