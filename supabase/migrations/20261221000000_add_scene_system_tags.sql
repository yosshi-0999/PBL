-- 予定・タスク用の場面タグ（scene）を増やし、ユーザーは用意されたタグから選ぶだけにする。
--
-- 1. 場面のシステムタグを追加する
-- 2. 場面の独自タグを作れないように RLS を変える（服・テイストの独自タグは今までどおり作れる）
-- 3. 追加した場面タグの相性表（仮の点数）を入れる

-- 1. 場面のシステムタグ（既存の 10〜50 の後ろに並べる）
insert into public.tags (type, name, sort_order) values
  ('scene', '授業',      60),
  ('scene', '発表',      70),
  ('scene', '試験',      80),
  ('scene', '説明会',    90),
  ('scene', 'デート',   100),
  ('scene', '飲み会',   110),
  ('scene', '旅行',     120),
  ('scene', '屋外',     130),
  ('scene', '冠婚葬祭', 140),
  ('scene', '在宅',     150);

-- 2. 場面の独自タグは作れないようにする
-- 追加と更新の条件に「場面以外」を足す。更新は変更後の行で確かめるので、
-- 服やテイストの独自タグを場面に変えることもできない。
-- 削除は今までどおり本人ならできる（この変更より前に作られた場面の独自タグを消せるように）。
drop policy "自分のタグを追加できる" on public.tags;
create policy "自分のタグを追加できる（場面以外）"
  on public.tags for insert to authenticated
  with check (user_id = (select auth.uid()) and type <> 'scene');

drop policy "自分のタグを更新できる" on public.tags;
create policy "自分のタグを更新できる（場面以外）"
  on public.tags for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and type <> 'scene');

-- 3. 追加した場面タグの相性表（仮の点数。チームで調整する）
insert into public.tag_compat (scene_tag_id, item_tag_id, score, is_forbidden)
select s.id, i.id, v.score, v.is_forbidden
from (values
  -- 場面,     服,          α,  禁止
  ('授業',     'Tシャツ',     2, false),
  ('授業',     'パーカー',    2, false),
  ('授業',     'デニム',      2, false),
  ('授業',     'スニーカー',  2, false),
  ('授業',     'シャツ',      1, false),
  ('授業',     'スーツ',     -3, false),

  ('発表',     'ジャケット',  3, false),
  ('発表',     'シャツ',      3, false),
  ('発表',     'スラックス',  2, false),
  ('発表',     'スーツ',      1, false),
  ('発表',     '革靴',        1, false),
  ('発表',     'パーカー',   -2, false),
  ('発表',     'ジャージ',   -3, false),

  ('試験',     'パーカー',    3, false),
  ('試験',     'Tシャツ',     2, false),
  ('試験',     'スニーカー',  2, false),
  ('試験',     'デニム',      1, false),
  ('試験',     'スーツ',     -3, false),

  ('説明会',   'スーツ',      5, false),
  ('説明会',   'ジャケット',  3, false),
  ('説明会',   'シャツ',      3, false),
  ('説明会',   'スラックス',  3, false),
  ('説明会',   '革靴',        3, false),
  ('説明会',   'Tシャツ',    -3, false),
  ('説明会',   'スニーカー', -3, false),
  ('説明会',   'デニム',     -5, true),
  ('説明会',   'パーカー',   -5, true),
  ('説明会',   'ジャージ',   -5, true),

  ('デート',   'ジャケット',  3, false),
  ('デート',   'シャツ',      3, false),
  ('デート',   'デニム',      2, false),
  ('デート',   '革靴',        2, false),
  ('デート',   'スニーカー',  1, false),
  ('デート',   'パーカー',   -1, false),
  ('デート',   'ジャージ',   -5, true),

  ('飲み会',   'シャツ',      2, false),
  ('飲み会',   'デニム',      2, false),
  ('飲み会',   'Tシャツ',     1, false),
  ('飲み会',   'ジャケット',  1, false),
  ('飲み会',   'スーツ',     -2, false),
  ('飲み会',   'ジャージ',   -3, false),

  ('旅行',     'スニーカー',  5, false),
  ('旅行',     'Tシャツ',     2, false),
  ('旅行',     'パーカー',    2, false),
  ('旅行',     'デニム',      2, false),
  ('旅行',     '革靴',       -3, false),
  ('旅行',     'スーツ',     -3, false),

  ('屋外',     'スニーカー',  3, false),
  ('屋外',     'パーカー',    2, false),
  ('屋外',     'Tシャツ',     1, false),
  ('屋外',     'ジャージ',    1, false),
  ('屋外',     '革靴',       -2, false),

  ('冠婚葬祭', 'スーツ',      5, false),
  ('冠婚葬祭', '革靴',        5, false),
  ('冠婚葬祭', 'シャツ',      3, false),
  ('冠婚葬祭', 'ジャケット',  2, false),
  ('冠婚葬祭', 'スラックス',  2, false),
  ('冠婚葬祭', 'Tシャツ',    -5, true),
  ('冠婚葬祭', 'パーカー',   -5, true),
  ('冠婚葬祭', 'デニム',     -5, true),
  ('冠婚葬祭', 'ジャージ',   -5, true),
  ('冠婚葬祭', 'スニーカー', -5, true),

  ('在宅',     'Tシャツ',     3, false),
  ('在宅',     'パーカー',    3, false),
  ('在宅',     'ジャージ',    3, false),
  ('在宅',     'スーツ',     -3, false),
  ('在宅',     '革靴',       -3, false)
) as v(scene_name, item_name, score, is_forbidden)
join public.tags s on s.type = 'scene' and s.name = v.scene_name and s.user_id is null
join public.tags i on i.type = 'item'  and i.name = v.item_name  and i.user_id is null;
