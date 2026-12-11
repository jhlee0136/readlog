import { useEffect, useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBack } from '../back';
import { fetchFollowList, setFollow, type Owner } from '../db';
import { Avatar } from './people';

export type FollowKind = 'followers' | 'following';

interface Props {
  myId: string;
  kind: FollowKind; // 처음 보여 줄 쪽
  onClose: () => void;
  onPerson: (o: Owner) => void;
  onChanged: () => void; // 팔로우를 바꾸면 둘러보기도 다시 읽게
}

/** 나를 팔로우하는 사람과 내가 팔로우하는 사람 */
export default function FollowList({ myId, kind: first, onClose, onPerson, onChanged }: Props) {
  useBack(true, onClose);
  const [kind, setKind] = useState(first);
  const [list, setList] = useState<Record<FollowKind, Owner[]> | null>(null);
  const [mine, setMine] = useState<string[]>([]); // 내가 지금 팔로우 중인 사람
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    fetchFollowList(myId)
      .then((r) => {
        setList(r);
        setMine(r.following.map((o) => o.id));
      })
      .catch((e) => {
        console.error(e);
        setErr('목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      });
  }, [myId]);

  const toggle = async (id: string) => {
    const on = !mine.includes(id);
    setBusy(id);
    setErr('');
    try {
      await setFollow(myId, id, on);
      setMine((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
      onChanged();
    } catch (e) {
      console.error(e);
      setErr('팔로우를 저장하지 못했어요.');
    } finally {
      setBusy('');
    }
  };

  const tab = (k: FollowKind, label: string) => (
    <button type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
      {label}
      {list && ` ${k === 'following' ? mine.length : list.followers.length}`}
    </button>
  );
  const people = list?.[kind] ?? [];
  const stop = (e: SyntheticEvent) => e.stopPropagation();

  return createPortal(
    <div className="overlay" onClick={(e) => { stop(e); onClose(); }}>
      <div className="dialog followlist" onClick={stop} role="dialog" aria-label="팔로워와 팔로잉">
        <div className="sections" role="group" aria-label="목록 종류">
          {tab('followers', '팔로워')}
          {tab('following', '팔로잉')}
        </div>
        {err && <p className="warn" role="alert">{err}</p>}
        <ul>
          {!list && !err && <li className="muted">불러오는 중…</li>}
          {list && people.length === 0 && (
            <li className="muted">{kind === 'followers' ? '아직 나를 팔로우하는 사람이 없어요.' : '아직 팔로우하는 사람이 없어요. 둘러보기에서 ID로 찾아 보세요.'}</li>
          )}
          {people.map((o) => (
            <li key={o.id}>
              <button type="button" className="who" onClick={() => onPerson(o)}>
                <Avatar o={o} />
                <span>
                  <strong>{o.name}</strong>
                  <span className="muted small">@{o.handle}</span>
                </span>
              </button>
              <button type="button" className={mine.includes(o.id) ? 'ghost sm' : 'primary sm'} disabled={busy === o.id} onClick={() => toggle(o.id)}>
                {mine.includes(o.id) ? '팔로우 중' : '팔로우'}
              </button>
            </li>
          ))}
        </ul>
        <div className="actions">
          <button type="button" className="link" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
