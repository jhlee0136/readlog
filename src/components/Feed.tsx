import { useState } from 'react';
import type { Comment, FeedItem, Owner } from '../db';
import { spineStyle } from '../lib';

interface Props {
  items: FeedItem[];
  followingCount: number;
  loading: boolean;
  error: string;
  myId: string;
  onLike: (readingId: string) => void;
  onComment: (readingId: string, body: string) => Promise<void> | void;
  onDeleteComment: (readingId: string, commentId: string) => void;
  onOpenBook: (readingId: string, mine: boolean) => void;
  onExplore: () => void;
}

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  return iso.slice(0, 10);
}

function Avatar({ o }: { o: Pick<Owner, 'name' | 'avatar'> }) {
  return <span className="avatar">{o.avatar ? <img src={o.avatar} alt="" referrerPolicy="no-referrer" /> : o.name[0]}</span>;
}

function Stars({ v }: { v: number }) {
  const full = Math.floor(v);
  return (
    <span className="fstars" aria-label={`별점 ${v}점`}>
      {'★'.repeat(full)}
      {v - full >= 0.5 ? '½' : ''}
    </span>
  );
}

function Card({ it, myId, onLike, onComment, onDeleteComment, onOpenBook }: { it: FeedItem } & Omit<Props, 'items' | 'followingCount' | 'loading' | 'error' | 'onExplore'>) {
  const [show, setShow] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const r = it.reading;
  const done = !!r.endDate;
  const quote = r.quotes[0];
  const s = spineStyle(r);

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await onComment(r.id, body);
      setText('');
    } finally {
      setBusy(false);
    }
  };

  const canDelete = (c: Comment) => c.author.id === myId || it.mine;

  return (
    <article className="fcard">
      <header className="fhead">
        <Avatar o={it.owner} />
        <div className="fwho">
          <strong>{it.mine ? '나' : it.owner.name}</strong>
          {!it.mine && <span className="muted small">@{it.owner.handle}</span>}
        </div>
        <span className="muted small">{ago(it.at)}</span>
      </header>

      <button className="fbook" onClick={() => onOpenBook(r.id, it.mine)} aria-label={`${r.title} 열어 보기`}>
        {r.cover ? (
          <img className="fcover" src={r.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <span className="fcover blank" style={{ background: s.color, color: s.ink }}>{r.title.slice(0, 8)}</span>
        )}
        <span className="finfo">
          <span className="fstate">{done ? '다 읽었어요' : '읽는 중'}</span>
          <strong className="ftitle">{r.title}</strong>
          <span className="muted small">{r.author}</span>
          {r.rating ? <Stars v={r.rating} /> : null}
        </span>
      </button>

      {r.review && <p className="freview">{r.review}</p>}
      {quote && (
        <blockquote className="fquote">
          {quote.text}
          {quote.page ? <cite> p.{quote.page}</cite> : null}
        </blockquote>
      )}

      <div className="factions">
        <button className={`fbtn ${it.liked ? 'on' : ''}`} onClick={() => onLike(r.id)} aria-pressed={it.liked}>
          <span aria-hidden="true">{it.liked ? '♥' : '♡'}</span> 좋아요 {it.likes > 0 && <b>{it.likes}</b>}
        </button>
        <button className={`fbtn ${show ? 'on' : ''}`} onClick={() => setShow((v) => !v)} aria-expanded={show}>
          <span aria-hidden="true">✎</span> 댓글 {it.comments.length > 0 && <b>{it.comments.length}</b>}
        </button>
      </div>

      {show && (
        <div className="fcomments">
          {it.comments.length === 0 && <p className="muted small">첫 댓글을 남겨 보세요.</p>}
          {it.comments.map((c) => (
            <div key={c.id} className="fc">
              <Avatar o={c.author} />
              <div className="fcbody">
                <p>
                  <strong>{c.author.id === myId ? '나' : c.author.name}</strong> {c.body}
                </p>
                <span className="muted small">
                  {ago(c.createdAt)}
                  {canDelete(c) && (
                    <>
                      {' · '}
                      <button className="link" onClick={() => onDeleteComment(r.id, c.id)}>삭제</button>
                    </>
                  )}
                </span>
              </div>
            </div>
          ))}
          <form
            className="fform"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="댓글 남기기"
              aria-label="댓글 입력"
            />
            <button className="primary sm" disabled={!text.trim() || busy}>등록</button>
          </form>
        </div>
      )}
    </article>
  );
}

export default function Feed({ items, followingCount, loading, error, myId, onLike, onComment, onDeleteComment, onOpenBook, onExplore }: Props) {
  return (
    <div className="feed">
      <p className="eyebrow">피드</p>
      <h2 className="exh">팔로우한 사람들의 최근 독서</h2>
      {error && <p className="warn">{error}</p>}
      {loading && items.length === 0 && <p className="muted">불러오는 중…</p>}
      {!loading && items.length === 0 && !error && (
        <div className="empty slim">
          <p>{followingCount === 0 ? '아직 팔로우한 사람이 없어요.' : '아직 올라온 소식이 없어요.'}</p>
          <p className="muted small">둘러보기에서 친구를 찾아 팔로우하면, 공개한 책이 여기에 모여요.</p>
          <button className="primary" onClick={onExplore}>둘러보기로 가기</button>
        </div>
      )}
      <div className="flist">
        {items.map((it) => (
          <Card
            key={it.reading.id}
            it={it}
            myId={myId}
            onLike={onLike}
            onComment={onComment}
            onDeleteComment={onDeleteComment}
            onOpenBook={onOpenBook}
          />
        ))}
      </div>
    </div>
  );
}
