import type { Reading } from '../types';
import { diffDays, spineStyle, todayStr } from '../lib';

interface Props {
  items: Reading[];
  onOpen: (id: string) => void;
}

export default function Summary({ items, onOpen }: Props) {
  const today = todayStr();
  const year = today.slice(0, 4);

  const done = items.filter((r) => r.endDate?.startsWith(year));
  const pages = done.reduce((s, r) => s + (r.pages ?? 0), 0);
  const quotes = items.reduce((s, r) => s + r.quotes.filter((q) => q.createdAt.startsWith(year)).length, 0);
  const rated = done.filter((r) => r.rating);
  const avg = rated.length ? (rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length).toFixed(1) : '–';
  const reading = items.filter((r) => !r.endDate);

  const stats = [
    { n: done.length, u: '권', l: '읽은 책' },
    { n: pages.toLocaleString(), u: '쪽', l: '읽은 분량' },
    { n: quotes, u: '개', l: '남긴 글귀' },
    { n: avg, u: '★', l: '평균 별점' },
  ];

  return (
    <section className="summary">
      <div className="hello">
        <p className="eyebrow">{year}</p>
        <h2>
          {done.length > 0 ? (
            <>올해 <em>{done.length}권</em>을 읽었어요.</>
          ) : (
            <>올해의 첫 책을 기다리고 있어요.</>
          )}
        </h2>
        <div className="stats">
          {stats.map((s) => (
            <div key={s.l} className="stat">
              <strong>{s.n}<small>{s.u}</small></strong>
              <span>{s.l}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="nowreading">
        <p className="eyebrow">지금 읽는 중</p>
        {reading.length === 0 && <p className="muted small">읽고 있는 책이 없어요.</p>}
        {reading.slice(0, 2).map((r) => (
          <button key={r.id} className="nowcard" onClick={() => onOpen(r.id)}>
            <span className="nthumb" style={{ background: spineStyle(r).color }}>
              {r.cover && <img src={r.cover} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
            </span>
            <span className="ninfo">
              <strong>{r.title}</strong>
              <span>{r.author}</span>
              <em>{diffDays(r.startDate, today) + 1}일째 · {r.quotes.length}개의 글귀</em>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
