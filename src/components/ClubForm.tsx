import { useState } from 'react';
import type { NewClub } from '../clubs';
import { lookupIsbn, searchTitle, type BookHit } from '../lib';

interface Props {
  onCancel: () => void;
  onCreate: (v: NewClub) => Promise<void>;
}

type Picked = Pick<BookHit, 'isbn' | 'title' | 'author' | 'cover'>;

/** 새 모임: 책 고르기 → 이름·소개·기간 */
export default function ClubForm({ onCancel, onCreate }: Props) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<BookHit[] | null>(null);
  const [book, setBook] = useState<Picked | null>(null);
  const [name, setName] = useState('');
  const [intro, setIntro] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [isPrivate, setPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const choose = (b: Picked) => {
    setBook(b);
    setHits(null);
    setMsg('');
    setName((n) => n || `${b.title} 함께 읽기`.slice(0, 40));
  };

  const find = async () => {
    const q = query.trim();
    if (!q || busy) return;
    setBusy(true);
    setMsg('');
    setHits(null);
    const digits = /^[\d\s-]+x?$/i.test(q) ? q.replace(/[^0-9X]/gi, '') : '';
    if (digits.length === 10 || digits.length === 13) {
      const r = await lookupIsbn(digits);
      if (r.ok) choose({ isbn: digits, title: r.book.title, author: r.book.author, cover: r.book.cover });
      else setMsg('책 정보를 찾지 못했어요. 제목으로 찾아 보세요.');
    } else {
      const r = await searchTitle(q);
      if (!r.ok) setMsg('검색 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
      else if (r.items.length === 0) setMsg('검색 결과가 없어요. 제목을 짧게 줄여 보세요.');
      else setHits(r.items);
    }
    setBusy(false);
  };

  const passwordOk = !isPrivate || password.trim().length >= 4;
  const canSave = !!book && !!name.trim() && (!start || !end || end >= start) && passwordOk && !busy;

  return (
    <div className="overlay" onClick={onCancel}>
      <form
        className="dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!canSave) return;
          setBusy(true);
          try {
            await onCreate({ ...book, name: name.trim(), intro: intro.trim(), start, end, isPrivate, password: password.trim() });
          } catch (err) {
            console.error(err);
            setMsg('모임을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
            setBusy(false);
          }
        }}
      >
        <h2>함께 읽기 모임 만들기</h2>

        <label>
          함께 읽을 책 (제목 또는 ISBN)
          <div className="inline">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
                find();
              }}
              placeholder="예: 소년이 온다"
              enterKeyHint="search"
            />
            <button type="button" className="ghost" disabled={!query.trim() || busy} onClick={find}>찾기</button>
          </div>
        </label>

        {msg && <p className="warn" role="alert">{msg}</p>}
        {hits && (
          <ul className="hits" aria-label="검색 결과. 책을 골라 주세요">
            {hits.map((h) => (
              <li key={h.isbn}>
                <button type="button" onClick={() => choose(h)}>
                  <span className="hcover">{h.cover && <img src={h.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />}</span>
                  <span className="htext">
                    <strong>{h.title}</strong>
                    <span>{[h.author, h.publisher, h.year].filter(Boolean).join(', ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {book && !hits && (
          <div className="clubbook">
            <span className="hcover">{book.cover && <img src={book.cover} alt="" referrerPolicy="no-referrer" />}</span>
            <span className="htext">
              <strong>{book.title}</strong>
              <span>{book.author}</span>
            </span>
          </div>
        )}

        <label>
          모임 이름
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </label>
        <label>
          소개 (선택)
          <textarea value={intro} onChange={(e) => setIntro(e.target.value)} maxLength={500} rows={3} placeholder="어떻게 함께 읽을지 적어 주세요" />
        </label>
        <div className="inline two">
          <label>
            시작하는 날 (선택)
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            마치는 날 (선택)
            <input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>

        <div className="visfield">
          <span>참여 방식</span>
          <div className="vispick" role="group" aria-label="참여 방식">
            <button type="button" aria-pressed={!isPrivate} onClick={() => setPrivate(false)}>오픈 모임</button>
            <button type="button" aria-pressed={isPrivate} onClick={() => setPrivate(true)}>비공개 모임</button>
          </div>
        </div>
        {isPrivate ? (
          <label>
            참가 비밀번호 (4자 이상)
            <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </label>
        ) : (
          <p className="muted small">누구나 참여하고 글을 볼 수 있어요.</p>
        )}

        <div className="actions">
          <button type="button" className="link" onClick={onCancel}>취소</button>
          <button type="submit" className="primary" disabled={!canSave}>모임 만들기</button>
        </div>
      </form>
    </div>
  );
}
