-- 服の写真を置く Storage のバケット clothes-photos と、そのアクセス制御。
--
-- 写真は `<ユーザーID>/<ランダムなID>.jpg` に保存する（backend/src/routes/clothes.js）。
-- 1階層目のフォルダ名がログイン中のユーザーID と同じファイルだけを、本人が読み書きできる。
-- バケットは非公開。画面には createSignedUrls で作った期限付きの URL を渡す。
--
-- ダッシュボードで先にバケットやポリシーを作っていても、何度実行してもよいようにしてある。

-- バケット（非公開・JPEG だけ・1MB まで）
-- API は長辺 800px の JPEG を base64 で 900,000 文字まで受け付ける（約 660KB）ので、1MB あれば足りる。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clothes-photos', 'clothes-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ポリシー（storage.objects は Supabase が RLS を有効にしている）
-- アップロード = 追加、期限付き URL の作成 = 読み取り、服の削除 = 削除 を使う。
-- 写真は上書きしないので更新のポリシーは作らない。
drop policy if exists "自分の服の写真を追加できる" on storage.objects;
create policy "自分の服の写真を追加できる"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'clothes-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "自分の服の写真を読める" on storage.objects;
create policy "自分の服の写真を読める"
  on storage.objects for select to authenticated
  using (bucket_id = 'clothes-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "自分の服の写真を削除できる" on storage.objects;
create policy "自分の服の写真を削除できる"
  on storage.objects for delete to authenticated
  using (bucket_id = 'clothes-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);
