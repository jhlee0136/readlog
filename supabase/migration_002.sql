-- 2단계 마이그레이션: SQL Editor 에서 한 번 실행 (여러 번 실행해도 안전)

-- 1) 분류(KDC)와 소개 컬럼
alter table public.readings add column if not exists kdc text;
alter table public.profiles add column if not exists bio text;

-- 2) 글귀는 "연결된 독서 기록을 볼 수 있는 사람"이 볼 수 있다 (공개 범위를 그대로 따름)
drop policy if exists "quotes select" on public.quotes;
create policy "quotes select" on public.quotes for select using (
  user_id = auth.uid()
  or exists (select 1 from public.readings r where r.id = quotes.reading_id)
);

-- 3) 가입 시 프로필 자동 생성 (구글 이름·사진 포함)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, handle, display_name, avatar_url)
  values (
    new.id,
    'user_' || substr(new.id::text, 1, 8),
    coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', '독서가'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 4) 이미 가입한 계정의 프로필이 없거나 사진이 비어 있으면 채우기
insert into public.profiles (id, handle, display_name, avatar_url)
select u.id, 'user_' || substr(u.id::text, 1, 8),
       coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', '독서가'),
       u.raw_user_meta_data->>'avatar_url'
from auth.users u
on conflict (id) do nothing;

update public.profiles p
set avatar_url = u.raw_user_meta_data->>'avatar_url'
from auth.users u
where u.id = p.id and p.avatar_url is null;
