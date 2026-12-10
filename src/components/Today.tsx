import { useMemo, useState } from 'react';
import type { Reading } from '../types';
import { spineStyle, todayStr } from '../lib';

interface Props {
  items: Reading[];
  onOpen: (id: string) => void;
  onAdd: () => void;
  onShelf: () => void;
}

const DOW = ['일', '월', '화', '수', '목', '금', '토'];

// 날짜 글자를 숫자로 바꿔서, 같은 날에는 몇 번을 열어도 같은 문장이 나오게 한다
function seed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

export default function Today({ items, onOpen, onAdd, onShelf }: Props) {
  const all = useMemo(
    () => items.flatMap((r) => r.quotes.map((q) => ({ q, r }))).sort((a, b) => a.q.id.localeCompare(b.q.id)),
    [items],
  );
  const [skip, setSkip] = useState(0); // '다른 문장'을 누른 만큼 건너뛴다

  const now = new Date();
  const date = `${now.getMonth() + 1}월 ${now.getDate()}일 ${DOW[now.getDay()]}요일`;

  if (all.length === 0) {
    const noBooks = items.length === 0;
    return (
      <div className="empty">
        <p>아직 기록한 문장이 없어요.</p>
        <p className="muted">
          {noBooks ? '책을 등록하고 마음에 든 글귀를 적으면, 여기에 하루 한 문장씩 보여 드려요.' : '책장에서 책을 펼쳐 마음에 든 글귀를 적어 보세요.'}
        </p>
        <button className="primary" onClick={noBooks ? onAdd : onShelf}>
          {noBooks ? '첫 책 등록하기' : '책장으로 가기'}
        </button>
      </div>
    );
  }

  const { q, r } = all[(seed(todayStr()) + skip) % all.length];
  const long = q.text.length > 120;

  return (
    <section className="today">
      <h2>오늘의 한 문장</h2>
      <p className="tdate">{date}</p>

      <figure className="tcard" key={q.id}>
        <blockquote className={long ? 'long' : ''}>
          <mark>{q.text}</mark>
        </blockquote>
        {q.note && <p className="mynote">{q.note}</p>}
        <figcaption>
          <button className="tbook" onClick={() => onOpen(r.id)}>
            <span className="nthumb" style={{ background: spineStyle(r).color }}>
              {r.cover && <img src={r.cover} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
            </span>
            <span className="ninfo">
              <strong>{r.title}</strong>
              <span>
                {r.author}
                {q.page ? `, ${q.page}쪽` : ''}
              </span>
            </span>
          </button>
        </figcaption>
      </figure>

      <div className="tactions">
        {all.length > 1 && (
          <button className="ghost" onClick={() => setSkip((n) => n + 1)}>다른 문장</button>
        )}
        <button className="primary" onClick={() => onOpen(r.id)}>이 책 펼치기</button>
      </div>
    </section>
  );
}
