-- タスクに優先度を付ける。
-- 画面の「優先度（高・通常・低）」を保存するため。既存の行は「通常」になる。

alter table public.tasks
  add column priority text not null default 'normal'
    check (priority in ('high', 'normal', 'low'));

comment on column public.tasks.priority is '優先度。high: 高 / normal: 通常 / low: 低';
