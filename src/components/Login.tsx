import { useState } from 'react';
import { signInWithGoogle } from '../auth';

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const go = async () => {
    setBusy(true);
    setErr('');
    try {
      await signInWithGoogle();
    } catch {
      setBusy(false);
      setErr('구글 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  return (
    <div className="login">
      <div className="login-card">
        <h1>읽은 책장</h1>
        <p className="lead">읽은 책을 책장에 꽂고,<br />마음에 남은 문장을 기록해 보세요.</p>
        <button className="gbtn" onClick={go} disabled={busy}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
            <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.900-5.8l-7.5-5.8c-2.1 1.400-4.8 2.3-8.4 2.3-6.300 0-11.600-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
          </svg>
          {busy ? '이동 중…' : 'Google로 계속하기'}
        </button>
        {err && <p className="warn">{err}</p>}
        <p className="muted small">로그인하면 내 책장이 계정에 저장되고, 나중에 다른 사람과 공유할 수 있어요.</p>
      </div>
    </div>
  );
}
