# データベース設計

DB は Supabase（PostgreSQL）を使う。テーブルの定義は `supabase/migrations/` の SQL が正で、このファイルはその説明。

## 反映方法

Supabase ダッシュボードの **SQL Editor** で、`supabase/migrations/` の SQL をファイル名の順に実行する。

1. `20261120000000_create_tags.sql` … tags テーブルと RLS の作成
2. `20261120000100_insert_system_tags.sql` … システムタグの初期データ
3. `20261120000200_create_tag_compat.sql` … 相性表 tag_compat の作成と初期データ
4. `20261221000000_add_scene_system_tags.sql` … 場面タグの追加、場面の独自タグを作れなくする RLS、追加した場面タグの相性表
5. `20261222000000_create_schedules_and_tasks.sql` … 予定 schedules・タスク tasks と、それぞれの場面タグ schedule_tags・task_tags の作成
6. `20261222000100_add_task_priority.sql` … タスクに優先度 priority を追加
7. `20261223000000_grant_tags_and_tag_compat.sql` … tags・tag_compat の権限（GRANT）
8. `20261223000100_create_clothes.sql` … 服 clothes の作成と RLS・権限
9. `20261224000000_create_clothes_tags.sql` … 服 × 服タグ clothes_tags の作成
10. `20261224000100_create_clothes_photos_bucket.sql` … 服の写真のバケット clothes-photos とアクセス制御
11. `20261224000200_clothes_tags_access.sql` … clothes_tags の RLS・権限

> チームの Supabase では `clothes`・`clothes_tags`・`clothes-photos` をダッシュボードで先に作ってあるため、9 は実行しない（テーブルがすでにあるのでエラーになる）。8・10・11 は何度実行してもよい書き方にしてある。

実行したら `backend/.env` に `SUPABASE_URL` と `SUPABASE_PUBLISHABLE_KEY` を設定する（`backend/.env.example` 参照）。

## ユーザーとログイン

ユーザーは Supabase Auth（Supabase の認証機能）で管理し、自前の users テーブルは作らない。

- メールアドレスとパスワードで登録・ログインする。パスワードは Supabase がハッシュ化して `auth.users` に保存する。
- ユーザーごとのデータを持つテーブルは、`user_id uuid` を `auth.users.id` に紐付け、RLS で `auth.uid() = user_id` の行だけを本人に見せる（`tags` の独自タグと同じ形）。
- 開発中はダッシュボードの **Authentication → Sign In / Providers → Email** で「Confirm email」をオフにしておく（登録後すぐログインできる）。本番前にオンにするかは未決。
- フロントエンドは `frontend/.env.local` に `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` を設定する（`frontend/.env.example` 参照。値は `backend/.env` と同じ）。
- バックエンドでログイン必須の API を作るときは `requireAuth`（`backend/src/middleware/auth.js`）を付ける。`Authorization: Bearer <アクセストークン>` を確かめ、`req.user` と、本人として DB を読み書きする `req.supabase` を用意する。
- ログインしていなくても使えるが、ログイン中なら本人のデータも返したい API には `optionalAuth` を付ける（例：`GET /api/tags` はログイン中ならシステムタグと本人の独自タグを返す）。トークンが無効なら 401 を返す。
- フロントエンド（Next.js）からバックエンドを呼ぶときは `backendFetch`（`frontend/src/lib/api.ts`）を使う。ログイン中ならアクセストークンを自動で付ける。

## タグと相性表のしくみ

1. **準備（最初に1回）**：タグの一覧を `tags` に登録し、「場面タグ × 服タグ」の相性点 α を `tag_compat` に入れる。
2. **日々の操作**：服にタグを付ける（`clothes_tags`）、予定・タスクに場面タグを付ける（`schedule_tags`・`task_tags`）、好みのテイストを選ぶ（`user_style_tags`）。
3. **提案するとき**：予定・タスクの場面タグと各服のタグを相性表で突き合わせ、α を足す。禁止の組み合わせに当たる服は除外する。残った服でコーデを組み、色・天気・好みの点も足して高い順に並べる。
4. **運用**：「良かった/微妙」を `feedback` に記録し、あとから α の調整に使う。

