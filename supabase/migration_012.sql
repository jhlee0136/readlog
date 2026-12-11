-- 참여 승인, 모임 정보 수정, 알림, 프로필 사진  (SQL Editor 에서 migration_011 다음에 실행. 여러 번 실행해도 안전)

-- ---------- 참여 승인 ----------
alter table public.clubs add column if not exists needs_approval boolean not null default false;

create table if not exists public.club_requests (
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
alter table public.club_requests enable row level security;
revoke all on public.club_requests from anon, authenticated;
grant select, insert, delete on public.club_requests to authenticated;

-- 신청 내역은 신청한 사람과 모임장만 본다. 취소는 본인, 거절은 모임장
drop policy if exists "requests read" on public.club_requests;
create policy "requests read" on public.club_requests for select to authenticated using (
  user_id = auth.uid()
  or exists (select 1 from public.clubs c where c.id = club_requests.club_id and c.host_id = auth.uid())
);
-- 오픈 모임은 바로 신청. 비공개 모임은 비밀번호를 거쳐야 한다 (join_club)
drop policy if exists "requests create" on public.club_requests;
create policy "requests create" on public.club_requests for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.clubs c where c.id = club_requests.club_id and c.needs_approval and not c.is_private)
);
drop policy if exists "requests remove" on public.club_requests;
create policy "requests remove" on public.club_requests for delete to authenticated using (
  user_id = auth.uid()
  or exists (select 1 from public.clubs c where c.id = club_requests.club_id and c.host_id = auth.uid())
);

-- 바로 참여는 승인도 비밀번호도 없는 모임만
drop policy if exists "club join" on public.club_members;
create policy "club join" on public.club_members for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.clubs c where c.id = club_members.club_id and not c.is_private and not c.needs_approval)
);

-- 비밀번호가 맞으면: 승인이 필요한 모임은 신청, 아니면 바로 참여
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
    perform pg_sleep(1);
    return false;
  end if;
  if exists (select 1 from public.clubs where id = p_club and needs_approval) then
    if not exists (select 1 from public.club_members where club_id = p_club and user_id = auth.uid()) then
      insert into public.club_requests (club_id, user_id) values (p_club, auth.uid()) on conflict do nothing;
    end if;
  else
    insert into public.club_members (club_id, user_id) values (p_club, auth.uid()) on conflict do nothing;
  end if;
  return true;
end $$;

-- 승인 대기가 있거나 비공개인 모임의 글은 참여한 사람만 읽는다
drop policy if exists "club posts read" on public.club_posts;
create policy "club posts read" on public.club_posts for select to authenticated using (
  exists (select 1 from public.clubs c where c.id = club_posts.club_id and not c.is_private and not c.needs_approval)
  or exists (select 1 from public.club_members m where m.club_id = club_posts.club_id and m.user_id = auth.uid())
);

-- ---------- 모임 정보 수정 (모임장만) ----------
grant update (name, intro, start_date, end_date, is_private, needs_approval) on public.clubs to authenticated;
drop policy if exists "clubs edit by host" on public.clubs;
create policy "clubs edit by host" on public.clubs for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid());

-- ---------- 알림 ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,  -- 받는 사람
  actor_id uuid not null references public.profiles on delete cascade, -- 한 사람
  type text not null,
  club_id uuid references public.clubs on delete cascade,
  reading_id uuid references public.readings on delete cascade,
  quote_id uuid references public.quotes on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
