-- 글귀별 공개 여부 + 글귀에 덧붙이는 "내 생각" (SQL Editor 에서 실행. 여러 번 실행해도 안전)

-- 1) 글귀 공개 여부. 새 글귀는 기본 비공개.
--    이미 공개(팔로워/전체)한 책의 글귀는 지금처럼 계속 보이도록 처음 한 번만 공개로 둔다.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'quotes' and column_name = 'is_public'
  ) then
    alter table public.quotes add column is_public boolean not null default false;
    update public.quotes set is_public = true
      where reading_id in (select id from public.readings where visibility <> 'private');
  end if;
end $$;

-- 남의 글귀는 "공개한 글귀"이면서 "그 책을 볼 수 있을 때"만
drop policy if exists "quotes select" on public.quotes;
create policy "quotes select" on public.quotes for select using (
  user_id = auth.uid()
  or (is_public and exists (select 1 from public.readings r where r.id = quotes.reading_id))
);

-- 2) 내 생각. 공개 여부를 글귀와 따로 정하려고 별도 테이블에 둔다.
create table if not exists public.quote_notes (
  quote_id uuid primary key references public.quotes on delete cascade,
  user_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  is_public boolean not null default false
);
alter table public.quote_notes enable row level security;
grant select on public.quote_notes to anon, authenticated;
grant insert, update, delete on public.quote_notes to authenticated;

-- 남의 생각은 "생각도 공개" + "글귀도 공개" + "그 책을 볼 수 있을 때"만 (뒤의 두 가지는 quotes 의 규칙이 걸러 준다)
drop policy if exists "quote notes read" on public.quote_notes;
create policy "quote notes read" on public.quote_notes for select using (
  user_id = auth.uid()
  or (is_public and exists (select 1 from public.quotes q where q.id = quote_notes.quote_id and q.is_public))
);

drop policy if exists "quote notes write own" on public.quote_notes;
create policy "quote notes write own" on public.quote_notes for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.quotes q where q.id = quote_notes.quote_id and q.user_id = auth.uid())
  );

notify pgrst, 'reload schema';
