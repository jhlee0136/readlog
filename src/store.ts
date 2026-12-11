import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reading } from './types';
import type { Me } from './auth';
import { supabase } from './supabase';
import { deleteQuote, deleteReading, fetchMine, insertQuote, insertReading, updateQuote, updateReading } from './db';

// 로그인(Supabase) 모드: 내 계정의 DB에 저장.  로컬 모드: 이 브라우저(localStorage)에만 저장.
const keyOf = (uid: string | null) => (uid ? `readlog.v1.${uid}` : 'readlog.v1');

function load(key: string): Reading[] {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

export function useReadings(me: Me | null) {
  const uid = me?.id ?? null;
  const cloud = !!(supabase && uid);
  const key = keyOf(uid);

  const [items, setItems] = useState<Reading[]>(() => (cloud ? [] : load(key)));
  const [loading, setLoading] = useState(cloud);
  const [error, setError] = useState('');
  const ref = useRef(items);
  ref.current = items;
  const pending = useRef(new Map<string, { timer: number; patch: Partial<Reading> }>());

  useEffect(() => {
    if (!cloud) localStorage.setItem(key, JSON.stringify(items));
  }, [cloud, key, items]);

  const reload = useCallback(async () => {
    if (!cloud) return;
    try {
      setItems(await fetchMine(uid!));
      setError('');
    } catch (e) {
      console.error(e);
      setError('책장을 불러오지 못했어요. 새로고침해 주세요.');
    } finally {
      setLoading(false);
    }
  }, [cloud, uid]);

  useEffect(() => {
    reload();
  }, [reload]);

  const fail = (e: unknown) => {
    console.error(e);
    setError('저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    reload();
  };

  // 감상처럼 자주 바뀌는 값은 잠깐 모아서 한 번에 저장
  const flush = useCallback((id: string) => {
    const p = pending.current.get(id);
    if (!p) return;
    window.clearTimeout(p.timer);
    pending.current.delete(id);
    updateReading(id, p.patch).catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const all = () => [...pending.current.keys()].forEach(flush);
    window.addEventListener('pagehide', all);
    return () => {
      window.removeEventListener('pagehide', all);
      all();
    };
  }, [flush]);

  return {
    items,
    loading,
    error,
    clearError: () => setError(''),

    add: (r: Reading) => {
      setItems((p) => [...p, r]);
      if (cloud) insertReading(uid!, r).catch(fail);
    },

    update: (id: string, patch: Partial<Reading>) => {
      const old = ref.current.find((x) => x.id === id);
      if (!old) return;
      setItems((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      if (!cloud) return;
      const { quotes, ...rest } = patch;
      if (quotes) {
        const oldIds = new Set(old.quotes.map((q) => q.id));
        const newIds = new Set(quotes.map((q) => q.id));
        quotes.filter((q) => !oldIds.has(q.id)).forEach((q) => insertQuote(uid!, id, q).catch(fail));
        quotes.forEach((q) => {
          const was = old.quotes.find((x) => x.id === q.id);
          const changed =
            was && (was.text !== q.text || was.page !== q.page || was.isPublic !== q.isPublic || was.note !== q.note || was.notePublic !== q.notePublic);
          if (changed) {
            updateQuote(uid!, q).catch(fail);
          }
        });
        old.quotes.filter((q) => !newIds.has(q.id)).forEach((q) => deleteQuote(q.id).catch(fail));
      }
      if (Object.keys(rest).length) {
        const prev = pending.current.get(id);
        if (prev) window.clearTimeout(prev.timer);
        pending.current.set(id, {
          patch: { ...prev?.patch, ...rest },
          timer: window.setTimeout(() => flush(id), 700),
        });
      }
    },

    remove: (id: string) => {
      const p = pending.current.get(id);
      if (p) window.clearTimeout(p.timer);
      pending.current.delete(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (cloud) deleteReading(id).catch(fail);
    },
  };
}
