-- 함께 읽기: 비공개 모임(참가 비밀번호), 댓글의 답글, 모임에서 문장 수집  (SQL Editor 에서 실행. 여러 번 실행해도 안전)

create extension if not exists pgcrypto with schema extensions;

alter table public.clubs add column if not exists is_private boolean not null default false;

-- 비밀번호는 암호화해서 따로 두고, 앱에서는 읽을 수 없게 한다 (아래 함수로만 확인)
create table if not exists public.club_secrets (
  club_id uuid primary key references public.clubs on delete cascade,
  password_hash text not null
);
alter table public.club_secrets enable row level security;
revoke all on public.club_secrets from anon, authenticated;

-- 모임을 만든 사람이 비밀번호 정하기
create or replace function public.set_club_password(p_club uuid, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from public.clubs where id = p_club and host_id = auth.uid() and is_private) then
    raise exception 'not allowed';
  end if;
  if char_length(coalesce(p_password, '')) not between 4 and 30 then
    raise exception 'password must be 4 to 30 characters';
  end if;
  insert into public.club_secrets (club_id, password_hash)
  values (p_club, crypt(p_password, gen_salt('bf')))
  on conflict (club_id) do update set password_hash = excluded.password_hash;
end $$;

-- 비밀번호가 맞으면 참여시킨다
create or replace function public.join_club(p_club uuid, p_password text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  h text;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  select password_hash into h from public.club_secrets where club_id = p_club;
  if h is null or h <> crypt(coalesce(p_password, ''), h) then
    perform pg_sleep(1); -- 마구 넣어 보기를 느리게
    return false;
  end if;
  insert into public.club_members (club_id, user_id) values (p_club, auth.uid()) on conflict do nothing;
  return true;
end $$;

revoke execute on function public.set_club_password(uuid, text), public.join_club(uuid, text) from public, anon;
grant execute on function public.set_club_password(uuid, text), public.join_club(uuid, text) to authenticated;

-- 바로 참여는 오픈 모임만. 비공개 모임은 join_club 을 거쳐야 한다
drop policy if exists "club join" on public.club_members;
create policy "club join" on public.club_members for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.clubs c where c.id = club_members.club_id and not c.is_private)
);

-- 비공개 모임의 글은 참여한 사람만 읽는다
drop policy if exists "club posts read" on public.club_posts;
create policy "club posts read" on public.club_posts for select to authenticated using (
  exists (select 1 from public.clubs c where c.id = club_posts.club_id and not c.is_private)
  or exists (select 1 from public.club_members m where m.club_id = club_posts.club_id and m.user_id = auth.uid())
);

-- 댓글은 글을 볼 수 있는 사람만
drop policy if exists "club replies read" on public.club_replies;
create policy "club replies read" on public.club_replies for select to authenticated using (
  exists (select 1 from public.club_posts p where p.id = club_replies.post_id)
);

-- 댓글에 다는 답글 (한 단계). 댓글을 지우면 답글도 지워진다
alter table public.club_replies add column if not exists parent_id uuid references public.club_replies on delete cascade;

-- 모임에서 수집한 문장
alter table public.club_posts add column if not exists page int check (page > 0);
alter table public.club_posts drop constraint if exists club_posts_kind_check;
alter table public.club_posts add constraint club_posts_kind_check check (kind in ('topic', 'question', 'feeling', 'quote'));

notify pgrst, 'reload schema';
