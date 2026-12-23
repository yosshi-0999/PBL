-- 服（clothes）のテーブルとアクセス制御。
-- 写真本体は Storage の clothes-photos に置き、ここには保存先のパスを記録する。
--
-- チームの Supabase にはダッシュボードで先に作ってあるため、テーブル・索引・トリガーは
-- 「なければ作る」、ポリシーは「消してから作り直す」にして、何度実行してもよいようにしてある。
-- clothes_tags（20261224000000）より前に実行する。

create table if not exists public.clothes (
  id          bigint generated always as identity primary key,
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  name        text        not null check (char_length(name) between 1 and 50),
  category    text        not null check (category in ('トップス', 'ボトムス', 'アウター', '靴', '小物')),
  color       text        check (char_length(color) <= 30),
  photo_path  text        not null check (char_length(photo_path) > 0),
  favorite    boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- clothes_tags から「id と持ち主の組み合わせ」で参照するための一意制約
  unique (id, user_id)
);

comment on table  public.clothes            is '服。写真は Storage の clothes-photos に置く';
comment on column public.clothes.category   is 'トップス / ボトムス / アウター / 靴 / 小物';
comment on column public.clothes.photo_path is 'clothes-photos の中のパス（<ユーザーID>/<ランダムなID>.jpg）';

-- API は user_id を送らずに登録するので、ダッシュボードで作ったテーブルにも初期値を付けておく
alter table public.clothes alter column user_id set default auth.uid();

create index if not exists clothes_user_id_idx on public.clothes (user_id);

drop trigger if exists clothes_set_updated_at on public.clothes;
create trigger clothes_set_updated_at
  before update on public.clothes
  for each row execute function public.set_updated_at();

-- RLS（本人の行だけ読み書きできる）
alter table public.clothes enable row level security;

drop policy if exists "自分の服を読める" on public.clothes;
create policy "自分の服を読める" on public.clothes for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "自分の服を追加できる" on public.clothes;
create policy "自分の服を追加できる" on public.clothes for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "自分の服を更新できる" on public.clothes;
create policy "自分の服を更新できる" on public.clothes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "自分の服を削除できる" on public.clothes;
create policy "自分の服を削除できる" on public.clothes for delete to authenticated
  using (user_id = (select auth.uid()));

-- 権限（未ログインには付けない）
grant select, insert, update, delete on table public.clothes to authenticated;
