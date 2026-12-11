import { useEffect, useState } from 'react';
import { disablePush, enablePush, isPushOn, pushSupported } from '../push';

const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);

/** 휴대폰 알림 켜기·끄기 한 줄 */
export default function PushSetting() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    isPushOn().then(setOn).catch(() => setOn(false));
  }, []);

  if (!pushSupported) {
    return ios ? <p className="muted small">휴대폰 알림은 홈 화면에 추가한 앱에서 켤 수 있어요.</p> : null;
  }

  const toggle = async () => {
    setBusy(true);
    setErr('');
    try {
      if (on) await disablePush();
      else await enablePush();
      setOn(!on);
    } catch (e) {
      console.error(e);
      setErr((e as Error).message === 'denied' ? '알림이 막혀 있어요. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요.' : '알림 설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pushrow">
      <span>휴대폰 알림 {on ? '켜짐' : '꺼짐'}</span>
      <button type="button" className="ghost sm" disabled={on === null || busy} onClick={toggle}>
        {on ? '끄기' : '알림 켜기'}
      </button>
      {err && <p className="warn" role="alert">{err}</p>}
    </div>
  );
}
