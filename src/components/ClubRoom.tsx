import { useCallback, useEffect, useState } from 'react';
import { KINDS, addPost, addReply, deletePost, deleteReply, fetchPosts, type Club, type Post, type PostKind } from '../clubs';
import { inviteUrl } from '../invite';
import { Avatar, ago } from './people';
import Comments from './Comments';
import ClubShelf, { type MyShelf } from './ClubShelf';
import { Toggle } from './Toggles';

interface Props {
  club: Club;
  myId: string;
  shelf: MyShelf;
  onBack: () => void;
  onMember: (on: boolean) => Promise<void>;
  onJoinPrivate: (password: string) => Promise<boolean>; // 비밀번호가 틀리면 false
  onDelete: () => Promise<void>;
}

export const periodOf = (c: Club) =>
  c.start && c.end ? `${c.start} ~ ${c.end}` : c.start ? `${c.start}부터` : c.end ? `${c.end}까지` : '';

function PostCard({ p, myId, isHost, isMember, onReply, onDeleteReply, onDelete }: {
  p: Post;
  myId: string;
  isHost: boolean;
  isMember: boolean;
  onReply: (body: string) => Promise<void>;
  onDeleteReply: (id: string) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const mine = p.author.id === myId;
  const hidden = p.spoiler && !mine && !revealed;

  return (
    <article className="post">
      <header>
        <Avatar o={p.author} />
        <span className="pwho">
          <strong>{mine ? '나' : p.author.name}</strong>
          <span className="muted small">{ago(p.at)}</span>
        </span>
        <span className={`pkind ${p.kind}`}>{KINDS.find((k) => k.value === p.kind)?.label}</span>
      </header>

      {hidden ? (
        <button className="spoiler" onClick={() => setRevealed(true)}>스포일러가 있는 글이에요. 눌러서 보기</button>
      ) : (
        <p className="pbody">{p.body}</p>
      )}

      <div className="pacts">
        <button onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          댓글{p.replies.length > 0 ? ` ${p.replies.length}` : ''}
        </button>
        {(mine || isHost) && (
          <button className="link" onClick={() => confirm('이 글을 삭제할까요? 댓글도 함께 지워져요.') && onDelete()}>삭제</button>
        )}
      </div>

      {open && (
        <Comments comments={p.replies} myId={myId} ownerIsMe={isHost} canWrite={isMember} onSend={onReply} onDelete={onDeleteReply} />
      )}
    </article>
  );
}

/** 모임 방: 소개 + 글(발제·질문·느낌) + 댓글 */
export default function ClubRoom({ club, myId, shelf, onBack, onMember, onJoinPrivate, onDelete }: Props) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState('');
  const [kind, setKind] = useState<PostKind>('topic');
  const [body, setBody] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const isHost = club.host.id === myId;
  const isMember = club.members.includes(myId);
  const period = periodOf(club);
  const locked = club.isPrivate && !isMember;
  const [password, setPassword] = useState('');
  const [joinMsg, setJoinMsg] = useState('');
  const [joining, setJoining] = useState(false);
  const [shared, setShared] = useState('');

  const join = async () => {
    if (!password.trim() || joining) return;
    setJoining(true);
    setJoinMsg('');
    try {
      if (!(await onJoinPrivate(password.trim()))) setJoinMsg('비밀번호가 맞지 않아요.');
    } catch (e) {
      console.error(e);
      setJoinMsg('참여하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    setJoining(false);
  };

  // 휴대폰은 공유 창(카카오톡, 문자 등), 안 되면 링크 복사
  const share = async () => {
    const url = inviteUrl(club.id);
    setShared('');
    if (navigator.share) {
      try {
        await navigator.share({ title: club.name, text: `'${club.name}' 모임에서 함께 읽어요.`, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // 공유 창을 그냥 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared(club.isPrivate ? '링크를 복사했어요. 비밀번호는 따로 알려 주세요.' : '링크를 복사했어요.');
    } catch {
      setShared(`이 주소를 복사해 보내 주세요: ${url}`);
    }
  };

  const load = useCallback(async () => {
    try {
      setPosts(await fetchPosts(club.id));
      setError('');
    } catch (e) {
      console.error(e);
      setError('글을 불러오지 못했어요.');
      setPosts((p) => p ?? []);
    }
  }, [club.id]);

  // 참여하면 비공개 모임의 글이 보이므로 다시 읽는다
  useEffect(() => {
    load();
  }, [load, isMember]);

  // 바꾼 뒤에는 다시 읽어 온다. 실패하면 알려 주고 false
  const run = async (job: () => Promise<void>, fail: string) => {
    try {
      await job();
      await load();
      return true;
    } catch (e) {
      console.error(e);
      setError(fail);
      return false;
    }
  };

  const submit = async () => {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    if (await run(() => addPost(myId, club.id, { kind, body: text, spoiler }), '글을 올리지 못했어요.')) {
      setBody('');
      setSpoiler(false);
    }
    setBusy(false);
  };

  return (
    <div className="room">
      <button className="link back" onClick={onBack}>← 모임 목록</button>

      <header className="roomhead">
        <span className="hcover">{club.cover && <img src={club.cover} alt="" referrerPolicy="no-referrer" />}</span>
        <div>
          <h2>{club.name}</h2>
          <p className="muted small">{club.title}{club.author && `, ${club.author}`}</p>
          <p className="muted small">
            {club.isPrivate && '비공개, '}{isHost ? '내가' : `${club.host.name}님이`} 만든 모임, {club.members.length}명 참여{period && `, ${period}`}
          </p>
        </div>
      </header>
      {club.intro && <p className="roomintro">{club.intro}</p>}

      <div className="roomacts">
        {isMember && <button className="ghost share" onClick={share}>링크 보내기</button>}
        {isHost ? (
          <button className="link danger" onClick={() => confirm('모임을 삭제할까요? 모든 글과 댓글이 함께 지워져요.') && onDelete()}>
            모임 삭제
          </button>
        ) : isMember ? (
          <button className="ghost" onClick={() => confirm('이 모임에서 나갈까요?') && onMember(false)}>참여 중</button>
        ) : club.isPrivate ? null : (
          <button className="primary" onClick={() => onMember(true)}>모임 참여하기</button>
        )}
      </div>
      {shared && <p className="muted small" role="status">{shared}</p>}

      {locked && (
        <form
          className="lockform"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <p>비공개 모임이에요. 비밀번호를 입력하면 참여해서 이야기를 볼 수 있어요.</p>
          <div className="inline">
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="참가 비밀번호" aria-label="참가 비밀번호" maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} />
            <button className="primary" disabled={!password.trim() || joining}>{joining ? '확인 중…' : '참여하기'}</button>
          </div>
          {joinMsg && <p className="warn" role="alert">{joinMsg}</p>}
        </form>
      )}

      {isMember && <ClubShelf club={club} shelf={shelf} />}

      {error && <p className="warn" role="alert">{error}</p>}

      {isMember ? (
        <form
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="vispick" role="group" aria-label="글 종류">
            {KINDS.map((k) => (
              <button key={k.value} type="button" aria-pressed={kind === k.value} onClick={() => setKind(k.value)}>{k.label}</button>
            ))}
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={KINDS.find((k) => k.value === kind)?.hint}
            maxLength={2000}
            rows={3}
            aria-label="글 쓰기"
          />
          <div className="composerow">
            <Toggle label="스포일러" on={spoiler} onChange={setSpoiler} />
            <button className="primary sm" disabled={!body.trim() || busy}>올리기</button>
          </div>
        </form>
      ) : (
        !locked && <p className="muted small">모임에 참여하면 글과 댓글을 쓸 수 있어요.</p>
      )}

      {!locked && posts === null && <p className="muted">불러오는 중…</p>}
      {!locked && posts?.length === 0 && !error && (
        <div className="empty slim"><p>아직 올라온 글이 없어요.</p><p className="muted small">첫 발제나 질문을 남겨 보세요.</p></div>
      )}
      {!locked && posts?.map((p) => (
        <PostCard
          key={p.id}
          p={p}
          myId={myId}
          isHost={isHost}
          isMember={isMember}
          onReply={async (text) => {
            // 실패하면 입력한 댓글이 남도록 오류를 넘긴다
            if (!(await run(() => addReply(myId, p.id, text), '댓글을 저장하지 못했어요.'))) throw new Error('reply');
          }}
          onDeleteReply={(id) => run(() => deleteReply(id), '댓글을 지우지 못했어요.')}
          onDelete={() => run(() => deletePost(p.id), '글을 지우지 못했어요.')}
        />
      ))}
    </div>
  );
}
