-- 독서 기록 서비스 Supabase 스키마 (SQL Editor에 붙여넣어 실행)

-- 프로필 (auth.users 와 1:1)
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  created_at timestamptz default now()
);

-- 책 카탈로그 (ISBN 기준 공용 캐시)
create table public.books (
  isbn text primary key,
  title text not null,
  author text,
  pages int,
  cover_url text
);

-- 개인 독서 기록 (읽기 시작 ~ 다 읽은 날)
create table public.readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  isbn text not null references public.books,
  start_date date not null,
  end_date date,
  rating numeric(2,1) check (rating between 0.5 and 5),
  review text,
  kdc text,
  visibility text not null default 'private' check (visibility in ('private','followers','public')),
  created_at timestamptz default now()
);
create index on public.readings (user_id, start_date);

-- 글귀 (직접 입력 또는 사진에서 추출)
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid not null references public.readings on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  text text not null,
  page int,
  image_path text,            -- storage 'quote-images' 버킷
  created_at timestamptz default now()
);

-- 소셜
create table public.follows (
  follower_id uuid references public.profiles on delete cascade,
  followee_id uuid references public.profiles on delete cascade,
  primary key (follower_id, followee_id)
);

create table public.likes (
  user_id uuid references public.profiles on delete cascade,
  reading_id uuid references public.readings on delete cascade,
  primary key (user_id, reading_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid references public.readings on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.readings enable row level security;
alter table public.quotes enable row level security;
alter table public.follows enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;

create policy "profiles readable" on public.profiles for select using (true);
create policy "profile self write" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "books readable" on public.books for select using (true);
create policy "books insert by users" on public.books for insert with check (auth.uid() is not null);

-- 내 기록은 항상, 남의 기록은 공개범위에 맞을 때만
create policy "readings select" on public.readings for select using (
  user_id = auth.uid()
  or visibility = 'public'
  or (visibility = 'followers' and exists (
        select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = readings.user_id))
);
create policy "readings write own" on public.readings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "quotes select" on public.quotes for select using (
  user_id = auth.uid()
  or exists (select 1 from public.readings r where r.id = quotes.reading_id and r.visibility = 'public')
);
create policy "quotes write own" on public.quotes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "follows read" on public.follows for select using (true);
create policy "follows write own" on public.follows for all using (follower_id = auth.uid()) with check (follower_id = auth.uid());

create policy "likes read" on public.likes for select using (true);
create policy "likes write own" on public.likes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "comments read" on public.comments for select using (true);
create policy "comments write own" on public.comments for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 가입 시 프로필 자동 생성
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, handle, display_name)
  values (new.id, 'user_' || substr(new.id::text, 1, 8), coalesce(new.raw_user_meta_data->>'name', '독서가'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
