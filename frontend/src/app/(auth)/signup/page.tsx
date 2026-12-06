import type { Metadata } from "next";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "新規登録 | MONO FIT." };

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
