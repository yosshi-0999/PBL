-- tags と tag_compat の権限（GRANT）をマイグレーションに明記する。
--
-- これまでは Supabase の「新しいテーブルへの API アクセスを自動で付与」に頼っていたため、
-- この設定をオフにして作ったプロジェクトでは、タグの一覧 API などが権限エラーになっていた。
-- 自動で付与済みのプロジェクトで実行しても何も変わらない（何度実行してもよい）。
--
-- どの行を読み書きできるかは、これまでどおり RLS で絞る。
-- - tags       … システムタグは誰でも読める。独自タグは本人だけ。書き込めるのは本人の服・テイストの独自タグだけ
-- - tag_compat … 誰でも読める。アプリからは変更しない（SQL で管理する）

-- 未ログイン（anon）にも読み取りを付ける。GET /api/tags はログインなしでも使うため
grant select                 on table public.tags       to anon, authenticated;
grant insert, update, delete on table public.tags       to authenticated;

grant select                 on table public.tag_compat to anon, authenticated;
