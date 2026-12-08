import { useEffect, useMemo, useState } from 'react';
import type { Reader } from '../community';
import type { Owner } from '../db';
import { spineStyle } from '../lib';
import Shelf from './Shelf';

interface Props {
  readers: Reader[];
  following: string[];
  loading: boolean;
  error: string;
  onToggleFollow: (id: string) => void;
  search: (q: string) => Promise<Owner[]>;
  viewing: string | null;
  onView: (id: string | null) => void;
  onOpenBook: (id: string) => void;
}

const thisYear = String(new Date().getFullYear());

function Avatar({ r, big }: { r: Pick<Owner, 'name' | 'avatar'>; big?: boolean }) {
  return (
    <span className={`avatar ${big ? 'big' : ''}`}>
      {r.avatar ? <img src={r.avatar} alt="" referrerPolicy="no-referrer" /> : r.name[0]}
    </span>
  );
}

export default function Explore({ readers, following, loading, error, onToggleFollow, search, viewing, onView, onOpenBook }: Props) {
  const [only, setOnly] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Owner[]>([]);
  const [searching, setSearching] = useState(false);
  const [known, setKnown] = useState<Record<string, Owner>>({}); // 검색으로 찾은 사람(책이 없어도 볼 수 있게 보관)

  const term = q.trim();
  useEffect(() => {
    if (!term) {
      setResults([]);
      return;
    }
    setSearching(true);
    let live = true;
    const t = setTimeout(async () => {
      try {
        const r = await search(term);
        if (!live) return;
        setResults(r);
        setKnown((k) => ({ ...k, ...Object.fromEntries(r.map((o) => [o.id, o])) }));
      } catch (e) {
        console.error(e);
      } finally {
        if (live) setSearching(false);
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term, search]);

  const byId = useMemo(() => new Map(readers.map((r) => [r.id, r])), [readers]);
  const toReader = (o: Owner): Reader => byId.get(o.id) ?? { ...o, items: [] };

  const reader = viewing ? byId.get(viewing) ?? (known[viewing] ? { ...known[viewing], items: [] } : undefined) : undefined;

  if (reader) {
    const done = reader.items.filter((r) => r.endDate).length;
    const quotes = reader.items.reduce((s, r) => s + r.quotes.length, 0);
    const isF = following.includes(reader.id);
    return (
      <div>
        <button className="link back" onClick={() => onView(null)}>← 둘러보기</button>
        <header className="rhead">
          <Avatar r={reader} big />
          <div className="rtext">
            <h2>{reader.name}의 책장 <small>@{reader.handle}</small></h2>
            {reader.bio && <p>{reader.bio}</p>}
            <p className="muted small">공개된 책 {reader.items.length}권 · 읽은 책 {done}권 · 글귀 {quotes}개</p>
          </div>
          <button className={isF ? 'ghost' : 'primary'} onClick={() => onToggleFollow(reader.id)}>
            {isF ? '팔로우 중' : '팔로우'}
          </button>
        </header>
        {reader.items.length === 0 && !isF && (
          <p className="muted small">공개된 책이 아직 없어요. 팔로우하면 "팔로워에게 공개"한 책도 볼 수 있어요.</p>
        )}
        <Shelf items={reader.items} onOpen={onOpenBook} onAdd={() => {}} readOnly />
      </div>
    );
  }

  const searchMode = term.length > 0;
  const base = only ? readers.filter((r) => following.includes(r.id)) : readers;
  const list = searchMode ? results.map(toReader) : base;

  return (
    <div>
      <p className="eyebrow">둘러보기</p>
      <h2 className="exh">다른 사람의 책장을 구경해 보세요.</h2>

      <div className="exbar">
        <div className="search">
          <span aria-hidden="true">@</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ID 또는 이름으로 찾기"
            aria-label="사람 검색"
            autoCapitalize="off"
            spellCheck={false}
          />
          {q && <button className="link" onClick={() => setQ('')} aria-label="검색어 지우기">지우기</button>}
        </div>
        {!searchMode && (
          <div className="seg nomargin" role="group" aria-label="보기 범위">
            <button className={!only ? 'on' : ''} onClick={() => setOnly(false)}>전체</button>
            <button className={only ? 'on' : ''} onClick={() => setOnly(true)}>팔로잉</button>
          </div>
        )}
      </div>

      {error && <p className="warn">{error}</p>}
      {searchMode && <p className="muted small">{searching ? '찾는 중…' : `"${term}" 검색 결과 ${list.length}명`}</p>}
      {!searchMode && loading && readers.length === 0 && <p className="muted">불러오는 중…</p>}
      {!searchMode && !loading && list.length === 0 && (
        <div className="empty slim">
          <p>{only ? '팔로우한 사람의 공개 책장이 아직 없어요.' : '아직 공개된 책장이 없어요.'}</p>
          <p className="muted small">위 검색창에서 친구의 ID로 찾아보거나, 내 책의 공개 범위를 "전체 공개"로 바꿔 보세요.</p>
        </div>
      )}
      {searchMode && !searching && list.length === 0 && (
        <div className="empty slim"><p>일치하는 사람이 없어요.</p></div>
      )}

      <div className="readers">
        {list.map((r) => {
          const isF = following.includes(r.id);
          const year = r.items.filter((x) => x.endDate?.startsWith(thisYear)).length;
          return (
            <article key={r.id} className="rcard">
              <div className="rtop">
                <Avatar r={r} />
                <div className="rname">
                  <strong>{r.name}</strong>
                  <span className="muted small">@{r.handle}</span>
                </div>
                <button className={isF ? 'ghost sm' : 'primary sm'} onClick={() => onToggleFollow(r.id)}>
                  {isF ? '팔로우 중' : '팔로우'}
                </button>
              </div>
              {r.bio && <p className="rbio">{r.bio}</p>}
              <button className="mini" onClick={() => onView(r.id)} aria-label={`${r.name}의 책장 보기`}>
                <span className="minirow">
                  {r.items.length === 0 && <span className="muted small nobooks">공개된 책이 아직 없어요</span>}
                  {r.items.slice(0, 10).map((b) => {
                    const s = spineStyle(b);
                    return (
                      <i
                        key={b.id}
                        style={{ background: s.color, width: Math.round(s.width / 4) + 4, height: 38 + (s.height - 170) / 2 }}
                      />
                    );
                  })}
                </span>
                <span className="miniboard" />
              </button>
              <div className="rfoot">
                <span>공개 {r.items.length}권 · 올해 <b>{year}권</b></span>
                <button className="link" onClick={() => onView(r.id)}>책장 보기 →</button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
