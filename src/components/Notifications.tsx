import { useEffect, useState } from 'react';
import { notiText, type Noti, type useNotifications } from '../notifications';
import { Avatar, ago } from './people';
import PushSetting from './PushSetting';

interface Props {
  noti: ReturnType<typeof useNotifications>;
  onOpen: (n: Noti) => void;
}

/** 알림 목록. 열면 모두 읽음이 되고, 방금까지 안 읽었던 것은 표시해 둔다 */
export default function Notifications({ noti, onOpen }: Props) {
  const { items, ready, error, load, markAllRead } = noti;
  const [fresh, setFresh] = useState<string[]>([]);

  // 새로 읽어 온 다음에 읽음 처리를 한다. 겹치면 늦게 온 목록이 다시 '안 읽음'으로 되돌린다
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    load().then(() => setLoaded(true));
  }, [load]);

  const unread = items.filter((n) => !n.read).map((n) => n.id).join();
  useEffect(() => {
    if (!loaded || !unread) return;
    setFresh((p) => [...p, ...unread.split(',')]);
    markAllRead();
  }, [loaded, unread, markAllRead]);

  return (
    <div className="notis">
      <h2 className="exh">알림</h2>
      <PushSetting />
      {error && <p className="warn" role="alert">{error}</p>}
      {!ready && <p className="muted">불러오는 중…</p>}
      {ready && !error && items.length === 0 && (
        <div className="empty slim">
          <p>아직 알림이 없어요.</p>
          <p className="muted small">댓글, 좋아요, 모임 소식이 여기에 모여요.</p>
        </div>
      )}
      {items.map((n) => (
        <button key={n.id} className={`noti ${!n.read || fresh.includes(n.id) ? 'new' : ''}`} onClick={() => onOpen(n)}>
          <Avatar o={n.actor} />
          <span>
            <span className="ntext">{notiText(n)}</span>
            <span className="muted small">{ago(n.at)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
