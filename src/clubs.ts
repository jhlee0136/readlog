// 함께 읽기: 모임, 참여, 글, 댓글
import type { Comment, Owner } from './db';
import { supabase } from './supabase';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const db = () => {
  if (!supabase) throw new Error('supabase not configured');
  return supabase;
};
const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};
const one = (v: Row | Row[] | null | undefined): Row | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);
const toOwner = (id: string, p?: Row): Owner => ({
  id,
  handle: p?.handle ?? '',
  name: p?.display_name || '독서가',
  avatar: p?.avatar_url ?? undefined,
});

export interface Club {
  id: string;
  host: Owner;
  isbn: string;
  title: string;
  author: string;
  cover: string;
  name: string;
  intro: string;
  start?: string;
  end?: string;
  members: string[]; // 참여자 id
  posts: number;
}

export type PostKind = 'topic' | 'question' | 'feeling';
export const KINDS: { value: PostKind; label: string; hint: string }[] = [
  { value: 'topic', label: '발제', hint: '함께 이야기할 주제를 던져 보세요' },
  { value: 'question', label: '질문', hint: '읽다가 궁금했던 것을 물어보세요' },
  { value: 'feeling', label: '느낌', hint: '인상 깊은 문장이나 느낌을 나눠 보세요' },
];

export interface Post {
  id: string;
  author: Owner;
  kind: PostKind;
  body: string;
  spoiler: boolean;
  at: string;
  replies: Comment[];
}

// club_members 때문에 clubs → profiles 길이 여러 개라 어떤 관계인지 (!...) 적어야 한다
const CLUB = '*, host:profiles!clubs_host_id_fkey(handle, display_name, avatar_url), club_members(user_id), club_posts(count)';
const POST =
  '*, profiles!club_posts_user_id_fkey(handle, display_name, avatar_url),' +
  ' club_replies(id, body, created_at, user_id, profiles!club_replies_user_id_fkey(handle, display_name, avatar_url))';

export async function fetchClubs(): Promise<Club[]> {
  const { data, error } = await db().from('clubs').select(CLUB).order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Row[]).map((c) => ({
    id: c.id,
    host: toOwner(c.host_id, one(c.host)),
    isbn: c.isbn,
    title: c.title,
    author: c.author,
    cover: c.cover_url,
    name: c.name,
    intro: c.intro,
    start: c.start_date ?? undefined,
    end: c.end_date ?? undefined,
    members: (c.club_members ?? []).map((m: Row) => m.user_id),
    posts: one(c.club_posts)?.count ?? 0,
  }));
}

export interface NewClub {
  isbn: string;
  title: string;
  author: string;
  cover: string;
  name: string;
  intro: string;
  start: string;
  end: string;
}

export async function createClub(uid: string, v: NewClub): Promise<string> {
  const { data, error } = await db()
    .from('clubs')
    .insert({
      host_id: uid,
      isbn: v.isbn,
      title: v.title,
      author: v.author,
      cover_url: v.cover,
      name: v.name,
      intro: v.intro,
      start_date: v.start || null,
      end_date: v.end || null,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function deleteClub(id: string) {
  check(await db().from('clubs').delete().eq('id', id));
}

export async function setMember(uid: string, clubId: string, on: boolean) {
  if (on) check(await db().from('club_members').insert({ club_id: clubId, user_id: uid }));
  else check(await db().from('club_members').delete().eq('club_id', clubId).eq('user_id', uid));
}

export async function fetchPosts(clubId: string): Promise<Post[]> {
  const { data, error } = await db()
    .from('club_posts')
    .select(POST)
    .eq('club_id', clubId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Row[]).map((p) => ({
    id: p.id,
    author: toOwner(p.user_id, one(p.profiles)),
    kind: p.kind,
    body: p.body,
    spoiler: p.spoiler,
    at: p.created_at,
    replies: [...(p.club_replies ?? [])]
      .sort((a: Row, z: Row) => String(a.created_at).localeCompare(String(z.created_at)))
      .map((r: Row) => ({ id: r.id, body: r.body, createdAt: r.created_at, author: toOwner(r.user_id, one(r.profiles)) })),
  }));
}

export async function addPost(uid: string, clubId: string, v: { kind: PostKind; body: string; spoiler: boolean }) {
  check(await db().from('club_posts').insert({ club_id: clubId, user_id: uid, ...v }));
}

export async function deletePost(id: string) {
  check(await db().from('club_posts').delete().eq('id', id));
}

export async function addReply(uid: string, postId: string, body: string) {
  check(await db().from('club_replies').insert({ post_id: postId, user_id: uid, body: body.trim().slice(0, 500) }));
}

export async function deleteReply(id: string) {
  check(await db().from('club_replies').delete().eq('id', id));
}
