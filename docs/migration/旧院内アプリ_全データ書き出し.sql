-- 旧院内アプリ（チームボード・休診日・役割・ロッカー・日程調整・ホーム）の全データを、1つのJSONで書き出します。
-- 実行する場所：旧院内アプリの Supabase（プロジェクト duiumyaatmkyctsvjzmm）の SQL Editor
--   https://supabase.com/dashboard/project/duiumyaatmkyctsvjzmm/sql/new
-- 【読むだけです】insert / update / delete / drop / create は1つも使っていません。データは何も変わりません。
-- 合言葉・管理番号のハッシュ（*_hash）と、ログイン試行の記録（*_access_attempts）は書き出しません。
select json_object_agg(
  c.relname,
  (xpath('/row/j/text()',
    query_to_xml(
      format(
        'select coalesce(json_agg((select jsonb_object_agg(k, v) from jsonb_each(to_jsonb(t)) as e(k, v) where k not like %L)), ''[]'') as j from public.%I t',
        '%hash%', c.relname
      ), false, true, ''
    )
  ))[1]::text::json
) as all_data
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname not like '%access_attempts';
