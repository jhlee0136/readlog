import { supabase } from './supabase';
import type { Quote, Reading } from './types';

export interface Owner {
  id: string;
  handle: string;
  name: string;
  avatar?: string;
  bio?: string;
}

const MINE = '*, books(*), quotes(*)';
const OTHERS = '*, books(*), quotes(*), profiles(id, handle, display_name, avatar_url, bio)';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const db = () => {
  if (!supabase) throw new Error('supabase not configured');
  return supabase;
};
const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

function toReading(row: Row): Reading {
  const b = row.books ?? {};
  const quotes: Quote[] = [...(row.quotes ?? [])]
    .sort((a: Row, z: Row) => String(a.created_at).localeCompare(String(z.created_at)))
    .map((q: Row) => ({
      id: q.id,
      text: q.text,
      page: q.page ?? undefined,
      createdAt: String(q.created_at).slice(0, 10),
    }));
  return {
    id: row.id,
    isbn: row.isbn,
    title: b.title ?? '',
    author: b.author ?? '',
    pages: b.pages ?? null,
    cover: b.cover_url ?? '',
    kdc: row.kdc ?? undefined,
    startDate: row.start_date,
    endDate: row.end_date ?? undefined,
    rating: row.rating ? Number(row.rating) : undefined,
    review: row.review ?? undefined,
    visibility: row.visibility,
    quotes,
  };
}

// ---------- 내 기록 ----------
export async function fetchMine(uid: string): Promise<Reading[]> {
  const { data, error } = await db().from('readings').select(MINE).eq('user_id', uid).order('start_date');
  if (error) throw new Error(error.message);
  return (data ?? []).map(toReading);
}

export async function insertReading(uid: string, r: Reading) {
  // 책 정보는 ISBN 기준 공용 카탈로그. 이미 있으면 그대로 둔다.
  check(
    await db()
      .from('books')
      .upsert(
        { isbn: r.isbn, title: r.title, author: r.author, pages: r.pages, cover_url: r.cover },
        { onConflict: 'isbn', ignoreDuplicates: true },
      ),
  );
  check(
    await db().from('readings').insert({
      id: r.id,
      user_id: uid,
      isbn: r.isbn,
      start_date: r.startDate,
      end_date: r.endDate ?? null,
      rating: r.rating ?? null,
      review: r.review ?? null,
      kdc: r.kdc ?? null,
      visibility: r.visibility ?? 'private',
    }),
  );
  for (const q of r.quotes) await insertQuote(uid, r.id, q);
}

const COLS: Record<string, string> = {
  startDate: 'start_date',
  endDate: 'end_date',
  rating: 'rating',
  review: 'review',
  kdc: 'kdc',
  visibility: 'visibility',
};

export async function updateReading(id: string, patch: Partial<Reading>) {
  const body: Row = {};
  for (const [k, v] of Object.entries(patch)) if (COLS[k]) body[COLS[k]] = v ?? null;
  if (!Object.keys(body).length) return;
  check(await db().from('readings').update(body).eq('id', id));
}

export async function deleteReading(id: string) {
  check(await db().from('readings').delete().eq('id', id));
}

export async function insertQuote(uid: string, readingId: string, q: Quote) {
  check(
    await db().from('quotes').insert({ id: q.id, reading_id: readingId, user_id: uid, text: q.text, page: q.page ?? null }),
  );
}

export async function deleteQuote(id: string) {
  check(await db().from('quotes').delete().eq('id', id));
}

// ---------- 다른 사람의 책장 ----------
// RLS 가 "공개" + "내가 팔로우한 사람의 팔로워 공개" 기록만 돌려준다.
export async function fetchOthers(uid: string): Promise<{ owner: Owner; reading: Reading }[]> {
  const { data, error } = await db()
    .from('readings')
    .select(OTHERS)
    .neq('user_id', uid)
    .order('start_date', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: Row) => {
    const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      owner: {
        id: row.user_id,
        handle: p?.handle ?? '',
        name: p?.display_name || '독서가',
        avatar: p?.avatar_url ?? undefined,
        bio: p?.bio ?? undefined,
      },
      reading: toReading(row),
    };
  });
}

// ---------- 팔로우 ----------
export async function fetchFollowing(uid: string): Promise<string[]> {
  const { data, error } = await db().from('follows').select('followee_id').eq('follower_id', uid);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: Row) => r.followee_id);
}

export async function setFollow(uid: string, target: string, on: boolean) {
  if (on) check(await db().from('follows').insert({ follower_id: uid, followee_id: target }));
  else check(await db().from('follows').delete().eq('follower_id', uid).eq('followee_id', target));
}

// ---------- 프로필 / 사용자 ID ----------
export interface Profile extends Owner {
  handleSet: boolean;
}

const toOwner = (p: Row): Owner => ({
  id: p.id,
  handle: p.handle,
  name: p.display_name || '독서가',
  avatar: p.avatar_url ?? undefined,
  bio: p.bio ?? undefined,
});

export async function fetchProfile(uid: string): Promise<Profile | null> {
  const { data, error } = await db().from('profiles').select('*').eq('id', uid).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...toOwner(data), handleSet: !!data.handle_set } : null;
}

export async function isHandleTaken(handle: string, uid: string): Promise<boolean> {
  const { data, error } = await db().from('profiles').select('id').eq('handle', handle).neq('id', uid).limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** 저장. ID 가 이미 쓰이면 Error('taken'), 형식이 틀리면 Error('invalid') */
export async function saveProfile(uid: string, v: { handle: string; name: string; bio: string }) {
  const { error } = await db()
    .from('profiles')
    .update({ handle: v.handle, display_name: v.name || null, bio: v.bio || null, handle_set: true })
    .eq('id', uid);
  if (error) {
    if (error.code === '23505') throw new Error('taken');
    if (error.code === '23514') throw new Error('invalid');
    throw new Error(error.message);
  }
}

export async function searchProfiles(q: string, uid: string): Promise<Owner[]> {
  // PostgREST 필터 문법에 쓰이는 문자는 제거
  const term = q.replace(/^@/, '').replace(/[%,()*\\]/g, ' ').trim().toLowerCase();
  if (!term) return [];
  const { data, error } = await db()
    .from('profiles')
    .select('id, handle, display_name, avatar_url, bio')
    .neq('id', uid)
    .or(`handle.ilike.%${term}%,display_name.ilike.%${term}%`)
    .limit(20);
  if (error) throw new Error(error.message);
  // ID 가 정확히 일치 > ID 가 그 글자로 시작 > 나머지
  const rank = (o: Owner) => (o.handle === term ? 0 : o.handle.startsWith(term) ? 1 : 2);
  return (data ?? []).map(toOwner).sort((a, z) => rank(a) - rank(z));
}

/** 팔로워 / 팔로잉 수 (책말 결산용) */
export async function fetchFollowCounts(uid: string): Promise<{ followers: number; following: number }> {
  const [a, b] = await Promise.all([
    db().from('follows').select('*', { count: 'exact', head: true }).eq('followee_id', uid),
    db().from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', uid),
  ]);
  if (a.error) throw new Error(a.error.message);
  if (b.error) throw new Error(b.error.message);
  return { followers: a.count ?? 0, following: b.count ?? 0 };
}
