"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { pickOutfit, useCloset, type ClothingItem } from "@/lib/closet";

const SCENES = [
  { value: "daily", label: "普段のお出かけ" },
  { value: "school", label: "通学" },
  { value: "formal", label: "フォーマル" },
] as const;

export function OutfitsView() {
  const { items, ready } = useCloset();
  const [scene, setScene] = useState<string>(SCENES[0].value);
  const [result, setResult] = useState<ClothingItem[]>([]);
  const [message, setMessage] = useState("「コーデを提案する」を押してください。");

  function makeOutfit() {
    if (items.length === 0) {
      setResult([]);
      setMessage("クローゼットに服がありません。先に服を登録してください。");
      return;
    }
    const label = SCENES.find((option) => option.value === scene)?.label ?? "";
    setResult(pickOutfit(items));
    // 点数計算（docs/scoring.md）は服にタグを付けられるようになってからつなぐ
    setMessage(`${label}向けの組み合わせ例です。現在はカテゴリーごとにランダム選択する試作ロジックです。`);
  }

  return (
    <AppShell
      eyebrow="OUTFITS / THE DAILY EDIT"
      title="コーディネート"
      subtitle="気温と気分に合わせて、自分らしい一着を。"
    >
      <section className="card outfit-tool">
        <div className="card-head">
          <h2>
            <span>♧</span> 手持ちの服でコーデをつくる
          </h2>
        </div>
        <p className="muted">クローゼットに登録した服を組み合わせて、コーデを提案します。</p>
        <div className="toolbar outfit-controls">
          <label className="small muted" htmlFor="outfitScene">
            シーン
          </label>
          <select
            id="outfitScene"
            className="outfit-select"
            value={scene}
            onChange={(event) => setScene(event.target.value)}
          >
            {SCENES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button type="button" className="chip active" onClick={makeOutfit} disabled={!ready}>
            コーデを提案する
          </button>
        </div>
        <div className="small muted" aria-live="polite">
          {message}
        </div>
        {result.length > 0 && (
          <div className="outfit-result">
            {result.map((item) => (
              <article key={item.id} className="outfit-piece">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={item.name} />
                <div>
                  <strong>{item.name}</strong>
                  <span className="muted">{item.category}</span>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="actions">
          <Link className="outline-button" href="/closet">
            クローゼットに服を登録する →
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
