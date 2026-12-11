import { useBack } from '../back';
import { useEffect, useState } from 'react';
import type { Profile } from '../db';
import { isHandleTaken } from '../db';
import { validateHandle } from '../lib';

interface Props {
  profile: Profile;
  first: boolean; // 처음 ID를 정하는 경우
  onSave: (v: { handle: string; name: string; bio: string }) => Promise<void>;
  onClose: () => void;
  onSignOut: () => void;
}

type Check = 'idle' | 'checking' | 'ok' | 'taken' | 'error';

export default function ProfileDialog({ profile, first, onSave, onClose, onSignOut }: Props) {
  useBack(!first, onClose); // 처음 ID 를 정할 때는 닫히지 않는다
  // 자동으로 붙은 임시 ID(user_…)는 비워서 시작
  const [handle, setHandle] = useState(profile.handleSet ? profile.handle : '');
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [check, setCheck] = useState<Check>('idle');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const h = handle.trim().toLowerCase();
  const formatError = h ? validateHandle(h) : '';
  const unchanged = profile.handleSet && h === profile.handle;

  useEffect(() => {
    setErr('');
    if (!h || formatError || unchanged) {
      setCheck('idle');
      return;
    }
    setCheck('checking');
    let live = true;
    const t = setTimeout(async () => {
      try {
        const taken = await isHandleTaken(h, profile.id);
        if (live) setCheck(taken ? 'taken' : 'ok');
      } catch {
        if (live) setCheck('error');
      }
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [h, formatError, unchanged, profile.id]);

  const canSave = !!h && !formatError && (unchanged || check === 'ok') && name.trim().length > 0 && !busy;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    try {
      await onSave({ handle: h, name: name.trim(), bio: bio.trim() });
      onClose();
    } catch (ex) {
      const m = (ex as Error).message;
      if (m === 'taken') setCheck('taken');
      else setErr(m === 'invalid' ? '사용할 수 없는 ID예요.' : '저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      setBusy(false);
    }
  };

  const hint =
    formatError ? <span className="bad">{formatError}</span>
    : check === 'checking' ? <span>확인 중…</span>
    : check === 'ok' ? <span className="good">사용할 수 있는 ID예요.</span>
    : check === 'taken' ? <span className="bad">이미 사용 중인 ID예요.</span>
    : check === 'error' ? <span className="bad">확인하지 못했어요. 다시 시도해 주세요.</span>
    : <span>영문 소문자, 숫자, _ 와 . · 3~20자</span>;

  return (
    <div className="overlay" onClick={first ? undefined : onClose}>
      <form className="dialog" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{first ? '사용할 ID를 정해 주세요' : '프로필 수정'}</h2>
        {first && <p className="muted small">다른 사람이 나를 찾고 팔로우할 때 쓰는 ID예요. 나중에 바꿀 수 있어요.</p>}

        <label>
          ID
          <div className="idfield">
            <span>@</span>
            <input autoFocus value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="my_bookshelf" maxLength={20} autoCapitalize="off" spellCheck={false} />
          </div>
          <small className="hint">{hint}</small>
        </label>

        <label>
          이름
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
        </label>

        <label>
          소개 (선택)
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={200} placeholder="어떤 책을 좋아하나요?" />
        </label>

        {err && <p className="warn">{err}</p>}
        <div className="actions">
          {!first && <button type="button" className="link signout" onClick={onSignOut}>로그아웃</button>}
          <button type="button" className="link" onClick={onClose}>{first ? '나중에' : '취소'}</button>
          <button type="submit" className="primary" disabled={!canSave}>{busy ? '저장 중…' : '저장'}</button>
        </div>
        {!first && <p className="credit">도서 정보·표지 제공: 카카오 도서 검색, 국립중앙도서관</p>}
      </form>
    </div>
  );
}