新しい場面や服の種類が増えたら、`tags` と `tag_compat` に行を足すだけで対応する。

> `schedule_tags`・`task_tags`・`clothes_tags` の定義はマイグレーションにある。`user_style_tags`・`feedback` は別途作成する。

## テーブル

### tags（タグ）

システムタグとユーザー独自タグを同じテーブルで管理する。

| カラム | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | bigint | ○ | 主キー（自動採番） |
| type | text | ○ | タグの種類。`scene`（場面）/ `item`（服）/ `style`（テイスト） |
| name | text | ○ | 表示名（1〜30文字） |
| user_id | uuid |  | `NULL` ならシステムタグ。値があればそのユーザーの独自タグ（`auth.users.id`） |
| sort_order | integer | ○ | 表示順（小さい順）。初期値 0 |
| created_at | timestamptz | ○ | 作成日時 |

- 同じ種類の中で名前は重複できない（システムタグ同士、同じユーザーのタグ同士）。
- ユーザーを削除すると、そのユーザーの独自タグも削除される。

#### アクセス制御（RLS）

| 操作 | できる人 |
| --- | --- |
| 読み取り | システムタグは誰でも。独自タグは本人だけ |
| 追加・更新 | 服・テイストの独自タグを本人だけ。場面の独自タグは作れない（場面は用意したシステムタグから選ぶ） |
| 削除 | 独自タグを本人だけ |

- システムタグはアプリから変更できず、SQL で管理する。
- 場面タグは予定・タスクに付けるタグで、ユーザーは用意されたものから選ぶだけにしている。
- 権限（`GRANT`）：読み取りは未ログイン（`anon`）とログイン中（`authenticated`）の両方、追加・更新・削除はログイン中だけに付ける。`GET /api/tags` はログインなしでも使うため。どの行を扱えるかは上の RLS で絞る。

#### システムタグの初期データ

| 種類 | タグ |
| --- | --- |
| 場面 | 通学、バイト、面接、休日お出かけ、運動、授業、発表、試験、説明会、デート、飲み会、旅行、屋外、冠婚葬祭、在宅 |
| 服 | スーツ、ジャケット、シャツ、Tシャツ、パーカー、スラックス、デニム、ジャージ、スニーカー、革靴 |
| テイスト | シンプル、きれいめ、カジュアル、モノトーン、ストリート |

### tag_compat（相性表）

「場面タグ × 服タグ」ごとの相性点。表にない組み合わせは 0 点として扱う。

| カラム | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| scene_tag_id | bigint | ○ | 場面タグ（`tags.id`） |
| scene_tag_type | text | ○ | 常に `scene`。場面タグ以外を入れられないようにするための列 |
| item_tag_id | bigint | ○ | 服タグ（`tags.id`） |
| item_tag_type | text | ○ | 常に `item`。服タグ以外を入れられないようにするための列 |
| score | integer | ○ | 相性点 α（-5〜+5） |
| is_forbidden | boolean | ○ | `true` ならこの場面ではその服を候補から除外する |
| updated_at | timestamptz | ○ | 更新日時 |

- 主キーは `(scene_tag_id, item_tag_id)`。同じ組み合わせは1行だけ。
- タグを削除すると、そのタグを使った行も削除される。
- RLS：誰でも読める。変更はアプリからはできず、SQL で管理する。
- 権限（`GRANT`）：読み取りだけを `anon` と `authenticated` に付ける。

#### 初期データ（仮。チームで調整する）

