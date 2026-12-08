# 구글 로그인 + Supabase 설정 (무료)

여행일정관리서비스(핀데이)와 같은 방식입니다: **Supabase Auth의 Google 로그인**.
이 앱은 `.env`에 `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`가 없으면 로그인 없이 브라우저에만 저장하는 로컬 모드로 동작하고, 값을 넣으면 로그인 화면이 켜집니다.

## 1. Supabase 프로젝트
- 독서 서비스 전용 프로젝트를 쓰는 것을 권장합니다 (다른 서비스와 `profiles` 같은 테이블 이름이 겹칠 수 있음).
- SQL Editor에서 `supabase/schema.sql` 실행.
- Settings → API 에서 **Project URL** 과 **publishable key** 를 `.env` 에 넣습니다 (`.env.example` 참고).
  `service_role` / secret 키는 절대 넣지 않습니다.

## 2. Google Cloud (OAuth 클라이언트)
1. Google Cloud Console → API 및 서비스 → 사용자 인증 정보 → **OAuth 클라이언트 ID** 만들기 (웹 애플리케이션).
   기존에 핀데이용으로 만든 클라이언트를 재사용하려면, 같은 Supabase 프로젝트일 때만 그대로 쓰면 됩니다.
2. **승인된 리디렉션 URI**: `https://<프로젝트>.supabase.co/auth/v1/callback`
3. OAuth 동의 화면: 게시 상태가 *테스트 중*이면 등록한 테스트 사용자만 로그인됩니다. 누구나 쓰게 하려면 *프로덕션으로 게시* (기본 정보·이메일만 쓰면 별도 심사 없음).

## 3. Supabase에서 Google 켜기
- Authentication → Providers → **Google** 켜고 위 클라이언트 ID / 보안 비밀 입력.
- Authentication → URL Configuration
  - **Site URL**: 배포 주소 (예: `https://<이름>.netlify.app`)
  - **Redirect URLs**: `http://localhost:5173/**`, `https://<이름>.netlify.app/**`

## 4. Netlify 환경변수
`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `NL_CERT_KEY`, `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`
(`VITE_` 값은 빌드 때 들어가므로 바꾸면 다시 배포해야 합니다.)

## 확인
로컬에서 `npm run dev` → "Google로 계속하기" → 로그인 후 책장 화면으로 돌아오면 성공입니다.
