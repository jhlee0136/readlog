import { useCallback, useEffect, useState } from 'react';
import type { Reading } from './types';
import type { Me } from './auth';
import { fetchFollowing, fetchOthers, searchProfiles, setFollow, type Owner } from './db';

export interface Reader extends Owner {
  items: Reading[];
}

// 둘러보기: 내가 볼 수 있는(공개 / 내가 팔로우한 사람의 팔로워 공개) 다른 사람의 기록을 사람별로 묶는다.
export function useExplore(me: Me | null, active: boolean) {
  const [readers, setReaders] = useState<Reader[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!me) return;
    setLoading(true);
    try {
      const [rows, f] = await Promise.all([fetchOthers(me.id), fetchFollowing(me.id)]);
      const map = new Map<string, Reader>();
      for (const { owner, reading } of rows) {
        const r = map.get(owner.id) ?? { ...owner, items: [] };
        r.items.push(reading);
        map.set(owner.id, r);
      }
      // 아직 공개한 책이 없어도 내가 팔로우한 사람은 목록에 남기기 위해 followings 는 따로 보관
      setReaders([...map.values()].sort((a, z) => z.items.length - a.items.length));
      setFollowing(f);
      setError('');
    } catch (e) {
      console.error(e);
      setError('둘러보기를 불러오지 못했어요.');
    } finally {
      setLoading(false);
    }
  }, [me]);

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  const toggleFollow = async (id: string) => {
    if (!me) return;
    const on = !following.includes(id);
    setFollowing((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
    try {
      await setFollow(me.id, id, on);
      load(); // 팔로워 공개 기록이 보이거나 사라질 수 있다
    } catch (e) {
      console.error(e);
      setError('팔로우를 저장하지 못했어요.');
      load();
    }
  };

  const search = useCallback((q: string): Promise<Owner[]> => (me ? searchProfiles(q, me.id) : Promise.resolve([])), [me]);

  return { readers, following, loading, error, toggleFollow, search, reload: load };
}
