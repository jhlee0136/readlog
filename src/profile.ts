import { useCallback, useEffect, useState } from 'react';
import type { Me } from './auth';
import { supabase } from './supabase';
import { fetchProfile, saveProfile, type Profile } from './db';

export function useProfile(me: Me | null) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(!supabase || !me);

  useEffect(() => {
    if (!supabase || !me) return;
    fetchProfile(me.id)
      .then(setProfile)
      .catch(console.error)
      .finally(() => setLoaded(true));
  }, [me]);

  const save = useCallback(
    async (v: { handle: string; name: string; bio: string }) => {
      if (!me) return;
      await saveProfile(me.id, v);
      setProfile((p) => (p ? { ...p, handle: v.handle, name: v.name || '독서가', bio: v.bio || undefined, handleSet: true } : p));
    },
    [me],
  );

  return { profile, loaded, save };
}
