"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

// ブラウザの localStorage に、ログイン中のユーザーごとに分けてデータを保存する。
// キーにユーザー ID を入れるので、同じブラウザで別の人がログインしてもデータは混ざらない。
// 服など、まだ DB のテーブルがないデータの置き場所。DB ができたらここを差し替える。

type SessionUser = { id: string; email: string };

// ログイン中のユーザー。読み込み中は null。
// 未ログインのときは proxy がログイン画面へ送るので、ここでは考えなくてよい。
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser | null>(null);
  useEffect(() => {
    let active = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        const sessionUser = data.session?.user;
        if (active) setUser(sessionUser ? { id: sessionUser.id, email: sessionUser.email ?? "" } : null);
      });
    return () => {
      active = false;
    };
  }, []);
  return user;
}

export function useUserId() {
  return useSessionUser()?.id ?? null;
}

// 同じタブ内での書き込みを、読んでいる画面に知らせるための仕組み
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // 別のタブでの変更
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function storageKey(name: string, userId: string) {
  return `monoFit:${name}:${userId}`;
}

// 保存されている文字列を読む。キーが決まっていない（ユーザー読み込み中）ときは null。
export function useStoredString(key: string | null) {
  return useSyncExternalStore(
    subscribe,
    () => (key ? window.localStorage.getItem(key) : null),
    () => null,
  );
}

// 保存する。容量オーバーなどで保存できなければ false を返す。
export function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
}

export function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
