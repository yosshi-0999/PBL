# 服テーブルの設計案

この案は `supabase/migrations/20261223000100_create_clothes.sql`（RLS・権限つき）として反映した。テーブルの説明は `docs/database-design.md` を正とする。以下は検討の記録。

クローゼットの入力項目に合わせて、写真本体は Storage に置き、テーブルには保存先のパスを記録する想定です。

```sql
create table public.clothes (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 50),
  category    text not null check (category in ('トップス', 'ボトムス', 'アウター', '靴', '小物')),
  color       text check (char_length(color) <= 30),
  photo_path  text not null check (char_length(photo_path) > 0),
  favorite    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);

create index clothes_user_id_idx on public.clothes (user_id);

create trigger clothes_set_updated_at
  before update on public.clothes
  for each row execute function public.set_updated_at();
```

服タグの関連付けは `clothes_tags`、写真の保存先は Storage で扱う想定です。この設計案には両者の定義は含めていません。

## category と服タグの違い

`20261120000100_insert_system_tags.sql` の `item` タグは、スーツ、ジャケット、シャツ、スニーカーなどの服の種類です。既存のクローゼットでは、カテゴリーをトップス、ボトムス、アウター、靴、小物に分けています。

現行のコーデ提案はカテゴリーごとに服を選び、天気の点数でもアウターを判定します。服タグだけでは、現在の実装はカテゴリーを判断できません。そのため設計案には `category` を残しています。

カテゴリーを省く場合は、服タグからカテゴリーを決める方法が必要です。独自タグやタグ未設定の服の扱いもチームで決めてから変更します。