-- 알림은 아래의 DB 트리거만 만든다. 앱에서는 읽고, 읽음 표시하고, 지우기만
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
drop policy if exists "notifications read" on public.notifications;
create policy "notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists "notifications mark" on public.notifications;
create policy "notifications mark" on public.notifications for update to authenticated using (user_id = auth.uid());
drop policy if exists "notifications remove" on public.notifications;
create policy "notifications remove" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- 같은 일의 안 읽은 알림은 하나만 남긴다
create or replace function public.notify_user(p_user uuid, p_actor uuid, p_type text, p_club uuid default null, p_reading uuid default null, p_quote uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_actor is null or p_user = p_actor then return; end if;
  delete from public.notifications
   where user_id = p_user and actor_id = p_actor and type = p_type and read_at is null
     and club_id is not distinct from p_club and reading_id is not distinct from p_reading and quote_id is not distinct from p_quote;
  insert into public.notifications (user_id, actor_id, type, club_id, reading_id, quote_id)
  values (p_user, p_actor, p_type, p_club, p_reading, p_quote);
end $$;
revoke execute on function public.notify_user(uuid, uuid, text, uuid, uuid, uuid) from public, anon, authenticated;

-- 모임장이 신청을 받아 준다
create or replace function public.approve_member(p_club uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.clubs where id = p_club and host_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  delete from public.club_requests where club_id = p_club and user_id = p_user;
  if not found then return; end if; -- 그 사이 신청을 취소함
  insert into public.club_members (club_id, user_id) values (p_club, p_user) on conflict do nothing;
  perform public.notify_user(p_user, auth.uid(), 'join_approved', p_club);
end $$;
revoke execute on function public.approve_member(uuid, uuid) from public, anon;
grant execute on function public.approve_member(uuid, uuid) to authenticated;

create or replace function public.on_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c uuid;
  target uuid;
  r record;
begin
  if tg_table_name = 'club_requests' then
    select host_id into target from public.clubs where id = new.club_id;
    perform public.notify_user(target, new.user_id, 'join_request', new.club_id);
  elsif tg_table_name = 'club_posts' then
    for r in select user_id from public.club_members where club_id = new.club_id loop
      perform public.notify_user(r.user_id, new.user_id, 'club_post', new.club_id);
    end loop;
  elsif tg_table_name = 'club_replies' then
    select club_id, user_id into c, target from public.club_posts where id = new.post_id;
    perform public.notify_user(target, new.user_id, 'club_reply', c);
    if new.parent_id is not null then
      select user_id into target from public.club_replies where id = new.parent_id and post_id = new.post_id;
      perform public.notify_user(target, new.user_id, 'club_reply', c);
    end if;
  elsif tg_table_name = 'club_meetings' then
    if tg_op = 'INSERT' then
      for r in select user_id from public.club_members where club_id = new.club_id loop
        perform public.notify_user(r.user_id, new.user_id, 'meeting_new', new.club_id);
      end loop;
    elsif new.confirmed_option is not null and new.confirmed_option is distinct from old.confirmed_option then
      for r in select user_id from public.club_members where club_id = new.club_id loop
        perform public.notify_user(r.user_id, auth.uid(), 'meeting_confirmed', new.club_id);
      end loop;
    end if;
  elsif tg_table_name = 'follows' then
    perform public.notify_user(new.followee_id, new.follower_id, 'follow');
  elsif tg_table_name in ('likes', 'comments') then
    select user_id into target from public.readings where id = new.reading_id;
    perform public.notify_user(target, new.user_id, case tg_table_name when 'likes' then 'reading_like' else 'reading_comment' end, null, new.reading_id);
  elsif tg_table_name in ('quote_likes', 'quote_comments') then
    select user_id into target from public.quotes where id = new.quote_id;
    perform public.notify_user(target, new.user_id, case tg_table_name when 'quote_likes' then 'quote_like' else 'quote_comment' end, null, null, new.quote_id);
  end if;
  return new;
end $$;
revoke execute on function public.on_notify() from public, anon, authenticated;

drop trigger if exists notify_insert on public.club_requests;
create trigger notify_insert after insert on public.club_requests for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.club_posts;
create trigger notify_insert after insert on public.club_posts for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.club_replies;
create trigger notify_insert after insert on public.club_replies for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.club_meetings;
create trigger notify_insert after insert or update on public.club_meetings for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.follows;
create trigger notify_insert after insert on public.follows for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.likes;
create trigger notify_insert after insert on public.likes for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.comments;
create trigger notify_insert after insert on public.comments for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.quote_likes;
create trigger notify_insert after insert on public.quote_likes for each row execute function public.on_notify();
drop trigger if exists notify_insert on public.quote_comments;
create trigger notify_insert after insert on public.quote_comments for each row execute function public.on_notify();

-- ---------- 프로필 사진 ----------
-- 누구나 볼 수 있고, 올리고 지우는 것은 자기 폴더(내 사용자 id)에만
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatar list own" on storage.objects;
create policy "avatar list own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar upload own" on storage.objects;
create policy "avatar upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar remove own" on storage.objects;
create policy "avatar remove own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
