import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// 환경변수가 없으면 null → 앱은 로그인 없이 이 브라우저에만 저장하는 "로컬 모드"로 동작
export const supabase = url && key ? createClient(url, key) : null;
