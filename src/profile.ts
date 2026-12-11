import { useCallback, useEffect, useState } from 'react';
import type { Me } from './auth';
import { supabase } from './supabase';
import { fetchProfile, saveProfile, type Profile, type ProfileInput } from './db';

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
    async (v: ProfileInput) => {
      if (!me) return;
      const avatar = await saveProfile(me.id, v);
      setProfile((p) =>
        p
          ? { ...p, handle: v.handle, name: v.name || '독서가', bio: v.bio || undefined, handleSet: true, avatar: avatar === undefined ? p.avatar : avatar ?? undefined }
          : p,
      );
    },
    [me],
  );

  return { profile, loaded, save };
}
