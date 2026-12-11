import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

/** 읽고 싶은 책 */
export interface Wish {
  isbn: string;
  title: string;
  author: string;
  cover: string;
  pages: number | null;
  kdc?: string;
}

const KEY = 'readlog.wish';

function local(): Wish[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function useWishes(uid: string | null) {
  const cloud = !!(supabase && uid);
  const [items, setItems] = useState<Wish[]>(() => (cloud ? [] : local()));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!cloud) localStorage.setItem(KEY, JSON.stringify(items));
  }, [cloud, items]);

  const reload = useCallback(async () => {
    if (!cloud) return;
    const { data, error } = await supabase!
      .from('wishes')
      .select('isbn,title,author,cover,pages,kdc')
      .order('created_at', { ascending: false });
    if (error) {
      console.error(error);
      setError('읽고 싶은 책을 불러오지 못했어요. 새로고침해 주세요.');
    } else {
      setItems(data.map((w) => ({ ...w, kdc: w.kdc ?? undefined })));
      setError('');
    }
  }, [cloud]);

  useEffect(() => {
    reload();
  }, [reload]);

  const fail = async (e: unknown) => {
    console.error(e);
    await reload();
    setError('저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  };

  return {
    items,
    error,

    add: (w: Wish) => {
      setItems((p) => [w, ...p.filter((x) => x.isbn !== w.isbn)]);
      if (cloud) {
        supabase!
          .from('wishes')
          .upsert({ user_id: uid, ...w, kdc: w.kdc ?? null }, { onConflict: 'user_id,isbn' })
          .then(({ error }) => error && fail(error));
      }
    },

    remove: (isbn: string) => {
      setItems((p) => p.filter((x) => x.isbn !== isbn));
      if (cloud) {
        supabase!
          .from('wishes')
          .delete()
          .eq('user_id', uid!)
          .eq('isbn', isbn)
          .then(({ error }) => error && fail(error));
      }
    },
  };
}
