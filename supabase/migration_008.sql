-- 읽은 날짜를 모르는 책도 등록할 수 있게 시작한 날을 비워 둘 수 있도록 한다 (여러 번 실행해도 안전)
alter table public.readings alter column start_date drop not null;
