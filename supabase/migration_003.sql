-- 가입 트리거 함수는 외부(API)에서 직접 호출할 수 없게 한다
revoke execute on function public.handle_new_user() from public, anon, authenticated;
