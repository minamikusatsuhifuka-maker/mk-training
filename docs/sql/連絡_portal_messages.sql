-- 📨 連絡（全体・職種・グループ・1対1・進捗）— 第40便
-- 院長が Supabase の SQL Editor で実行する（Claude Code は実行しない）。何度実行しても同じ結果になる。
--
-- 【読み書きはアプリのサーバーだけ】RLS を有効にして、ログインした人・未ログインの人向けのポリシーは作らない。
--   だれがどの会話を読めるかは /api/messages が決める：
--   ・全体 … 有効なスタッフ全員
--   ・職種 … その職種の人と院長
--   ・グループ … メンバーと院長
--   ・1対1 … その2人と院長（院長は読むだけ。2026-12-24 院長の決定。画面にも「院長も読めます」と出す）

create table if not exists public.portal_messages (
  id uuid primary key default gen_random_uuid(),
  -- 会話の鍵：'all' / 'role:<職種>' / 'group:<id>' / 'dm:<userId>:<userId>'（小さい順）
  thread_key text not null check (char_length(thread_key) between 3 and 120),
  author_id uuid not null references auth.users (id) on delete cascade,
  -- 'text' ふつうの連絡 / 'progress' 進捗の共有
  kind text not null default 'text' check (kind in ('text', 'progress')),
  body text not null check (char_length(body) between 1 and 4000),
  -- 進捗：{ "what": "…", "percent": 0〜100, "next": "…" }
  progress jsonb,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index if not exists portal_messages_thread_idx on public.portal_messages (thread_key, created_at desc);

create table if not exists public.portal_message_reads (
  thread_key text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (thread_key, user_id)
);

alter table public.portal_messages enable row level security;
alter table public.portal_message_reads enable row level security;
-- ポリシーは作らない＝ログインした人も未ログインの人も、直接は読めない・書けない（サーバーの特権キーだけ）
