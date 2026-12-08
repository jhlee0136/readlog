-- 피드 / 좋아요 / 댓글
-- 좋아요·댓글은 "내가 볼 수 있는 기록"에만 읽고 쓸 수 있다.
-- (readings 의 RLS 가 서브쿼리에도 적용되므로, exists 가 곧 공개범위 검사가 된다.)

drop policy if exists "likes read" on public.likes;
drop policy if exists "likes write own" on public.likes;
drop policy if exists "comments read" on public.comments;
drop policy if exists "comments write own" on public.comments;

alter table public.likes alter column user_id set not null;
alter table public.likes alter column reading_id set not null;
alter table public.comments alter column reading_id set not null;
alter table public.comments alter column user_id set not null;
alter table public.comments alter column created_at set not null;

alter table public.comments drop constraint if exists comments_body_len;
alter table public.comments add constraint comments_body_len check (char_length(btrim(body)) between 1 and 500);

create index if not exists likes_reading_idx on public.likes (reading_id);
create index if not exists comments_reading_idx on public.comments (reading_id, created_at);
create index if not exists readings_user_created_idx on public.readings (user_id, created_at desc);

create policy "likes read" on public.likes for select to authenticated
  using (exists (select 1 from public.readings r where r.id = likes.reading_id));
create policy "likes insert" on public.likes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.readings r where r.id = likes.reading_id));
create policy "likes delete own" on public.likes for delete to authenticated
  using (user_id = auth.uid());

create policy "comments read" on public.comments for select to authenticated
  using (exists (select 1 from public.readings r where r.id = comments.reading_id));
create policy "comments insert" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.readings r where r.id = comments.reading_id));
-- 지우기: 쓴 사람, 또는 그 책의 주인
create policy "comments delete" on public.comments for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.readings r where r.id = comments.reading_id and r.user_id = auth.uid())
  );
