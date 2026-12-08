import { useState } from 'react';
import type { Reading, Visibility } from '../types';
import { KDC_CLASSES, VISIBILITY, lookupIsbn, todayStr, uid } from '../lib';

interface Props {
  initialStart?: string;
  initialEnd?: string;
  onCancel: () => void;
  onSave: (r: Reading) => void;
  showVisibility?: boolean;
}

export default function AddBookDialog({ initialStart, initialEnd, onCancel, onSave, showVisibility }: Props) {
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [start, setStart] = useState(initialStart ?? todayStr());
  const [end, setEnd] = useState(initialEnd ?? '');
  const [status, setStatus] = useState<'idle' | 'loading' | 'not_found' | 'no_key' | 'error'>('idle');
  const [cover, setCover] = useState('');
  const [kdc, setKdc] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [coverOk, setCoverOk] = useState(true);

  const clean = isbn.replace(/[^0-9X]/gi, '');
  const validIsbn = clean.length === 13 || clean.length === 10;

  const find = async () => {
    if (!validIsbn) return;
    setStatus('loading');
    setCoverOk(true);
    const r = await lookupIsbn(clean);
    if (r.ok) {
      setTitle(r.book.title);
      setAuthor(r.book.author);
      setPages(r.book.pages ? String(r.book.pages) : '');
      setCover(r.book.cover);
      setKdc(r.book.kdc);
      setStatus('idle');
    } else {
      setCover('');
      setStatus(r.reason);
    }
  };

  const canSave = validIsbn && title.trim() && start && (!end || end >= start);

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
            isbn: clean,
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
          ISBN (13자리)
          <div className="inline">
            <input
              autoFocus
              value={isbn}
              onChange={(e) => { setIsbn(e.target.value); setStatus('idle'); }}
              placeholder="9788936434267"
              inputMode="numeric"
            />
            <button type="button" className="ghost" disabled={!validIsbn || status === 'loading'} onClick={find}>
              {status === 'loading' ? '찾는 중…' : '찾기'}
            </button>
          </div>
        </label>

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
            읽기 시작한 날
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            다 읽은 날 (읽는 중이면 비워두기)
            <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>

        {showVisibility && (
          <label>
            공개 범위
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>
              {VISIBILITY.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </select>
          </label>
        )}

        <div className="actions">
          <button type="button" className="link" onClick={onCancel}>취소</button>
          <button type="submit" className="primary" disabled={!canSave}>책장에 꽂기</button>
        </div>
      </form>
    </div>
  );
}
