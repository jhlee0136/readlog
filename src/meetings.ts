// 함께 읽기: 모임 약속 (날짜 투표 → 확정)
import { useCallback, useEffect, useState } from 'react';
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

export interface Option {
  id: string;
  at: Date;
  voters: string[];
}

export interface Meeting {
  id: string;
  clubId: string;
  clubName: string; // 오늘 화면에서만 채워진다
  creatorId: string;
  creatorName: string;
  title: string;
  place: string;
  options: Option[]; // 빠른 날짜부터
  confirmed?: Option;
}

const SELECT =
  '*, profiles!club_meetings_user_id_fkey(display_name), club_meeting_options(id, starts_at, club_meeting_votes(user_id))';

export async function fetchMeetings(clubId: string): Promise<Meeting[]> {
  const { data, error } = await db()
    .from('club_meetings')
    .select(SELECT)
    .eq('club_id', clubId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Row[]).map(toMeeting);
}

function toMeeting(m: Row): Meeting {
    const options: Option[] = (m.club_meeting_options ?? [])
      .map((o: Row) => ({
        id: o.id,
        at: new Date(o.starts_at),
        voters: (o.club_meeting_votes ?? []).map((v: Row) => v.user_id),
      }))
      .sort((a: Option, z: Option) => a.at.getTime() - z.at.getTime());
    return {
      id: m.id,
      clubId: m.club_id,
      clubName: m.clubs?.name ?? '',
      creatorId: m.user_id,
      creatorName: m.profiles?.display_name || '독서가',
      title: m.title,
      place: m.place,
      options,
      confirmed: options.find((o) => o.id === m.confirmed_option),
    };
}

/** 내가 참여한 모든 모임에서 가장 가까운 약속 (참여한 모임의 약속만 읽힌다) */
export function useUpcoming(enabled: boolean) {
  const [next, setNext] = useState<Meeting | undefined>();
  useEffect(() => {
    if (!enabled || !supabase) return;
    supabase
      .from('club_meetings')
      .select(`${SELECT}, clubs(name)`)
      .not('confirmed_option', 'is', null)
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (error) console.error(error.message);
        else setNext(nextMeeting(((data ?? []) as unknown as Row[]).map(toMeeting)));
      });
  }, [enabled]);
  return next;
}

export async function createMeeting(uid: string, clubId: string, v: { title: string; place: string; times: Date[] }) {
  const { data, error } = await db()
    .from('club_meetings')
    .insert({ club_id: clubId, user_id: uid, title: v.title, place: v.place })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  const added = await db()
    .from('club_meeting_options')
    .insert(v.times.map((t) => ({ meeting_id: data.id, starts_at: t.toISOString() })));
  if (added.error) {
    await deleteMeeting(data.id); // 날짜 없는 투표는 남기지 않는다
    throw new Error(added.error.message);
  }
}

export async function setVote(uid: string, optionId: string, on: boolean) {
  if (on) check(await db().from('club_meeting_votes').insert({ option_id: optionId, user_id: uid }));
  else check(await db().from('club_meeting_votes').delete().eq('option_id', optionId).eq('user_id', uid));
}

/** optionId 가 null 이면 확정 취소 */
export async function confirmMeeting(meetingId: string, optionId: string | null) {
  check(await db().from('club_meetings').update({ confirmed_option: optionId }).eq('id', meetingId));
}

export async function deleteMeeting(id: string) {
  check(await db().from('club_meetings').delete().eq('id', id));
}

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/** 12월 15일(화) 19:00 */
export const when = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일(${'일월화수목금토'[d.getDay()]}) ${hhmm(d)}`;

/** 확정된 모임 중 가장 가까운 것. 시작하고 3시간까지는 계속 보여 준다 */
export function nextMeeting(list: Meeting[]) {
  const from = Date.now() - 3 * 3600 * 1000;
  return list
    .filter((m) => m.confirmed && m.confirmed.at.getTime() >= from)
    .sort((a, z) => a.confirmed!.at.getTime() - z.confirmed!.at.getTime())[0];
}

/** 모임 방의 약속 목록. 참여한 사람만 읽는다 */
export function useMeetings(clubId: string, enabled: boolean) {
  const [items, setItems] = useState<Meeting[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!enabled) return;
    try {
      setItems(await fetchMeetings(clubId));
      setError('');
    } catch (e) {
      console.error(e);
      setError('약속을 불러오지 못했어요.');
      setItems((p) => p ?? []);
    }
  }, [clubId, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  // 바꾼 뒤에는 다시 읽어 온다. 실패하면 알려 주고 false
  const run = async (job: () => Promise<void>, fail: string) => {
    try {
      await job();
      await load();
      return true;
    } catch (e) {
      console.error(e);
      await load();
      setError(fail);
      return false;
    }
  };

  return { items: enabled ? items : null, error, run };
}
