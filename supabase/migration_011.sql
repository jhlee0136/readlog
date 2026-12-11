-- 함께 읽기: 모임 약속(날짜 투표)  (SQL Editor 에서 migration_010 다음에 실행. 여러 번 실행해도 안전)

create table if not exists public.club_meetings (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  title text not null default '' check (char_length(title) <= 60),
  place text not null default '' check (char_length(place) <= 100),
  confirmed_option uuid, -- 확정한 후보. 비어 있으면 투표 중
  created_at timestamptz not null default now()
);
create index if not exists club_meetings_club_idx on public.club_meetings (club_id);

create table if not exists public.club_meeting_options (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.club_meetings on delete cascade,
  starts_at timestamptz not null
);
create index if not exists club_meeting_options_meeting_idx on public.club_meeting_options (meeting_id);

create table if not exists public.club_meeting_votes (
  option_id uuid not null references public.club_meeting_options on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (option_id, user_id)
);

-- ---------- 접근 규칙: 약속은 모임에 참여한 사람만 보고 투표한다 ----------
alter table public.club_meetings enable row level security;
alter table public.club_meeting_options enable row level security;
alter table public.club_meeting_votes enable row level security;

revoke all on public.club_meetings, public.club_meeting_options, public.club_meeting_votes from anon, authenticated;
grant select, insert, delete on public.club_meetings, public.club_meeting_options, public.club_meeting_votes to authenticated;
grant update (confirmed_option) on public.club_meetings to authenticated;

drop policy if exists "meetings read" on public.club_meetings;
create policy "meetings read" on public.club_meetings for select to authenticated using (
  exists (select 1 from public.club_members m where m.club_id = club_meetings.club_id and m.user_id = auth.uid())
);
drop policy if exists "meetings create" on public.club_meetings;
create policy "meetings create" on public.club_meetings for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.club_members m where m.club_id = club_meetings.club_id and m.user_id = auth.uid())
);
-- 확정·삭제: 투표를 만든 사람 또는 모임을 만든 사람
drop policy if exists "meetings confirm" on public.club_meetings;
create policy "meetings confirm" on public.club_meetings for update to authenticated using (
  user_id = auth.uid()
  or exists (select 1 from public.clubs c where c.id = club_meetings.club_id and c.host_id = auth.uid())
);
drop policy if exists "meetings delete" on public.club_meetings;
create policy "meetings delete" on public.club_meetings for delete to authenticated using (
  user_id = auth.uid()
  or exists (select 1 from public.clubs c where c.id = club_meetings.club_id and c.host_id = auth.uid())
);

drop policy if exists "meeting options read" on public.club_meeting_options;
create policy "meeting options read" on public.club_meeting_options for select to authenticated using (
  exists (select 1 from public.club_meetings g where g.id = club_meeting_options.meeting_id)
);
drop policy if exists "meeting options create" on public.club_meeting_options;
create policy "meeting options create" on public.club_meeting_options for insert to authenticated with check (
  exists (select 1 from public.club_meetings g where g.id = club_meeting_options.meeting_id and g.user_id = auth.uid())
);

drop policy if exists "meeting votes read" on public.club_meeting_votes;
create policy "meeting votes read" on public.club_meeting_votes for select to authenticated using (
  exists (select 1 from public.club_meeting_options o where o.id = club_meeting_votes.option_id)
);
drop policy if exists "meeting votes add" on public.club_meeting_votes;
create policy "meeting votes add" on public.club_meeting_votes for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.club_meeting_options o where o.id = club_meeting_votes.option_id)
);
drop policy if exists "meeting votes remove" on public.club_meeting_votes;
create policy "meeting votes remove" on public.club_meeting_votes for delete to authenticated using (user_id = auth.uid());

notify pgrst, 'reload schema';
