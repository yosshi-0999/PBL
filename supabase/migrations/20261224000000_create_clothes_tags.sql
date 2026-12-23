-- 服に付けたタグ。clothes と tags の作成後に実行する。
create table public.clothes_tags (
  clothes_id bigint not null,
  user_id    uuid   not null default auth.uid(),
  tag_id     bigint not null,
  tag_type   text   not null default 'item' check (tag_type = 'item'),
  created_at timestamptz not null default now(),
  primary key (clothes_id, tag_id),
  foreign key (clothes_id, user_id) references public.clothes (id, user_id) on delete cascade,
  foreign key (tag_id, tag_type) references public.tags (id, type) on delete cascade
);

comment on table public.clothes_tags is '服に付けた服タグ';

create index clothes_tags_tag_id_idx on public.clothes_tags (tag_id);
create index clothes_tags_user_id_idx on public.clothes_tags (user_id);
