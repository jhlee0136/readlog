import { useState } from 'react';
import { todayStr } from '../lib';

interface Props {
  start: string;
  end: string;
  onSave: (start: string, end: string) => void;
  onCancel: () => void;
}

/** 읽기 시작한 날·다 읽은 날 고치기. 비워 두면 날짜 없이 저장된다 */
export default function PeriodEdit({ start: s0, end: e0, onSave, onCancel }: Props) {
  const [start, setStart] = useState(s0);
  const [end, setEnd] = useState(e0);
  const wrong = !!start && !!end && end < start;

  return (
    <div className="periodedit">
      <label>
        읽기 시작한 날
        <input type="date" value={start} max={end || todayStr()} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label>
        다 읽은 날
        <input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
      </label>
      <p className={wrong ? 'warn' : 'muted'}>
        {wrong
          ? '다 읽은 날이 시작한 날보다 빨라요.'
          : start && !end
            ? '읽는 중으로 저장돼요.'
            : !start && !end
              ? '날짜 없이 읽은 책으로 저장돼요.'
              : ''}
      </p>
      <div>
        {(start || end) && <button type="button" className="link" onClick={() => { setStart(''); setEnd(''); }}>날짜 지우기</button>}
        <button type="button" className="link" onClick={onCancel}>취소</button>
        <button type="button" className="stamp" disabled={wrong} onClick={() => onSave(start, end)}>날짜 저장</button>
      </div>
    </div>
  );
}
