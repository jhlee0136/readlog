// DB(Supabase)가 새 알림·메시지를 알려 주면 그 사람의 기기로 푸시를 보낸다.
// 환경변수: VAPID_PRIVATE_KEY, PUSH_SECRET (DB 의 push_config.secret 과 같은 값)
import { timingSafeEqual } from 'node:crypto';
import { sendNotification, setVapidDetails } from 'web-push';

// 공개 키는 비밀이 아니다. src/push.ts 와 같아야 한다
const PUBLIC_KEY = 'BKyE6S2IiMPKPM8nu5Rx2Bi4YjGTtv6m0W-M_SDv85ED4FEfdG771uas2djau-2U9TA3h6ZM7GBkdEFDu9s_rVk';

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async (req) => {
  const { VAPID_PRIVATE_KEY: key, PUSH_SECRET: secret } = process.env;
  if (!key || !secret) return new Response('not configured', { status: 503 });
  if (req.method !== 'POST' || !same(req.headers.get('x-push-secret') ?? '', secret)) return new Response('no', { status: 401 });

  let data;
  try {
    data = await req.json();
  } catch {
    return new Response('bad request', { status: 400 });
  }
  setVapidDetails('https://myreadlog.netlify.app', PUBLIC_KEY, key);
  const payload = JSON.stringify({ title: data.title, body: data.body });
  const subs = Array.isArray(data.subscriptions) ? data.subscriptions.slice(0, 10) : [];
  const results = await Promise.allSettled(subs.map((s) => sendNotification(s, payload, { TTL: 86400 })));
  const failed = results.filter((r) => r.status === 'rejected');
  failed.forEach((r) => console.error('push failed', r.reason?.statusCode ?? r.reason?.message));
  return Response.json({ sent: results.length - failed.length, failed: failed.length });
};
