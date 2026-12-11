import { useEffect, useRef, useState } from 'react';
import type { Quote } from '../types';
import { Toggle } from './Toggles';

interface Props {
  quotes: Quote[];
  readOnly?: boolean;
  onDelete: (id: string) => void;
  onChange: (q: Quote) => void;
  shareable?: boolean; // 로그인 모드에서만 공개 토글
  bookPrivate?: boolean;
  onSwipeBack: () => void; // 첫 글귀에서 더 뒤로 넘기면 (휴대폰) 책 정보 쪽으로
}

// 글귀를 한 쪽에 하나씩 보여 주고, 책장을 넘기듯 앞뒤로 넘겨 읽는다.
export default function QuotePager({ quotes, readOnly, onDelete, onChange, shareable, bookPrivate, onSwipeBack }: Props) {
  const [editing, setEditing] = useState<string | null>(null); // 생각을 고치는 중인 글귀
  const [draft, setDraft] = useState('');
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<'next' | 'prev'>('next');
  const count = useRef(quotes.length);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // 새 글귀를 저장하면 그 쪽으로 넘어간다
  useEffect(() => {
    if (quotes.length > count.current) {
      setDir('next');
      setIndex(quotes.length - 1);
    }
    count.current = quotes.length;
  }, [quotes.length]);

  const i = Math.max(0, Math.min(index, quotes.length - 1));
  const q = quotes[i];

  const go = (n: number) => {
    if (n < 0 || n >= quotes.length) return;
    setDir(n > i ? 'next' : 'prev');
    setIndex(n);
  };

  return (
    <>
      <div
        className="pager"
        onTouchStart={(e) => {
          e.stopPropagation();
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          if (!touch.current) return;
          const dx = e.changedTouches[0].clientX - touch.current.x;
          const dy = e.changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx)) return;
          if (dx < 0) go(i + 1);
          else if (i > 0) go(i - 1);
          else onSwipeBack();
        }}
      >
        {!q ? (
          <p className="muted">아직 수집한 문장이 없습니다.</p>
        ) : (
          <article key={q.id} className={`qleaf ${dir}`}>
            <blockquote>{q.text}</blockquote>
            {editing === q.id ? (
              <div className="noteedit">
                <textarea
                  className="notein"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="이 문장을 읽고 든 생각"
                  rows={4}
                  maxLength={1000}
                  aria-label="내 생각"
                  autoFocus
                />
                <div>
                  <button className="link" onClick={() => setEditing(null)}>취소</button>
                  <button
                    className="link"
                    onClick={() => {
                      const v = draft.trim();
                      onChange({ ...q, note: v || undefined, notePublic: v ? q.notePublic : false });
                      setEditing(null);
                    }}
                  >
                    생각 저장
                  </button>
                </div>
              </div>
            ) : (
              q.note && <p className="mynote">{q.note}</p>
            )}
            <div className="qmeta">
              <span>{q.page ? `p.${q.page}` : ''}</span>
              {!readOnly && editing !== q.id && (
                <span className="qtools">
                  <button
                    className="link"
                    onClick={() => {
                      setDraft(q.note ?? '');
                      setEditing(q.id);
                    }}
                  >
                    {q.note ? '생각 고치기' : '생각 적기'}
                  </button>
                  <button className="link" onClick={() => confirm('이 문장을 삭제할까요?') && onDelete(q.id)}>
                    삭제
                  </button>
                </span>
              )}
            </div>
            {!readOnly && shareable && (
              <div className="toggles">
                <Toggle label="문장 공개" on={!!q.isPublic} onChange={(v) => onChange({ ...q, isPublic: v, notePublic: v && q.notePublic })} />
                {q.note && (
                  <Toggle label="생각 공개" on={!!q.isPublic && !!q.notePublic} onChange={(v) => onChange({ ...q, notePublic: v })} disabled={!q.isPublic} />
                )}
              </div>
            )}
            {!readOnly && shareable && q.isPublic && bookPrivate && <p className="pubhint">책이 비공개라 아직 나만 볼 수 있어요.</p>}
          </article>
        )}
      </div>
      {quotes.length > 1 && (
        <div className="turner">
          <button onClick={() => go(i - 1)} disabled={i === 0} aria-label="이전 문장">‹</button>
          <span aria-live="polite">{i + 1} / {quotes.length}</span>
          <button onClick={() => go(i + 1)} disabled={i === quotes.length - 1} aria-label="다음 문장">›</button>
        </div>
      )}
    </>
  );
}
