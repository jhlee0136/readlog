import type { Owner } from '../db';

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  return iso.slice(0, 10);
}

export function Avatar({ o, big }: { o: Pick<Owner, 'name' | 'avatar'>; big?: boolean }) {
  return (
    <span className={`avatar ${big ? 'big' : ''}`}>
      {o.avatar ? <img src={o.avatar} alt="" referrerPolicy="no-referrer" /> : o.name[0]}
    </span>
  );
}
