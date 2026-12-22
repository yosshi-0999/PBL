"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { parseJson, storageKey, useSessionUser, useStoredString, writeStored } from "@/lib/local-store";

// コーデ提案の設定。DB の好みのテーブル（#5 の user_style_tags）ができるまでは、ブラウザにユーザーごとに保存する。
const SETTINGS = [
  {
    key: "direction",
    label: "ファッションの方向性",
    note: "提案に反映するスタイル",
    options: ["シンプル・大人っぽい", "カジュアル", "きれいめ", "ストリート"],
  },
  {
    key: "color",
    label: "よく着るカラー",
    note: "コーデの色合い",
    options: ["モノトーン", "ベージュ・アース", "ネイビー", "カラフル"],
  },
  {
    key: "priority",
    label: "重視したいポイント",
    note: "着心地やデザインの好み",
    options: ["動きやすさ", "着心地", "デザイン", "季節感"],
  },
] as const;

type Settings = Partial<Record<(typeof SETTINGS)[number]["key"], string>>;

const SWATCHES = ["#111", "#e8e7e3", "#77787b", "#b9afa2", "#2d3442"];

export function ProfileView() {
  const user = useSessionUser();
  const key = user ? storageKey("profile", user.id) : null;
  const raw = useStoredString(key);
  const settings = useMemo(() => parseJson<Settings>(raw, {}), [raw]);
  const [message, setMessage] = useState("");

  function change(name: keyof Settings, value: string) {
    if (!key) return;
    setMessage(writeStored(key, JSON.stringify({ ...settings, [name]: value })) ? "保存しました。" : "保存できませんでした。");
  }

  return (
    <AppShell eyebrow="PROFILE / YOUR STYLE" title="プロフィール" subtitle="あなたの好みを反映したスタイル設定。">
      <div className="profile-layout">
        <div className="stack">
          <section className="card profile-hero">
            <div className="profile-avatar">♙</div>
            <div>
              <div className="eyebrow">YOUR STYLE PROFILE</div>
              <div className="profile-name">MY STYLE</div>
              <div className="small muted">{user?.email || "自分らしいスタイルを見つけよう。"}</div>
              <div className="style-tags">
                <span className="pill">MINIMAL</span>
                <span className="pill">MONOCHROME</span>
                <span className="pill">CASUAL</span>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>
                <span>◈</span> ファッションの好み
              </h2>
            </div>
            <div className="preference">
              <div className="preference-head">
                <strong>好きなテイスト</strong>
                <span className="muted">STYLE</span>
              </div>
              <div className="style-tags">
                {["シンプル", "フォーマル", "モノトーン", "カジュアル"].map((tag) => (
                  <span key={tag} className="pill">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="preference">
              <div className="preference-head">
                <strong>好きなカラー</strong>
                <span className="muted">COLOR PALETTE</span>
              </div>
              <div className="swatches">
                {SWATCHES.map((color) => (
                  <span key={color} className="swatch" style={{ background: color }} />
                ))}
              </div>
            </div>
            <div className="preference">
              <div className="preference-head">
                <strong>よく着るシーン</strong>
                <span className="muted">OCCASION</span>
              </div>
              <div className="style-tags">
                {["大学・通学", "お出かけ", "カフェ"].map((tag) => (
                  <span key={tag} className="pill">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>
                <span>◎</span> コーデ提案の設定
              </h2>
              <span className="head-action" role="status">
                {message}
              </span>
            </div>
            {SETTINGS.map((setting) => (
              <div key={setting.key} className="setting-row">
                <label htmlFor={`setting-${setting.key}`}>
                  <strong>{setting.label}</strong>
                  <span>{setting.note}</span>
                </label>
                <select
                  id={`setting-${setting.key}`}
                  className="setting-select"
                  value={settings[setting.key] ?? setting.options[0]}
                  onChange={(event) => change(setting.key, event.target.value)}
                  disabled={!key}
                >
                  {setting.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <div className="setting-row">
              <div>
                <strong>表示テーマ</strong>
                <span>アプリ全体の見た目</span>
              </div>
              <span className="setting-value">ダーク</span>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>
                <span>✧</span> ABOUT MONO FIT.
              </h2>
            </div>
            <p className="muted about-text">
              今日の天気と予定に合わせて、自分らしい服を選ぶ。MONO FIT.
              は、毎日のスタイルを心地よく整えるためのファッション・ライフスタイルアプリです。
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
