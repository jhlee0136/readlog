import { useCallback, useEffect, useState } from 'react';
import type { Me } from './auth';
import { addComment, deleteComment, fetchFeed, fetchFollowing, setLike, type Comment, type FeedItem, type Owner } from './db';

// 피드: 내가 팔로우한 사람과 내가 공개한 기록, 최근 등록 순. 좋아요·댓글은 낙관적으로 먼저 반영한다.
export function useFeed(me: Me | null, active: boolean, myName: Owner) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!me) return;
    setLoading(true);
    try {
      const f = await fetchFollowing(me.id);
      setFollowingCount(f.length);
      setItems(await fetchFeed(me.id, f));
      setError('');
    } catch (e) {
      console.error(e);
      setError('피드를 불러오지 못했어요.');
    } finally {
      setLoading(false);
    }
  }, [me]);

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  const patch = (rid: string, fn: (i: FeedItem) => FeedItem) =>
    setItems((p) => p.map((i) => (i.reading.id === rid ? fn(i) : i)));

  const toggleLike = async (rid: string) => {
    if (!me) return;
    const cur = items.find((i) => i.reading.id === rid);
    if (!cur) return;
    const on = !cur.liked;
    patch(rid, (i) => ({ ...i, liked: on, likes: i.likes + (on ? 1 : -1) }));
    try {
      await setLike(me.id, rid, on);
    } catch (e) {
      console.error(e);
      setError('좋아요를 저장하지 못했어요.');
      load();
    }
  };

  const comment = async (rid: string, body: string) => {
    const text = body.trim().slice(0, 500);
    if (!me || !text) return;
    try {
      const id = await addComment(me.id, rid, text);
      const c: Comment = { id, body: text, createdAt: new Date().toISOString(), author: { ...myName, id: me.id } };
      patch(rid, (i) => ({ ...i, comments: [...i.comments, c] }));
    } catch (e) {
      console.error(e);
      setError('댓글을 저장하지 못했어요.');
    }
  };

  const removeComment = async (rid: string, cid: string) => {
    const before = items;
    patch(rid, (i) => ({ ...i, comments: i.comments.filter((c) => c.id !== cid) }));
    try {
      await deleteComment(cid);
    } catch (e) {
      console.error(e);
      setItems(before);
      setError('댓글을 지우지 못했어요.');
    }
  };

  return { items, followingCount, loading, error, toggleLike, comment, removeComment };
}
