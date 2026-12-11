-- 읽은 쪽수 기록  (SQL Editor 에서 migration_013 다음에 실행. 여러 번 실행해도 안전)
alter table public.readings add column if not exists current_page int check (current_page between 1 and 100000);

notify pgrst, 'reload schema';
