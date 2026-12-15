import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";

// ログインしていなくても開けるページ
const PUBLIC_PATHS = ["/login", "/signup"];

// リクエストごとにログイン状態を確認し、期限が近いセッションを更新する。
// 未ログインでほかのページを開いたらログイン画面へ、ログイン済みでログイン画面を開いたらホームへ送る。
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // getClaims() はトークンの署名を検証するので、Cookie を書き換えたなりすましを防げる
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const isPublic = PUBLIC_PATHS.includes(request.nextUrl.pathname);

  if (!isLoggedIn && !isPublic) return redirectTo(request, "/login", response);
  if (isLoggedIn && isPublic) return redirectTo(request, "/", response);
  return response;
}

// リダイレクトでも、更新したセッションの Cookie を落とさないように引き継ぐ
function redirectTo(request: NextRequest, pathname: string, from: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}
