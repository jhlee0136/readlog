import { useEffect, useRef, useState } from 'react';
import type { Quote } from '../types';

interface Props {
  quotes: Quote[];
  readOnly?: boolean;
  onDelete: (id: string) => void;
  onSwipeBack: () => void; // 첫 글귀에서 더 뒤로 넘기면 (휴대폰) 책 정보 쪽으로
}

// 글귀를 한 쪽에 하나씩 보여 주고, 책장을 넘기듯 앞뒤로 넘겨 읽는다.
export default function QuotePager({ quotes, readOnly, onDelete, onSwipeBack }: Props) {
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
          <p className="muted">아직 남긴 글귀가 없습니다.</p>
        ) : (
          <article key={q.id} className={`qleaf ${dir}`}>
            <blockquote>{q.text}</blockquote>
            <div className="qmeta">
              <span>{q.page ? `p.${q.page}` : ''}</span>
              {!readOnly && (
                <button className="link" onClick={() => onDelete(q.id)}>
                  삭제
                </button>
              )}
            </div>
          </article>
        )}
      </div>
      {quotes.length > 1 && (
        <div className="turner">
          <button onClick={() => go(i - 1)} disabled={i === 0} aria-label="이전 글귀">‹</button>
          <span aria-live="polite">{i + 1} / {quotes.length}</span>
          <button onClick={() => go(i + 1)} disabled={i === quotes.length - 1} aria-label="다음 글귀">›</button>
        </div>
      )}
    </>
  );
}
