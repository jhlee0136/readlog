-- 읽고 싶은 책  (SQL Editor 에서 migration_012 다음에 실행. 여러 번 실행해도 안전)

create table if not exists public.wishes (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  isbn text not null,
  title text not null,
  author text not null default '',
  cover text not null default '',
  pages integer,
  kdc text,
  created_at timestamptz not null default now(),
  primary key (user_id, isbn)
);
alter table public.wishes enable row level security;
revoke all on public.wishes from anon, authenticated;
grant select, insert, update, delete on public.wishes to authenticated;

-- 나만 보고 나만 고친다
drop policy if exists "wishes own" on public.wishes;
create policy "wishes own" on public.wishes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