| 場面 | プラス | マイナス | 禁止 |
| --- | --- | --- | --- |
| 通学 | Tシャツ・パーカー・デニム・スニーカー +2、シャツ +1 | スーツ -3 | |
| バイト | スニーカー +2、シャツ・スラックス +1 | | |
| 面接 | スーツ +5、ジャケット・シャツ・スラックス・革靴 +3 | Tシャツ・スニーカー -3 | デニム・パーカー・ジャージ（-5） |
| 休日お出かけ | デニム・スニーカー +3、Tシャツ・パーカー +2、ジャケット +1 | スーツ -3 | |
| 運動 | ジャージ・スニーカー +5、Tシャツ +3 | シャツ -2、ジャケット・スラックス・デニム -3 | スーツ・革靴（-5） |
| 授業 | Tシャツ・パーカー・デニム・スニーカー +2、シャツ +1 | スーツ -3 | |
| 発表 | ジャケット・シャツ +3、スラックス +2、スーツ・革靴 +1 | パーカー -2、ジャージ -3 | |
| 試験 | パーカー +3、Tシャツ・スニーカー +2、デニム +1 | スーツ -3 | |
| 説明会 | スーツ +5、ジャケット・シャツ・スラックス・革靴 +3 | Tシャツ・スニーカー -3 | デニム・パーカー・ジャージ（-5） |
| デート | ジャケット・シャツ +3、デニム・革靴 +2、スニーカー +1 | パーカー -1 | ジャージ（-5） |
| 飲み会 | シャツ・デニム +2、Tシャツ・ジャケット +1 | スーツ -2、ジャージ -3 | |
| 旅行 | スニーカー +5、Tシャツ・パーカー・デニム +2 | 革靴・スーツ -3 | |
| 屋外 | スニーカー +3、パーカー +2、Tシャツ・ジャージ +1 | 革靴 -2 | |
| 冠婚葬祭 | スーツ・革靴 +5、シャツ +3、ジャケット・スラックス +2 | | Tシャツ・パーカー・デニム・ジャージ・スニーカー（-5） |
| 在宅 | Tシャツ・パーカー・ジャージ +3 | スーツ・革靴 -3 | |

### schedules（予定）

日時が決まっている予定（例：09:00 大学の授業）。

| カラム | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | bigint | ○ | 主キー（自動採番） |
| user_id | uuid | ○ | 持ち主（`auth.users.id`）。省略するとログイン中のユーザーが入る |
| title | text | ○ | タイトル（1〜100文字） |
| starts_at | timestamptz | ○ | 開始日時。終日の予定はその日の 0:00（日本時間） |
| ends_at | timestamptz |  | 終了日時。`NULL` なら終了時刻なし。開始より前にはできない |
| is_all_day | boolean | ○ | `true` なら終日の予定。初期値 `false` |
| location | text |  | 場所（100文字まで） |
| memo | text |  | メモ（1000文字まで） |
| created_at | timestamptz | ○ | 作成日時 |
| updated_at | timestamptz | ○ | 更新日時。更新のたびにトリガーで自動更新 |

- ユーザーを削除すると、そのユーザーの予定も削除される。

### tasks（タスク）

やること（例：バイトの持ち物を確認）。予定にぶら下げることもできる。

| カラム | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | bigint | ○ | 主キー（自動採番） |
| user_id | uuid | ○ | 持ち主（`auth.users.id`）。省略するとログイン中のユーザーが入る |
| schedule_id | bigint |  | 関係する予定（`schedules.id`）。`NULL` なら予定に属さないタスク |
| title | text | ○ | タイトル（1〜100文字） |
| due_at | timestamptz |  | 期限。`NULL` なら期限なし |
| completed_at | timestamptz |  | 完了した日時。`NULL` なら未完了 |
| priority | text | ○ | 優先度。`high`（高）/ `normal`（通常）/ `low`（低）。初期値 `normal` |
| memo | text |  | メモ（1000文字まで） |
| created_at | timestamptz | ○ | 作成日時 |
| updated_at | timestamptz | ○ | 更新日時。更新のたびにトリガーで自動更新 |

- `schedule_id` は持ち主と組み合わせて参照するので、自分の予定にしかぶら下げられない。
- 予定を削除しても、タスクは残り `schedule_id` だけが `NULL` になる。
- ユーザーを削除すると、そのユーザーのタスクも削除される。

### schedule_tags（予定 × 場面タグ）・task_tags（タスク × 場面タグ）

予定・タスクに付けた場面タグ。2つのテーブルは同じ形（`schedule_tags` は `schedule_id`、`task_tags` は `task_id`）。

| カラム | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| schedule_id / task_id | bigint | ○ | 予定（`schedules.id`）／タスク（`tasks.id`） |
| user_id | uuid | ○ | 持ち主。省略するとログイン中のユーザーが入る |
| tag_id | bigint | ○ | 場面タグ（`tags.id`） |
| tag_type | text | ○ | 常に `scene`。場面タグ以外を付けられないようにするための列 |
| created_at | timestamptz | ○ | 付けた日時 |

