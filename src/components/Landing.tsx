import { useState } from 'react';
import { signInWithGoogle } from '../auth';
import { pendingInvite } from '../invite';
import OpenOutside, { inApp } from './OpenOutside';
import ThemeToggle from './ThemeToggle';
import Privacy from './Privacy';

// 보여 주기용 책장. 저작권이 끝난 작품의 한 문장만 쓴다.
const SAMPLES = [
  { title: '운수 좋은 날', author: '현진건', color: '#44505c', ink: '#fff', w: 42, h: 168, line: '설렁탕을 사다 놓았는데 왜 먹지를 못하니, 왜 먹지를 못하니.' },
  { title: '날개', author: '이상', color: '#dcc3a4', ink: '#26292b', w: 36, h: 150, line: '날개야 다시 돋아라. 날자. 날자. 날자. 한 번만 더 날자꾸나.' },
  { title: '메밀꽃 필 무렵', author: '이효석', color: '#31504b', ink: '#fff', w: 50, h: 184, line: '산허리는 온통 메밀밭이어서 피기 시작한 꽃이 소금을 뿌린 듯이 흐뭇한 달빛에 숨이 막힐 지경이다.' },
  { title: '동백꽃', author: '김유정', color: '#b9674c', ink: '#fff', w: 38, h: 160, line: '알싸한, 그리고 향긋한 그 냄새에 나는 땅이 꺼지는 듯이 온 정신이 고만 아찔하였다.' },
  { title: '진달래꽃', author: '김소월', color: '#a9bccb', ink: '#26292b', w: 34, h: 174, line: '나 보기가 역겨워 가실 때에는 말없이 고이 보내 드리우리다.' },
  { title: '하늘과 바람과 별과 시', author: '윤동주', color: '#e8dbb2', ink: '#26292b', w: 46, h: 178, line: '별을 노래하는 마음으로 모든 죽어가는 것을 사랑해야지.' },
];

const FEATURES = [
  ['검색해서 꽂기', '제목, 작가, 출판사나 책 뒤의 번호로 찾으면 표지가 채워지고 책장에 들어갑니다.'],
  ['사진으로 문장 수집', '책을 찍은 사진에서 문장을 고르면 글자로 바꿔 줍니다.'],
  ['달력과 책말 결산', '언제 무슨 책을 읽었는지 달력에 남고, 한 해를 모아 돌아볼 수 있습니다.'],
  ['친구의 책장', '공개하기로 한 책만 보입니다. 새로 등록한 책은 나만 볼 수 있습니다.'],
];

export default function Landing() {
  const [picked, setPicked] = useState(2);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const book = SAMPLES[picked];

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
    <div className="landing">
      <header className="lhead">
        읽은 책장
        <ThemeToggle />
      </header>

      <main className="lhero">
        <div className="lintro">
          <h1>
            읽은 책이
            <br />
            책장에 남아요
          </h1>
          <p>한 권씩 꽂아 두고, 밑줄 긋고 싶던 문장을 옮겨 적는 나만의 서가입니다.</p>
        </div>

        <div className="ldemo">
          <div className="lshelf" role="group" aria-label="예시 책장. 책을 누르면 문장이 보입니다">
            {SAMPLES.map((b, i) => (
              <button
                key={b.title}
                className={`lspine ${i === picked ? 'on' : ''}`}
                style={{ background: b.color, color: b.ink, width: b.w, height: b.h }}
                onClick={() => setPicked(i)}
                aria-pressed={i === picked}
              >
                <span>{b.title}</span>
              </button>
            ))}
          </div>
          <figure className="lpage" key={book.title} aria-live="polite">
            <blockquote>
              <mark>{book.line}</mark>
            </blockquote>
            <figcaption>
              {book.author}, 「{book.title}」
            </figcaption>
          </figure>
          <p className="lhint">책등을 눌러 다른 문장을 펼쳐 보세요.</p>
        </div>

        <div className="lstart">
          {pendingInvite() && <p className="invited">함께 읽기 모임에 초대받았어요. 로그인하면 바로 모임으로 들어가요.</p>}
          {inApp ? <OpenOutside /> : (
          <button className="gbtn" onClick={go} disabled={busy}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
              <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            {busy ? '구글로 이동하는 중…' : 'Google로 시작하기'}
          </button>
          )}
          {err && <p className="warn" role="alert">{err}</p>}
        </div>
      </main>

      <dl className="lfeatures">
        {FEATURES.map(([t, d]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{d}</dd>
          </div>
        ))}
      </dl>

      <footer className="lfoot">
        <button className="link" onClick={() => setPrivacy(true)}>개인정보 처리방침</button>
      </footer>
      {privacy && <Privacy onClose={() => setPrivacy(false)} />}
    </div>
  );
}
