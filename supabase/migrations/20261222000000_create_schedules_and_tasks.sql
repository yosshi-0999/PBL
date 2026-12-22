-- 予定（schedules）とタスク（tasks）、それぞれに場面タグを付けるテーブルを作る。
--
-- - schedules     … 予定。日時が決まっているもの（例：09:00 大学の授業）
-- - tasks         … タスク。やること。期限は任意で、予定にぶら下げることもできる（例：バイトの持ち物を確認）
-- - schedule_tags … 予定 × 場面タグ
-- - task_tags     … タスク × 場面タグ
--
-- どのテーブルも本人の行だけを読み書きできる（RLS）。

-- updated_at を更新のたびに今の時刻にするトリガー関数（他のテーブルでも使い回す）
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------
-- schedules（予定）
-- ---------------------------------------------------------------
create table public.schedules (
  id          bigint generated always as identity primary key,
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  title       text        not null check (char_length(title) between 1 and 100),
  starts_at   timestamptz not null,
  ends_at     timestamptz,
  is_all_day  boolean     not null default false,
  location    text        check (char_length(location) <= 100),
  memo        text        check (char_length(memo) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  -- tasks・schedule_tags から「id と持ち主の組み合わせ」で参照するための一意制約
  unique (id, user_id)
);

comment on table  public.schedules            is '予定。日時が決まっているもの';
comment on column public.schedules.starts_at  is '開始日時。終日の予定はその日の 0:00（日本時間）';
comment on column public.schedules.ends_at    is '終了日時。NULL なら終了時刻なし';
comment on column public.schedules.is_all_day is 'true なら終日の予定（時刻は表示しない）';

create index schedules_user_id_starts_at_idx on public.schedules (user_id, starts_at);

create trigger schedules_set_updated_at
  before update on public.schedules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- tasks（タスク）
-- ---------------------------------------------------------------
create table public.tasks (
  id            bigint generated always as identity primary key,
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  schedule_id   bigint,
  title         text        not null check (char_length(title) between 1 and 100),
  due_at        timestamptz,
  completed_at  timestamptz,
  memo          text        check (char_length(memo) <= 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  -- 予定にぶら下げるときは、自分の予定だけを指せるように持ち主も一緒に参照する。
  -- 予定を削除したら、タスクは残して schedule_id だけを NULL にする。
  foreign key (schedule_id, user_id) references public.schedules (id, user_id)
    on delete set null (schedule_id)
);

comment on table  public.tasks              is 'タスク（やること）';
comment on column public.tasks.schedule_id  is '関係する予定。NULL なら予定に属さないタスク';
comment on column public.tasks.due_at       is '期限。NULL なら期限なし';
comment on column public.tasks.completed_at is '完了した日時。NULL なら未完了';

create index tasks_user_id_due_at_idx on public.tasks (user_id, due_at);
create index tasks_schedule_id_idx    on public.tasks (schedule_id);

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- schedule_tags（予定 × 場面タグ）／ task_tags（タスク × 場面タグ）
-- ---------------------------------------------------------------
-- 種類も一緒に参照して、場面タグ以外を付けられないようにする（tag_compat と同じ形）。
-- 持ち主（user_id）も一緒に参照して、他人の予定・タスクには付けられないようにする。
create table public.schedule_tags (
  schedule_id  bigint not null,
  user_id      uuid   not null default auth.uid(),
  tag_id       bigint not null,
  tag_type     text   not null default 'scene' check (tag_type = 'scene'),
  created_at   timestamptz not null default now(),
  primary key (schedule_id, tag_id),
  foreign key (schedule_id, user_id) references public.schedules (id, user_id) on delete cascade,
  foreign key (tag_id, tag_type)     references public.tags (id, type)          on delete cascade
);

comment on table public.schedule_tags is '予定に付けた場面タグ';

create index schedule_tags_tag_id_idx  on public.schedule_tags (tag_id);
create index schedule_tags_user_id_idx on public.schedule_tags (user_id);

create table public.task_tags (
  task_id     bigint not null,
  user_id     uuid   not null default auth.uid(),
  tag_id      bigint not null,
  tag_type    text   not null default 'scene' check (tag_type = 'scene'),
  created_at  timestamptz not null default now(),
  primary key (task_id, tag_id),
  foreign key (task_id, user_id)  references public.tasks (id, user_id) on delete cascade,
  foreign key (tag_id, tag_type)  references public.tags (id, type)     on delete cascade
);

comment on table public.task_tags is 'タスクに付けた場面タグ';

create index task_tags_tag_id_idx  on public.task_tags (tag_id);
create index task_tags_user_id_idx on public.task_tags (user_id);

-- ---------------------------------------------------------------
-- RLS（本人の行だけ読み書きできる）
-- ---------------------------------------------------------------
alter table public.schedules     enable row level security;
alter table public.tasks         enable row level security;
alter table public.schedule_tags enable row level security;
alter table public.task_tags     enable row level security;

create policy "自分の予定を読める"     on public.schedules for select to authenticated
  using (user_id = (select auth.uid()));
create policy "自分の予定を追加できる" on public.schedules for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "自分の予定を更新できる" on public.schedules for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "自分の予定を削除できる" on public.schedules for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "自分のタスクを読める"     on public.tasks for select to authenticated
  using (user_id = (select auth.uid()));
create policy "自分のタスクを追加できる" on public.tasks for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "自分のタスクを更新できる" on public.tasks for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "自分のタスクを削除できる" on public.tasks for delete to authenticated
  using (user_id = (select auth.uid()));

-- タグの付け外しは追加と削除で行う（更新はしない）
create policy "自分の予定のタグを読める"     on public.schedule_tags for select to authenticated
  using (user_id = (select auth.uid()));
create policy "自分の予定にタグを付けられる" on public.schedule_tags for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "自分の予定のタグを外せる"     on public.schedule_tags for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "自分のタスクのタグを読める"     on public.task_tags for select to authenticated
  using (user_id = (select auth.uid()));
create policy "自分のタスクにタグを付けられる" on public.task_tags for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "自分のタスクのタグを外せる"     on public.task_tags for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- 権限（API からログイン中のユーザーが使えるようにする）
-- プロジェクトの「新しいテーブルへの API アクセスを自動で付与」がオフでも動くように明示する。
-- 未ログイン（anon）には付けない。
-- ---------------------------------------------------------------
grant select, insert, update, delete on table public.schedules     to authenticated;
grant select, insert, update, delete on table public.tasks         to authenticated;
grant select, insert, delete         on table public.schedule_tags to authenticated;
grant select, insert, delete         on table public.task_tags     to authenticated;
