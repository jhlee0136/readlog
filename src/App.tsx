import { useEffect, useState } from 'react';
import { useReadings } from './store';
import { useExplore } from './community';
import { useFeed } from './feed';
import { useProfile } from './profile';
import { fetchFollowCounts } from './db';
import { signOut, useAuth, type Me } from './auth';
import Landing from './components/Landing';
import TabIcon from './components/TabIcon';
import Shelf from './components/Shelf';
import Summary from './components/Summary';
import Calendar from './components/Calendar';
import Explore from './components/Explore';
import Feed from './components/Feed';
import ProfileDialog from './components/ProfileDialog';
import Wrapped, { type SocialStats } from './components/Wrapped';
import BookViewer from './components/BookViewer';
import AddBookDialog from './components/AddBookDialog';

type Tab = 'shelf' | 'calendar' | 'feed' | 'explore' | 'wrapped';

export default function App() {
  const { me, ready, enabled } = useAuth();
  if (!ready) return <div className="boot" aria-busy="true" />;
  if (enabled && !me) return <Landing />;
  // key: 계정이 바뀌면 화면 상태를 새로 시작
  return <Main key={me?.id ?? 'local'} me={me} />;
}

function Main({ me }: { me: Me | null }) {
  const { items, add, update, remove, loading, error, clearError } = useReadings(me);
  const [tab, setTab] = useState<Tab>('shelf');
  const explore = useExplore(me, tab === 'explore');
  const [open, setOpen] = useState<{ id: string; mine: boolean } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ start?: string; end?: string } | null>(null);
  const social = !!me;
  const [follow, setFollow] = useState<{ followers: number; following: number } | null>(null);
  useEffect(() => {
    if (tab === 'wrapped' && me) fetchFollowCounts(me.id).then(setFollow).catch(console.error);
  }, [tab, me]);
  const socialStats: SocialStats | null = me && follow ? { ...follow, shared: items.filter((r) => r.visibility && r.visibility !== 'private').length } : null;
  const { profile, loaded, save } = useProfile(me);
  const feed = useFeed(me, tab === 'feed', {
    id: me?.id ?? '',
    handle: profile?.handle ?? '',
    name: profile?.name || me?.name || '독서가',
    avatar: profile?.avatar ?? me?.avatar,
  });
  const [editing, setEditing] = useState(false);
  const [skipped, setSkipped] = useState(false);
  // 처음 로그인하면 ID 정하기 (나중에 가능)
  const needId = loaded && !!profile && !profile.handleSet && !skipped;

  const feedHit = open && !open.mine ? feed.items.find((f) => f.reading.id === open.id) : undefined;
  const owner = open && !open.mine ? explore.readers.find((r) => r.items.some((i) => i.id === open.id)) : undefined;
  const opened = open
    ? open.mine
      ? items.find((r) => r.id === open.id)
      : owner?.items.find((i) => i.id === open.id) ?? feedHit?.reading
    : undefined;

  const openMine = (id: string) => setOpen({ id, mine: true });

  const tabs: { id: Tab; label: string }[] = [
    { id: 'shelf', label: '책장' },
    { id: 'calendar', label: '달력' },
    ...(social ? ([{ id: 'feed', label: '피드' }, { id: 'explore', label: '둘러보기' }] as const) : []),
    { id: 'wrapped', label: '책말 결산' },
  ];

  return (
    <div className="app">
      <header className="top">
        <h1>읽은 책장</h1>
        <nav className="tabs" aria-label="메뉴">
          {tabs.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'on' : ''}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => {
                setTab(t.id);
                if (t.id === 'explore') setViewing(null);
                window.scrollTo(0, 0);
              }}
            >
              <TabIcon name={t.id} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <button className="primary addbtn" onClick={() => setAdding({})}>+ 책 등록</button>
        {me && (
          <div className="me">
            <button className="mebtn" onClick={() => setEditing(true)} aria-label="프로필 수정" title="프로필 수정">
              <span className="avatar">
                {me.avatar ? <img src={me.avatar} alt="" referrerPolicy="no-referrer" /> : me.name[0]}
              </span>
              {profile?.handleSet && <span className="muted small">@{profile.handle}</span>}
            </button>
            <button className={`link ${profile ? 'headout' : ''}`} onClick={signOut}>로그아웃</button>
          </div>
        )}
      </header>
      {!me && <p className="localnote">로그인이 설정되지 않아 이 브라우저에만 저장되는 로컬 모드예요.</p>}
      {error && (
        <div className="errbar" role="alert">
          {error} <button className="link" onClick={clearError}>닫기</button>
        </div>
      )}

      <main>
        {tab !== 'explore' && tab !== 'feed' && loading && <p className="muted center">책장을 불러오는 중…</p>}
        {tab === 'shelf' && !loading && (
          <>
            {items.length > 0 && <Summary items={items} onOpen={openMine} />}
            <Shelf items={items} onOpen={openMine} onAdd={() => setAdding({})} />
          </>
        )}
        {tab === 'calendar' && !loading && (
          <Calendar items={items} onOpen={openMine} onRegister={(start, end) => setAdding({ start, end })} />
        )}
        {tab === 'wrapped' && !loading && <Wrapped items={items} social={socialStats} />}
        {tab === 'feed' && me && (
          <Feed
            items={feed.items}
            followingCount={feed.followingCount}
            loading={feed.loading}
            error={feed.error}
            myId={me.id}
            onLike={feed.toggleLike}
            onComment={feed.comment}
            onDeleteComment={feed.removeComment}
            onOpenBook={(id, mine) => setOpen({ id, mine })}
            onExplore={() => setTab('explore')}
          />
        )}
        {tab === 'explore' && (
          <Explore
            readers={explore.readers}
            following={explore.following}
            loading={explore.loading}
            error={explore.error}
            onToggleFollow={explore.toggleFollow}
            search={explore.search}
            viewing={viewing}
            onView={setViewing}
            onOpenBook={(id) => setOpen({ id, mine: false })}
          />
        )}
      </main>

      <footer className="credit">도서 정보·표지 제공: 카카오 도서 검색, 국립중앙도서관</footer>

      {opened && open && (
        <BookViewer
          key={opened.id}
          reading={opened}
          readOnly={!open.mine}
          ownerName={owner?.name ?? feedHit?.owner.name}
          showVisibility={social}
          onClose={() => setOpen(null)}
          onUpdate={(patch) => open.mine && update(opened.id, patch)}
          onDelete={() => {
            if (!open.mine) return;
            remove(opened.id);
            setOpen(null);
          }}
        />
      )}

      {profile && (needId || editing) && (
        <ProfileDialog
          profile={profile}
          first={needId}
          onSave={save}
          onSignOut={signOut}
          onClose={() => {
            setEditing(false);
            setSkipped(true);
          }}
        />
      )}

      {adding && (
        <AddBookDialog
          initialStart={adding.start}
          initialEnd={adding.end}
          showVisibility={social}
          onCancel={() => setAdding(null)}
          onSave={(r) => {
            add(r);
            setAdding(null);
            openMine(r.id);
          }}
        />
      )}
    </div>
  );
}
