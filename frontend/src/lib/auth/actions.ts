"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PASSWORD_MIN_LENGTH } from "./constants";

export type AuthState = {
  error?: string;
  message?: string;
  email?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Supabase のエラーコードを画面に出す日本語に置き換える
function toMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "メールアドレスまたはパスワードが違います";
    case "user_already_exists":
    case "email_exists":
      return "このメールアドレスはすでに登録されています";
    case "email_not_confirmed":
      return "メールアドレスの確認が済んでいません。届いたメールのリンクを開いてください";
    case "weak_password":
      return "パスワードが弱すぎます。もっと長く、推測されにくいものにしてください";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "短時間に何度も試したため、一時的に制限されています。しばらく待ってからやり直してください";
    default:
      return "エラーが発生しました。時間をおいてもう一度お試しください";
  }
}

function readCredentials(formData: FormData) {
  return {
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  };
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = readCredentials(formData);
  if (!email || !password) {
    return { error: "メールアドレスとパスワードを入力してください", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: toMessage(error.code), email };
  }

  redirect("/");
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = readCredentials(formData);
  const passwordConfirm = String(formData.get("passwordConfirm") ?? "");

  if (!EMAIL_PATTERN.test(email)) {
    return { error: "メールアドレスの形式が正しくありません", email };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `パスワードは${PASSWORD_MIN_LENGTH}文字以上にしてください`, email };
  }
  if (password !== passwordConfirm) {
    return { error: "確認用のパスワードが一致しません", email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    return { error: toMessage(error.code), email };
  }

  // Supabase で「メール確認」がオンのときは、確認が済むまでセッションが発行されない
  if (!data.session) {
    return { message: "確認メールを送りました。メール内のリンクを開いてからログインしてください", email };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
