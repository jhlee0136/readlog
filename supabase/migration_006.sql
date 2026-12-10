-- 글귀 좋아요 / 글귀 댓글 / DM

-- ---------- 글귀 좋아요 · 댓글 ----------
-- quotes 의 RLS 가 서브쿼리에도 적용되므로, exists 가 곧 "그 글귀를 볼 수 있는가" 검사가 된다.
create table public.quote_likes (
  user_id uuid not null references public.profiles on delete cascade,
  quote_id uuid not null references public.quotes on delete cascade,
  primary key (user_id, quote_id)
);
create index quote_likes_quote_idx on public.quote_likes (quote_id);

create table public.quote_comments (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index quote_comments_quote_idx on public.quote_comments (quote_id, created_at);
create index quote_comments_user_idx on public.quote_comments (user_id);

alter table public.quote_likes enable row level security;
alter table public.quote_comments enable row level security;

create policy "quote likes read" on public.quote_likes for select to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_likes.quote_id));
create policy "quote likes insert" on public.quote_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.quotes q where q.id = quote_likes.quote_id));
create policy "quote likes delete own" on public.quote_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "quote comments read" on public.quote_comments for select to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_comments.quote_id));
create policy "quote comments insert" on public.quote_comments for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.quotes q where q.id = quote_comments.quote_id));
-- 지우기: 쓴 사람, 또는 그 글귀의 주인
create policy "quote comments delete" on public.quote_comments for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.quotes q where q.id = quote_comments.quote_id and q.user_id = (select auth.uid()))
  );

-- ---------- DM ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles on delete cascade,
  recipient_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index messages_sender_idx on public.messages (sender_id, created_at desc);
create index messages_recipient_idx on public.messages (recipient_id, created_at desc);

alter table public.messages enable row level security;

-- 보낸 사람과 받는 사람만 읽는다
create policy "messages read own" on public.messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy "messages send" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()));
-- 받은 사람만 "읽음" 표시
create policy "messages mark read" on public.messages for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

-- 보낼 때는 상대와 내용만, 고칠 때는 읽은 시각만 쓸 수 있다
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (sender_id, recipient_id, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

-- 새 메시지를 바로 받기 위한 실시간 알림 (RLS 적용됨)
alter publication supabase_realtime add table public.messages;
