-- 함께 읽기: 모임 / 참여자 / 글(발제·질문·느낌) / 댓글  (SQL Editor 에서 실행. 여러 번 실행해도 안전)

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles on delete cascade,
  isbn text not null,
  title text not null,
  author text not null default '',
  cover_url text not null default '',
  name text not null check (char_length(btrim(name)) between 1 and 40),
  intro text not null default '' check (char_length(intro) <= 500),
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.club_members (
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (club_id, user_id)
);
create index if not exists club_members_user_idx on public.club_members (user_id);

create table if not exists public.club_posts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('topic', 'question', 'feeling')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  spoiler boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists club_posts_club_idx on public.club_posts (club_id, created_at desc);

create table if not exists public.club_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.club_posts on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists club_replies_post_idx on public.club_replies (post_id, created_at);

-- 모임을 만들면 만든 사람은 자동으로 참여
create or replace function public.add_club_host() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.club_members (club_id, user_id) values (new.id, new.host_id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.add_club_host() from public, anon, authenticated;
drop trigger if exists on_club_created on public.clubs;
create trigger on_club_created after insert on public.clubs for each row execute function public.add_club_host();

-- ---------- 접근 규칙: 읽기는 로그인한 누구나, 쓰기는 참여한 사람만 ----------
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_posts enable row level security;
alter table public.club_replies enable row level security;

revoke all on public.clubs, public.club_members, public.club_posts, public.club_replies from anon, authenticated;
grant select, insert, delete on public.clubs, public.club_members, public.club_posts, public.club_replies to authenticated;

drop policy if exists "clubs read" on public.clubs;
create policy "clubs read" on public.clubs for select to authenticated using (true);
drop policy if exists "clubs create" on public.clubs;
create policy "clubs create" on public.clubs for insert to authenticated with check (host_id = auth.uid());
drop policy if exists "clubs delete by host" on public.clubs;
create policy "clubs delete by host" on public.clubs for delete to authenticated using (host_id = auth.uid());

drop policy if exists "club members read" on public.club_members;
create policy "club members read" on public.club_members for select to authenticated using (true);
drop policy if exists "club join" on public.club_members;
create policy "club join" on public.club_members for insert to authenticated with check (user_id = auth.uid());
-- 나가기: 본인만. 만든 사람은 나갈 수 없다 (모임을 삭제해야 함)
drop policy if exists "club leave" on public.club_members;
create policy "club leave" on public.club_members for delete to authenticated using (
  user_id = auth.uid()
  and not exists (select 1 from public.clubs c where c.id = club_members.club_id and c.host_id = auth.uid())
);

drop policy if exists "club posts read" on public.club_posts;
create policy "club posts read" on public.club_posts for select to authenticated using (true);
drop policy if exists "club posts write" on public.club_posts;
create policy "club posts write" on public.club_posts for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.club_members m where m.club_id = club_posts.club_id and m.user_id = auth.uid())
);
-- 지우기: 쓴 사람 또는 모임을 만든 사람
drop policy if exists "club posts delete" on public.club_posts;
create policy "club posts delete" on public.club_posts for delete to authenticated using (
  user_id = auth.uid()
  or exists (select 1 from public.clubs c where c.id = club_posts.club_id and c.host_id = auth.uid())
);

drop policy if exists "club replies read" on public.club_replies;
create policy "club replies read" on public.club_replies for select to authenticated using (true);
drop policy if exists "club replies write" on public.club_replies;
create policy "club replies write" on public.club_replies for insert to authenticated with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.club_posts p
    join public.club_members m on m.club_id = p.club_id
    where p.id = club_replies.post_id and m.user_id = auth.uid()
  )
);
drop policy if exists "club replies delete" on public.club_replies;
create policy "club replies delete" on public.club_replies for delete to authenticated using (
  user_id = auth.uid()
  or exists (
    select 1 from public.club_posts p
    join public.clubs c on c.id = p.club_id
    where p.id = club_replies.post_id and c.host_id = auth.uid()
  )
);

notify pgrst, 'reload schema';