- 主キーは `(schedule_id, tag_id)`／`(task_id, tag_id)`。同じタグは1回だけ付けられる。
- 予定・タスクを持ち主と組み合わせて参照するので、他人の予定・タスクには付けられない。
- 予定・タスク・タグを削除すると、その行も削除される。
- タグの付け外しは追加と削除で行う（更新はしない）。

### clothes（服）

登録した服。写真本体は Storage の `clothes-photos` に置き、ここには保存先のパスを記録する。

| カラム | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | bigint | ○ | 主キー（自動採番） |
| user_id | uuid | ○ | 持ち主（`auth.users.id`）。省略するとログイン中のユーザーが入る |
| name | text | ○ | 名前（1〜50文字） |
| category | text | ○ | `トップス` / `ボトムス` / `アウター` / `靴` / `小物` のどれか |
| color | text |  | カラー（30文字まで） |
| photo_path | text | ○ | `clothes-photos` の中のパス（`<ユーザーID>/<ランダムなID>.jpg`） |
| favorite | boolean | ○ | お気に入り。初期値 `false` |
| created_at | timestamptz | ○ | 作成日時 |
| updated_at | timestamptz | ○ | 更新日時。更新のたびにトリガーで自動更新 |

- `category`（トップスなど）は、コーデ提案でカテゴリーごとに服を選ぶのと、天気の点数でアウターを判定するのに使う。服の種類（スーツ・ジャケットなど）は `clothes_tags` の服タグで表す。
- ユーザーを削除すると、そのユーザーの服も削除される。

### clothes_tags（服 × 服タグ）

`clothes` と `tags` の対応を保存する。`clothes` 作成後に `20261224000000_create_clothes_tags.sql` を適用する。

| カラム | 型 | 説明 |
| --- | --- | --- |
| clothes_id | bigint | 服の ID |
| user_id | uuid | 服の持ち主。省略すると `auth.uid()` を使用 |
| tag_id | bigint | `tags.id` |
| tag_type | text | 常に `item` |
| created_at | timestamptz | タグを付けた日時 |

- 主キーは `(clothes_id, tag_id)`。服とタグを削除すると対応する行も削除される。
- タグの付け外しは追加と削除で行う（更新はしない）。
- 服は持ち主と組み合わせて参照し、タグは `item` の種類と組み合わせて参照する。

### Storage：clothes-photos（服の写真）

服の写真を置くバケット。`20261224000100_create_clothes_photos_bucket.sql` で作る。

| 設定 | 値 |
| --- | --- |
| 公開 | しない（非公開）。画面には `createSignedUrls` で作った期限付きの URL を渡す |
| 形式 | JPEG だけ（`image/jpeg`） |
| サイズの上限 | 1MB（API は長辺 800px の JPEG を受け付けるので足りる） |
| 保存先のパス | `<ユーザーID>/<ランダムなID>.jpg` |

- `storage.objects` のポリシーで、1階層目のフォルダ名がログイン中のユーザーID と同じファイルだけ、本人が追加・読み取り・削除できる。写真は上書きしないので更新のポリシーはない。
- 未ログインでは読み書きできない。
- パスをユーザーID のフォルダから始めないと、ポリシーで拒否される（`new row violates row-level security policy`）。

### 予定・タスク・服のアクセス制御（RLS と権限）

| テーブル | ログイン中のユーザー | 未ログイン |
| --- | --- | --- |
| schedules・tasks | 自分の行だけ読み取り・追加・更新・削除 | 使えない |
| schedule_tags・task_tags | 自分の行だけ読み取り・追加・削除 | 使えない |
| clothes | 自分の行だけ読み取り・追加・更新・削除 | 使えない |
| clothes_tags | 自分の行だけ読み取り・追加・削除 | 使えない |

- 権限（`GRANT`）はマイグレーションに書いてある。Supabase の「新しいテーブルへの API アクセスを自動で付与」がオフのプロジェクトでも動く。
- 今後テーブルを作るときも、マイグレーションに `GRANT` を書く（自動の付与に頼らない）。
- `updated_at` の自動更新には `public.set_updated_at()` を使う。今後のテーブルでも使い回せる。
