"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type AuthState } from "@/lib/auth/actions";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";

type Mode = "login" | "signup";

const TEXT = {
  login: {
    title: "ログイン",
    submit: "ログイン",
    pending: "ログイン中…",
    switchText: "アカウントをお持ちでない方は",
    switchLink: "新規登録",
    switchHref: "/signup",
  },
  signup: {
    title: "新規登録",
    submit: "登録する",
    pending: "登録中…",
    switchText: "すでにアカウントをお持ちの方は",
    switchLink: "ログイン",
    switchHref: "/login",
  },
} as const;

const inputClass =
  "w-full rounded-[10px] border border-[#303135] bg-[#202124] px-4 py-3 text-[#f3f3f4] outline-none transition placeholder:text-[#6f7076] focus:border-[#a6a7ac]";
const labelClass = "mb-2 block text-xs tracking-wider text-[#a6a7ac]";

export function AuthForm({ mode }: { mode: Mode }) {
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(action, {});
  const t = TEXT[mode];

  return (
    <main className="flex flex-1 items-center justify-center bg-[#101112] px-4 py-12 text-[#f3f3f4]">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-3xl font-bold tracking-wider">MONO FIT.</div>
          <div className="mt-2 text-xs tracking-[0.2em] text-[#a6a7ac]">FASHION × SCHEDULE × WEATHER</div>
        </div>

        <section className="rounded-[14px] border border-[#303135] bg-[#18191b] p-7">
          <h1 className="mb-6 text-lg font-semibold">{t.title}</h1>

          <form action={formAction} className="grid gap-5">
            <div>
              <label htmlFor="email" className={labelClass}>
                メールアドレス
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue={state.email}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="password" className={labelClass}>
                パスワード{mode === "signup" && `（${PASSWORD_MIN_LENGTH}文字以上）`}
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={mode === "signup" ? PASSWORD_MIN_LENGTH : undefined}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className={inputClass}
              />
            </div>

            {mode === "signup" && (
              <div>
                <label htmlFor="passwordConfirm" className={labelClass}>
                  パスワード（確認）
                </label>
                <input
                  id="passwordConfirm"
                  name="passwordConfirm"
                  type="password"
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  autoComplete="new-password"
                  className={inputClass}
                />
              </div>
            )}

            {state.error && (
              <p role="alert" className="rounded-[10px] border border-[#5a2a2a] bg-[#2a1717] px-4 py-3 text-sm text-[#f2b8b5]">
                {state.error}
              </p>
            )}
            {state.message && (
              <p role="status" className="rounded-[10px] border border-[#303135] bg-[#202124] px-4 py-3 text-sm text-[#d1d2d5]">
                {state.message}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="mt-1 rounded-[10px] bg-[#e9e9eb] py-3 font-semibold text-[#101112] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? t.pending : t.submit}
            </button>
          </form>
        </section>

        <p className="mt-6 text-center text-sm text-[#a6a7ac]">
          {t.switchText}
          <Link href={t.switchHref} className="ml-1 text-[#f3f3f4] underline underline-offset-4">
            {t.switchLink}
          </Link>
        </p>
      </div>
    </main>
  );
}
