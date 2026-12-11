import { useState } from 'react';
import type { Club } from '../clubs';
import { isDone, lookupIsbn, todayStr, uid } from '../lib';
import type { Quote, Reading } from '../types';

/** 모임 방에서 쓰는 내 책장 */
export interface MyShelf {
  items: Reading[];
  loading: boolean;
  add: (r: Reading) => void;
  update: (id: string, patch: Partial<Reading>) => void;
  open: (id: string) => void;
}

/** 모임의 책으로 내 책장에 새로 꽂을 기록 (비공개) */
async function clubReading(club: Club, patch: Partial<Reading>): Promise<Reading> {
  const found = await lookupIsbn(club.isbn); // 쪽수·분류는 찾아지면 채운다
  return {
    id: uid(),
    isbn: club.isbn,
    title: club.title,
    author: club.author,
    cover: club.cover,
    pages: found.ok ? found.book.pages : null,
    kdc: (found.ok && found.book.kdc) || undefined,
    visibility: 'private',
    startDate: '',
    quotes: [],
    ...patch,
  };
}

/** 모임에서 수집한 문장을 내 책장에도 담는다. 책장에 없는 책이면 읽는 중으로 꽂는다 */
export async function saveToShelf(club: Club, shelf: MyShelf, text: string, page?: number) {
  const quote: Quote = { id: uid(), text, page, createdAt: todayStr(), isPublic: false };
  const mine = shelf.items.filter((r) => r.isbn === club.isbn);
  const target = mine.find((r) => !isDone(r)) ?? mine[0];
  if (target) shelf.update(target.id, { quotes: [...target.quotes, quote] });
  else shelf.add(await clubReading(club, { startDate: todayStr(), quotes: [quote] }));
}

/** 모임의 책을 다 읽으면 내 책장에 꽂는다 */
export default function ClubShelf({ club, shelf }: { club: Club; shelf: MyShelf }) {
  const [busy, setBusy] = useState(false);
  const mine = shelf.items.filter((r) => r.isbn === club.isbn);
  const done = mine.find(isDone);
  const reading = mine.find((r) => !isDone(r));

  const finish = async () => {
    if (busy) return;
    if (reading) return shelf.update(reading.id, { endDate: todayStr() });
    setBusy(true);
    // 언제 읽기 시작했는지는 모르므로 다 읽은 날만 적는다
    shelf.add(await clubReading(club, { endDate: todayStr() }));
    setBusy(false);
  };

  if (shelf.loading) return null;

  return (
    <div className="clubshelf">
      {done && !reading ? (
        <>
          <p>다 읽은 책이에요. 내 책장에 꽂혀 있어요.</p>
          <button className="ghost" onClick={() => shelf.open(done.id)}>책 펼치기</button>
        </>
      ) : (
        <>
          <p>{reading ? '내 책장에서 읽는 중인 책이에요.' : '다 읽으면 내 책장에 꽂혀요.'}</p>
          <button className="ghost" disabled={busy} onClick={finish}>다 읽었어요</button>
        </>
      )}
    </div>
  );
}
