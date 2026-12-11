import type { Reading } from '../types';
import { diffDays, isDone, spineStyle, todayStr } from '../lib';
import ReadingGoal from './ReadingGoal';

interface Props {
  items: Reading[];
  onOpen: (id: string) => void;
  uid: string | null;
}

export default function Summary({ items, onOpen, uid }: Props) {
  const today = todayStr();
  const year = today.slice(0, 4);

  const done = items.filter((r) => r.endDate?.startsWith(year));
  const pages = done.reduce((s, r) => s + (r.pages ?? 0), 0);
  const quotes = items.reduce((s, r) => s + r.quotes.filter((q) => q.createdAt.startsWith(year)).length, 0);
  const rated = done.filter((r) => r.rating);
  const avg = rated.length ? (rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length).toFixed(1) : '–';
  const reading = items.filter((r) => !isDone(r));

  return (
    <section className="summary">
      <div className="hello">
        <h2>
          {done.length > 0 ? <>올해 {done.length}권을 읽었어요.</> : <>올해의 첫 책을 기다리고 있어요.</>}
        </h2>
        {done.length > 0 && (
          <p className="sumline">
            {pages > 0 && <>{pages.toLocaleString()}쪽을 읽었고, </>}
            문장 {quotes}개를 수집했습니다.
            {rated.length > 0 && <> 별점은 평균 {avg}점입니다.</>}
          </p>
        )}
      </div>

      <ReadingGoal uid={uid} year={year} done={done.length} />

      <div className="nowreading">
        <h3 className="nowh">지금 읽는 중</h3>
        {reading.length === 0 && <p className="muted small">읽고 있는 책이 없습니다.</p>}
        {reading.slice(0, 2).map((r) => (
          <button key={r.id} className="nowcard" onClick={() => onOpen(r.id)}>
            <span className="nthumb" style={{ background: spineStyle(r).color }}>
              {r.cover && <img src={r.cover} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
            </span>
            <span className="ninfo">
              <strong>{r.title}</strong>
              <span>{r.author}</span>
              <em>{diffDays(r.startDate, today) + 1}일째, 수집한 문장 {r.quotes.length}개</em>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
