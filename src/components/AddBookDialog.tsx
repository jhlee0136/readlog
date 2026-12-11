import { useState } from 'react';
import type { Reading, Visibility } from '../types';
import { VisibilityPick } from './Toggles';
import { KDC_CLASSES, lookupIsbn, searchTitle, todayStr, uid, type BookHit } from '../lib';

interface Props {
  initialStart?: string;
  initialEnd?: string;
  onCancel: () => void;
  onSave: (r: Reading) => void;
  showVisibility?: boolean;
}

export default function AddBookDialog({ initialStart, initialEnd, onCancel, onSave, showVisibility }: Props) {
  const [query, setQuery] = useState(''); // 제목 또는 ISBN
  const [picked, setPicked] = useState(''); // 검색 결과에서 고른 책의 ISBN
  const [hits, setHits] = useState<BookHit[] | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [start, setStart] = useState(initialStart ?? '');
  const [end, setEnd] = useState(initialEnd ?? '');
  const [status, setStatus] = useState<'idle' | 'loading' | 'not_found' | 'no_key' | 'error'>('idle');
  const [cover, setCover] = useState('');
  const [kdc, setKdc] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [coverOk, setCoverOk] = useState(true);

  // 숫자(와 -)로만 된 10·13자리는 ISBN, 나머지는 제목으로 본다
  const digits = /^[\d\s-]+x?$/i.test(query.trim()) ? query.replace(/[^0-9X]/gi, '') : '';
  const typedIsbn = digits.length === 13 || digits.length === 10 ? digits : '';
  const isbn = typedIsbn || picked;

  const fill = async (code: string, hit?: BookHit) => {
    setStatus('loading');
    setCoverOk(true);
    const r = await lookupIsbn(code);
    if (r.ok) {
      setTitle(r.book.title);
      setAuthor(r.book.author);
      setPages(r.book.pages ? String(r.book.pages) : '');
      setCover(r.book.cover);
      setKdc(r.book.kdc);
      setStatus('idle');
    } else if (hit) {
      setStatus('idle'); // 목록에서 이미 채운 정보를 그대로 쓴다
    } else {
      setCover('');
      setStatus(r.reason);
    }
  };

  const find = async () => {
    if (!query.trim() || status === 'loading') return;
    setHits(null);
    if (typedIsbn) return fill(typedIsbn);
    setStatus('loading');
    const r = await searchTitle(query.trim());
    if (!r.ok) return setStatus(r.reason);
    setHits(r.items);
    setStatus('idle');
  };

  const choose = (h: BookHit) => {
    setHits(null);
    setPicked(h.isbn);
    setTitle(h.title);
    setAuthor(h.author);
    setPages('');
    setKdc('');
    setCover(h.cover);
    fill(h.isbn, h);
  };

  const canSave = isbn && title.trim() && (!start || !end || end >= start);

  return (
    <div className="overlay" onClick={onCancel}>
      <form
        className="dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSave) return;
          onSave({
            id: uid(),
            isbn,
            title: title.trim(),
            author: author.trim(),
            pages: pages ? Number(pages) : null,
            cover,
            kdc: kdc || undefined,
            visibility: showVisibility ? visibility : undefined,
            startDate: start,
            endDate: end || undefined,
            quotes: [],
          });
        }}
      >
        <h2>책 등록</h2>

        <label>
          책 제목 또는 ISBN
          <div className="inline">
            <input
              autoFocus
              value={query}
              onChange={(e) => { setQuery(e.target.value); setStatus('idle'); }}
              onKeyDown={(e) => {
                // Enter 는 저장이 아니라 검색. 한글 조합 중의 Enter 는 넘긴다
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
                find();
              }}
              placeholder="예: 소년이 온다"
              enterKeyHint="search"
            />
            <button type="button" className="ghost" disabled={!query.trim() || status === 'loading'} onClick={find}>
              {status === 'loading' ? '찾는 중…' : '찾기'}
            </button>
          </div>
        </label>

        {hits && hits.length === 0 && <p className="warn">검색 결과가 없어요. 제목을 짧게 줄여 보거나 ISBN으로 찾아 보세요.</p>}
        {hits && hits.length > 0 && (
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

        <div className="preview">
          <div className="thumb">
            {cover && coverOk ? <img src={cover} alt="" onError={() => setCoverOk(false)} /> : <span>표지</span>}
          </div>
          <div className="fields">
            {status === 'not_found' && <p className="warn">책 정보를 찾지 못했어요. 직접 입력해 주세요.</p>}
            {status === 'no_key' && <p className="warn">도서 API 키가 설정되지 않았어요. 직접 입력해 주세요.</p>}
            {status === 'error' && <p className="warn">조회 중 문제가 생겼어요. 잠시 후 다시 시도하거나 직접 입력해 주세요.</p>}
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" />
            <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="저자" />
            <input value={pages} onChange={(e) => setPages(e.target.value)} placeholder="쪽수" type="number" min={1} />
            <select value={kdc} onChange={(e) => setKdc(e.target.value)} aria-label="분류">
              <option value="">분류 선택 (KDC)</option>
              {KDC_CLASSES.map((c) => (
                <option key={c.code} value={c.code}>{c.code} {c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="inline two">
          <label>
            읽기 시작한 날 (선택)
            <input type="date" value={start} max={end || undefined} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            다 읽은 날 (선택)
            <input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
        <div className="datehelp">
          <p>
            {!start && !end
              ? '날짜를 비워 두면 예전에 읽은 책으로 꽂혀요. 달력에는 보이지 않아요.'
              : start && !end
                ? '다 읽은 날을 비워 두면 읽는 중으로 꽂혀요.'
                : !start
                  ? '다 읽은 날 하루만 달력에 보여요.'
                  : '이 기간이 달력에 보여요.'}
          </p>
          {!start && !end ? (
            <button type="button" onClick={() => setStart(todayStr())}>오늘부터 읽기</button>
          ) : (
            // 아이폰은 날짜 칸을 누르기만 해도 오늘이 들어가서, 한 번에 비우는 버튼이 필요하다
            <button type="button" onClick={() => { setStart(''); setEnd(''); }}>날짜 지우기</button>
          )}
        </div>

        {showVisibility && (
          <div className="visfield">
            <span>책 공개</span>
            <VisibilityPick value={visibility} onChange={setVisibility} />
          </div>
        )}

        <div className="actions">
          <button type="button" className="link" onClick={onCancel}>취소</button>
          <button type="submit" className="primary" disabled={!canSave}>책장에 꽂기</button>
        </div>
      </form>
    </div>
  );
}
