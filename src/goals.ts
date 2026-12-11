import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// 해마다의 읽기 목표(권). 로그인 모드는 계정 정보(user_metadata)에, 로컬 모드는 이 브라우저에 저장한다
type Goals = Record<string, number>;
const KEY = 'readlog.goals';

function local(): Goals {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function useGoal(uid: string | null, year: string) {
  const cloud = !!(supabase && uid);
  const [goals, setGoals] = useState<Goals | null>(() => (cloud ? null : local()));

  useEffect(() => {
    if (!cloud) return;
    let live = true;
    supabase!.auth.getUser().then(({ data, error }) => {
      if (live && !error) setGoals((data.user?.user_metadata?.reading_goals as Goals) ?? {});
    });
    return () => {
      live = false;
    };
  }, [cloud, uid]);

  /** 0 이면 목표를 없앤다 */
  const save = async (n: number) => {
    const next = { ...goals };
    if (n > 0) next[year] = n;
    else delete next[year];
    if (cloud) {
      const { error } = await supabase!.auth.updateUser({ data: { reading_goals: next } });
      if (error) throw error;
    } else {
      localStorage.setItem(KEY, JSON.stringify(next));
    }
    setGoals(next);
  };

  return { ready: goals !== null, goal: goals?.[year] ?? 0, save };
}
