# MONO FIT.

タスク管理とファッションコーデの提案を行う Web アプリ。持っている服を登録し、天気や予定に合わせてコーデを提案する。

| ディレクトリ | 内容 |
| --- | --- |
| `frontend/` | 画面（Next.js）。ログイン・新規登録・ホーム・予定・タスク・コーデ・クローゼット・プロフィール |
| `backend/` | API サーバー（Express） |
| `supabase/migrations/` | DB（Supabase）のテーブル定義 |
| `docs/` | DB 設計・点数計算・デザインの試作 |

開発のルールは `AGENTS.md` を参照。

## 必要なもの

- Node.js 24 以上（`.nvmrc` 参照）
- Supabase のプロジェクト（チームで共有しているもの）

## 起動手順

### 1. 依存パッケージを入れる

リポジトリのルートで実行する。`backend` と `frontend` の両方に入る。

```sh
npm install
```

### 2. Supabase を準備する（プロジェクトを新しく作ったときだけ）

1. ダッシュボードの **SQL Editor** で、`supabase/migrations/` の SQL をファイル名の順に実行する。
2. 開発中は **Authentication → Sign In / Providers → Email** で「Confirm email」をオフにする（登録後すぐログインできる）。

詳しくは `docs/database-design.md` を参照。

### 3. 環境変数を設定する

`.env` 系のファイルはコミットしない。値はダッシュボードの **Project Settings → API Keys** で確認できる。

| ファイル | 作り方 | 主な値 |
| --- | --- | --- |
| `backend/.env` | `backend/.env.example` をコピー | `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` |
| `frontend/.env.local` | `frontend/.env.example` をコピー | `NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`（バックエンドと同じ値）、`BACKEND_URL` |

### 4. 起動する

ターミナルを2つ開き、それぞれで実行する。

```sh
npm run dev:backend   # http://localhost:4000
npm run dev:frontend  # http://localhost:3000
```

`http://localhost:3000` を開くとログイン画面に移動する。新規登録してログインすると、ホームが表示される。

## よく使うコマンド

| 目的 | コマンド |
| --- | --- |
| バックエンドの開発サーバー | `npm run dev:backend` |
| フロントエンドの開発サーバー | `npm run dev:frontend` |
| フロントエンドのビルド | `npm run build:frontend` |
| 整形チェック（lint） | `npm run lint` |
| テスト | `npm test` |

## API

| メソッド・パス | ログイン | 内容 |
| --- | --- | --- |
| `GET /api/health` | 不要 | 動作確認 |
| `GET /api/me` | 必須 | ログイン中のユーザー |
| `GET /api/tags?type=scene` | 任意 | タグの一覧。ログイン中は本人の独自タグも返す |
| `GET /api/schedules` | 必須 | 自分の予定の一覧（日時の順） |
| `POST /api/schedules` | 必須 | 予定を追加する。body: `{ title, date, time?, endDate?, endTime?, location?, memo?, sceneTagIds? }`（日付・時刻は日本時間。時刻なしは終日。`sceneTagIds` は場面タグの id、5つまで） |
| `PATCH /api/schedules/:id` | 必須 | 予定を変更する。body は追加と同じ（`sceneTagIds` を省くと場面はそのまま） |
| `DELETE /api/schedules/:id` | 必須 | 予定を削除する |
| `GET /api/tasks` | 必須 | 自分のタスクの一覧（未完了が先、期限の近い順） |
| `POST /api/tasks` | 必須 | タスクを追加する。body: `{ title, due?, priority?, scheduleId?, memo?, sceneTagIds? }`（priority は `high` / `normal` / `low`） |
| `PATCH /api/tasks/:id` | 必須 | タスクを変更する。送った項目だけ変わる。body: `{ title?, due?, priority?, done?, scheduleId?, memo?, sceneTagIds? }` |
| `DELETE /api/tasks/:id` | 必須 | タスクを削除する |
| `POST /api/suggestions` | 必須 | コーデ提案の点数。body: `{ date, items: [{ id, category, tagIds }], sceneTagIds?, weather?: { maxTemp, precipitation } }`。`sceneTagIds` を省くとその日の予定・タスクの場面を使う（計算は `docs/scoring.md`） |
| `GET /api/clothes` | 必須 | 登録した服を取得する |
| `POST /api/clothes` | 必須 | 服を登録する。body: `{ name, category, color?, image, tagIds? }`。`image` は JPEG の data URL |
| `PATCH /api/clothes/:id` | 必須 | お気に入り・服タグを変更する。body: `{ favorite?, tagIds? }` |
| `DELETE /api/clothes/:id` | 必須 | 服を削除する |

ログインが必要な API は `Authorization: Bearer <アクセストークン>` を付けて呼ぶ。フロントエンドからは `frontend/src/lib/api.ts` の `backendFetch` を使う。
