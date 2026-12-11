-- 대화 삭제: 내 화면에서만 지운다. 그 시각까지의 메시지를 숨기고, 상대방에게는 그대로 남는다
-- (SQL Editor 에서 migration_015 다음에 실행. 여러 번 실행해도 안전)

create table if not exists public.dm_clears (
  user_id uuid not null references public.profiles on delete cascade,
  partner_id uuid not null references public.profiles on delete cascade,
  cleared_at timestamptz not null,
  primary key (user_id, partner_id)
);
alter table public.dm_clears enable row level security;
revoke all on public.dm_clears from anon, authenticated;
grant select, insert, update on public.dm_clears to authenticated;
drop policy if exists "dm clears own" on public.dm_clears;
create policy "dm clears own" on public.dm_clears for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

notify pgrst, 'reload schema';
