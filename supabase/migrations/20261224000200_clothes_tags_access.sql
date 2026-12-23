-- 服 × 服タグ（clothes_tags）のアクセス制御。
-- テーブルは 20261224000000_create_clothes_tags.sql で作る。
-- schedule_tags・task_tags と同じく、本人の行だけ読み取り・追加・削除できる（付け外しは追加と削除で行う）。
-- ポリシーは「消してから作り直す」ので、何度実行してもよい。

alter table public.clothes_tags enable row level security;

drop policy if exists "自分の服のタグを読める" on public.clothes_tags;
create policy "自分の服のタグを読める" on public.clothes_tags for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "自分の服にタグを付けられる" on public.clothes_tags;
create policy "自分の服にタグを付けられる" on public.clothes_tags for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "自分の服のタグを外せる" on public.clothes_tags;
create policy "自分の服のタグを外せる" on public.clothes_tags for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, delete on table public.clothes_tags to authenticated;
