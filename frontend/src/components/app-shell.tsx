"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logout } from "@/lib/auth/actions";

// 全画面共通の枠：左のメニュー（スマホでは上）と、ページ上部の見出し

const NAV_ITEMS = [
  { href: "/", icon: "⌂", label: "ホーム" },
  { href: "/schedule", icon: "▦", label: "予定・タスク" },
  { href: "/outfits", icon: "♧", label: "コーデ" },
  { href: "/closet", icon: "♧", label: "クローゼット" },
] as const;

type Props = {
  eyebrow: string;
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
};

export function AppShell({ eyebrow, title, subtitle, children }: Props) {
  const pathname = usePathname();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">MONO FIT.</div>
        <nav className="nav" aria-label="メインメニュー">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="side-bottom">
          自分らしい毎日を、
          <br />
          もっとおしゃれに。
          <span>STYLE YOUR EVERYDAY.</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">MONO FIT. / {eyebrow}</div>
            <h1>{title}</h1>
            <p className="subtitle">{subtitle}</p>
          </div>
          <div className="topbar-actions">
            <Link
              href="/profile"
              className={`profile-button${pathname === "/profile" ? " active" : ""}`}
              aria-label="プロフィール"
            >
              ♙
            </Link>
            <form action={logout}>
              <button type="submit" className="logout-button">
                ログアウト
              </button>
            </form>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
