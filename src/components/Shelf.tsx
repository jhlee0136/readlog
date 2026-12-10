import { useState } from 'react';
import type { Reading } from '../types';
import { KDC_CLASSES, isDone, spineStyle, yearLabel, yearOf } from '../lib';
import Decor from './Decor';

interface Props {
  items: Reading[];
  onOpen: (id: string) => void;
  onAdd: () => void;
  readOnly?: boolean;
}

type Mode = 'time' | 'kdc';
const MODE_KEY = 'readlog.shelfMode';

interface Group {
  key: string;
  code: string; // 큰 제목
  name?: string; // 보조 제목
  books: Reading[];
}

function group(items: Reading[], mode: Mode): Group[] {
  if (mode === 'time') {
    // 읽은 순서: 연도별 선반, 안에서는 읽기 시작한 순서대로
    const years = [...new Set(items.map(yearOf))].sort((a, b) => b - a);
    return years.map((y) => ({
      key: String(y),
      code: yearLabel(y),
      books: items.filter((r) => yearOf(r) === y).sort((a, b) => a.startDate.localeCompare(b.startDate)),
    }));
  }
  // 분류별: 도서관처럼 KDC 주류 순서. 같은 분류 안에서는 읽은 순서
  const groups: Group[] = KDC_CLASSES.map((c) => ({
    key: c.code,
    code: c.code,
    name: c.name,
    books: items.filter((r) => r.kdc === c.code),
  }));
  groups.push({ key: 'none', code: '—', name: '미분류', books: items.filter((r) => !KDC_CLASSES.some((c) => c.code === r.kdc)) });
  return groups
    .filter((g) => g.books.length)
    .map((g) => ({ ...g, books: g.books.sort((a, b) => a.startDate.localeCompare(b.startDate)) }));
}

export default function Shelf({ items, onOpen, onAdd, readOnly }: Props) {
  const [mode, setModeState] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) === 'kdc' ? 'kdc' : 'time'));
  const setMode = (m: Mode) => {
    setModeState(m);
    localStorage.setItem(MODE_KEY, m);
  };
  // 한 번에 한 해의 책장만 보여 준다. '전체'는 분류별에서만 고를 수 있다
  const [picked, setPicked] = useState<number | 'all' | null>(null);
  const years = [...new Set(items.map(yearOf))].sort((a, b) => b - a);
  const year =
    picked === 'all' && mode === 'kdc' ? 'all'
    : typeof picked === 'number' && years.includes(picked) ? picked
    : years[0];
  const shown = year === 'all' ? items : items.filter((r) => yearOf(r) === year);

  if (items.length === 0 && readOnly) {
    return <div className="empty"><p>볼 수 있는 책이 아직 없어요.</p></div>;
  }

  if (items.length === 0) {
    return (
      <div className="empty">
        <p>아직 꽂힌 책이 없어요.</p>
        <p className="muted">제목이나 ISBN으로 찾으면 표지와 함께 책장에 꽂아드려요.</p>
        <button className="primary" onClick={onAdd}>첫 책 등록하기</button>
      </div>
    );
  }

  return (
    <>
      <div className="seg shelfseg" role="group" aria-label="책장 정리 방식">
        <button className={mode === 'time' ? 'on' : ''} onClick={() => setMode('time')}>읽은 순서</button>
        <button className={mode === 'kdc' ? 'on' : ''} onClick={() => setMode('kdc')}>분류별</button>
      </div>

      <div className="years" role="group" aria-label="연도 선택">
        {mode === 'kdc' && (
          <button className={year === 'all' ? 'on' : ''} aria-pressed={year === 'all'} onClick={() => setPicked('all')}>
            <b>전체</b>
            <small>{items.length}권</small>
          </button>
        )}
        {years.map((y) => (
          <button key={y} className={year === y ? 'on' : ''} aria-pressed={year === y} onClick={() => setPicked(y)}>
            <b>{yearLabel(y)}</b>
            <small>{items.filter((r) => yearOf(r) === y).length}권</small>
          </button>
        ))}
      </div>

      <div className="shelves">
        {group(shown, mode).map((g, gi) => {
          const pages = g.books.reduce((s, r) => s + (isDone(r) ? r.pages ?? 0 : 0), 0);
          return (
            <section key={g.key} className="year">
              <h2>
                <span className="yr">{g.code}</span>
                {g.name && <span className="gname">{g.name}</span>}
                <small>
                  {g.books.length}권{pages > 0 && `, ${pages.toLocaleString()}쪽`}
                </small>
              </h2>
              <div className="unit">
              <Decor n={gi} />
              <div className="row">
                {g.books.map((r) => {
                  const s = spineStyle(r);
                  return (
                    <span key={r.id} className="slot">
                    <button
                      className={`spine ${isDone(r) ? '' : 'reading'}`}
                      data-v={s.variant}
                      style={{ backgroundColor: s.color, color: s.ink, width: s.width, height: s.height }}
                      onClick={() => onOpen(r.id)}
                      title={`${r.title} — ${r.author}`}
                    >
                      <span className="t">{r.title}</span>
                      <span className="a">{r.author.split(',')[0]}</span>
                      {r.kdc && <span className="sticker">{r.kdc}</span>}
                      {!isDone(r) && <i className="ribbon" />}
                    </button>
                    </span>
                  );
                })}
              </div>
              <div className="board" />
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
