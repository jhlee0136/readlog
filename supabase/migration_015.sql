-- 휴대폰 푸시 알림  (SQL Editor 에서 migration_014 다음에 실행. 여러 번 실행해도 안전)
-- 실행한 뒤 push_config 에 주소와 비밀 값을 한 번 넣어야 알림이 나간다 (SETUP.md 참고)

create extension if not exists pg_net;

-- 알림을 받을 기기
create table if not exists public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
drop policy if exists "push read own" on public.push_subscriptions;
create policy "push read own" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists "push remove own" on public.push_subscriptions;
create policy "push remove own" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- 한 기기를 다른 계정이 이어 쓰면 새 계정 것으로 바꾼다. 한 사람당 최근 10대까지
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth);
  delete from public.push_subscriptions where endpoint in (
    select endpoint from public.push_subscriptions where user_id = auth.uid() order by created_at desc offset 10
  );
end $$;
revoke execute on function public.save_push(text, text, text) from public, anon;
grant execute on function public.save_push(text, text, text) to authenticated;

-- 푸시를 보내는 서버 주소와 비밀 값. 앱에서는 읽을 수 없다
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  url text not null,
  secret text not null
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

create or replace function public.send_push(p_user uuid, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  cfg public.push_config;
  subs jsonb;
begin
  select * into cfg from public.push_config where id = 1;
  if not found then return; end if;
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
    into subs from public.push_subscriptions where user_id = p_user;
  if subs is null then return; end if;
  perform net.http_post(
    url := cfg.url,
    body := jsonb_build_object('subscriptions', subs, 'title', p_title, 'body', p_body),
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', cfg.secret)
  );
exception when others then
  -- 푸시가 실패해도 댓글·메시지 저장은 되어야 한다
  raise warning 'push failed: %', sqlerrm;
end $$;
revoke execute on function public.send_push(uuid, text, text) from public, anon, authenticated;

create or replace function public.push_notification() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text;
  club text;
begin
  select coalesce(nullif(display_name, ''), '독서가') || '님' into who from public.profiles where id = new.actor_id;
  select '''' || name || '''' into club from public.clubs where id = new.club_id;
  who := coalesce(who, '누군가');
  club := coalesce(club, '모임');
  perform public.send_push(new.user_id, '읽은 책장', case new.type
    when 'join_request' then who || '이 ' || club || ' 모임에 참여를 신청했어요.'
    when 'join_approved' then club || ' 모임 참여가 승인됐어요.'
    when 'club_post' then who || '이 ' || club || ' 모임에 새 글을 올렸어요.'
    when 'club_reply' then who || '이 ' || club || ' 모임에서 내 글에 댓글을 달았어요.'
    when 'meeting_new' then club || ' 모임에 약속 투표가 열렸어요.'
    when 'meeting_confirmed' then club || ' 모임 날짜가 확정됐어요.'
    when 'follow' then who || '이 나를 팔로우해요.'
    when 'reading_like' then who || '이 내 책을 좋아해요.'
    when 'reading_comment' then who || '이 내 책에 댓글을 달았어요.'
    when 'quote_like' then who || '이 내 문장을 좋아해요.'
    when 'quote_comment' then who || '이 내 문장에 댓글을 달았어요.'
    else '새 소식이 있어요.'
  end);
  return new;
end $$;
revoke execute on function public.push_notification() from public, anon, authenticated;
drop trigger if exists push_insert on public.notifications;
create trigger push_insert after insert on public.notifications for each row execute function public.push_notification();

-- 메시지는 내용을 보내지 않고 누가 보냈는지만 알린다
create or replace function public.push_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text;
begin
  select coalesce(nullif(display_name, ''), '독서가') || '님' into who from public.profiles where id = new.sender_id;
  perform public.send_push(new.recipient_id, '읽은 책장', coalesce(who, '누군가') || '이 메시지를 보냈어요.');
  return new;
end $$;
revoke execute on function public.push_message() from public, anon, authenticated;
drop trigger if exists push_insert on public.messages;
create trigger push_insert after insert on public.messages for each row execute function public.push_message();

notify pgrst, 'reload schema';
