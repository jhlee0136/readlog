import type { Visibility } from '../types';

/** 켜고 끄는 스위치 */
export function Toggle({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="tgl" disabled={disabled} onClick={() => onChange(!on)}>
      <i aria-hidden="true" />
      {label}
    </button>
  );
}

const CHOICES: { value: Visibility; label: string }[] = [
  { value: 'private', label: '비공개' },
  { value: 'followers', label: '팔로워' },
  { value: 'public', label: '전체' },
];

/** 책을 누구에게 보일지: 한 번 눌러 고른다 */
export function VisibilityPick({ value, onChange }: { value: Visibility; onChange: (v: Visibility) => void }) {
  return (
    <div className="vispick" role="group" aria-label="책 공개 범위">
      {CHOICES.map((c) => (
        <button key={c.value} type="button" aria-pressed={value === c.value} onClick={() => onChange(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
