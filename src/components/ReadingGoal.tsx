import { useState } from 'react';
import { useGoal } from '../goals';

interface Props {
  uid: string | null;
  year: string;
  done: number; // 올해 다 읽은 권수
}

export default function ReadingGoal({ uid, year, done }: Props) {
  const { ready, goal, save } = useGoal(uid, year);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');

  if (!ready) return null;

  const start = () => {
    setDraft(goal ? String(goal) : '12');
    setErr('');
    setEditing(true);
  };
  const submit = async (n: number) => {
    try {
      await save(n);
      setEditing(false);
    } catch {
      setErr('목표를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };
  const n = Math.floor(Number(draft));

  if (editing) {
    return (
      <form
        className="goal"
        onSubmit={(e) => {
          e.preventDefault();
          if (n >= 1 && n <= 999) submit(n);
        }}
      >
        <label className="goalform">
          올해
          <input type="number" inputMode="numeric" min={1} max={999} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          권 읽기
        </label>
        <div className="goalbtns">
          <button type="submit" className="primary" disabled={!(n >= 1 && n <= 999)}>목표 저장</button>
          <button type="button" className="link" onClick={() => setEditing(false)}>취소</button>
          {goal > 0 && <button type="button" className="link" onClick={() => submit(0)}>목표 없애기</button>}
        </div>
        {err && <p className="warn">{err}</p>}
      </form>
    );
  }

  if (!goal) {
    return (
      <div className="goal">
        <button className="ghost goalset" onClick={start}>올해 읽기 목표 정하기</button>
      </div>
    );
  }

  const left = goal - done;
  return (
    <div className="goal">
      <p className="goalline">
        <span>올해 목표 {goal}권 중 <b>{done}권</b></span>
        <button className="link" onClick={start}>목표 바꾸기</button>
      </p>
      <div className="goalbar" role="progressbar" aria-label="읽기 목표" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(done, goal)}>
        <i style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
      </div>
      <p className="muted small">{left > 0 ? `${left}권 남았어요.` : '올해 목표를 이뤘어요!'}</p>
    </div>
  );
}
