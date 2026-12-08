-- 사용자 ID(handle): 대소문자 구분 없는 중복 방지 + 형식 제한
alter table public.profiles add column if not exists handle_set boolean not null default false;

create unique index if not exists profiles_handle_lower_key on public.profiles (lower(handle));

alter table public.profiles drop constraint if exists profiles_handle_format;
alter table public.profiles add constraint profiles_handle_format check (
  handle ~ '^[a-z0-9_.]{3,20}$'
  and (not handle_set or handle !~ '^user_')
  and handle not in ('admin','root','support','readlog','api','me','null','undefined','settings','explore','login')
);

alter table public.profiles drop constraint if exists profiles_display_name_len;
alter table public.profiles add constraint profiles_display_name_len check (display_name is null or char_length(display_name) <= 30);

alter table public.profiles drop constraint if exists profiles_bio_len;
alter table public.profiles add constraint profiles_bio_len check (bio is null or char_length(bio) <= 200);
