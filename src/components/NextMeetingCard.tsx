import { useUpcoming, when } from '../meetings';

/** 오늘 화면 위쪽: 가장 가까운 모임 */
export default function NextMeetingCard({ onOpen }: { onOpen: (clubId: string) => void }) {
  const m = useUpcoming(true);
  if (!m) return null;
  return (
    <button className="upcoming" onClick={() => onOpen(m.clubId)}>
      <span className="muted small">다음 모임, {m.clubName}</span>
      <strong>{when(m.confirmed!.at)}</strong>
      <span className="muted small">{m.place && `${m.place}, `}{m.confirmed!.voters.length}명 참여</span>
    </button>
  );
}
