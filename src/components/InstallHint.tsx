import { useEffect, useState } from 'react';
import { inApp } from './OpenOutside';

// 안드로이드 Chrome 은 설치 창을 띄울 기회를 이벤트로 알려 준다 (앱을 열 때 한 번이라 미리 받아 둔다)
type InstallEvent = Event & { prompt: () => Promise<void> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallEvent;
  listeners.forEach((f) => f());
});

const HIDDEN = 'readlog.installHint';
const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
const phone = ios || /Android/i.test(navigator.userAgent);
const installed = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** 홈 화면에 추가 안내. always: 닫은 뒤에도 보이는 곳(프로필)에서 */
export default function InstallHint({ always }: { always?: boolean }) {
  const [hidden, setHidden] = useState(() => !always && localStorage.getItem(HIDDEN) === 'off');
  const [steps, setSteps] = useState(false);
  const [, refresh] = useState(0);

  useEffect(() => {
    const f = () => refresh((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);

  if (hidden || installed() || inApp || (!phone && !deferred)) return null;

  const add = async () => {
    if (!deferred) return setSteps(true);
    await deferred.prompt();
    deferred = null;
    refresh((n) => n + 1);
  };

  return (
    <div className="install">
      <p>홈 화면에 추가하면 앱처럼 바로 열 수 있어요.</p>
      <div>
        <button type="button" className="ghost sm" onClick={add}>홈 화면에 추가</button>
        {!always && (
          <button
            type="button"
            className="link"
            onClick={() => {
              localStorage.setItem(HIDDEN, 'off');
              setHidden(true);
            }}
          >
            닫기
          </button>
        )}
      </div>
      {steps && (
        <ol>
          {ios ? (
            <>
              <li>Safari 아래의 공유 버튼(네모에서 화살표가 나온 모양)을 누르세요.</li>
              <li>목록에서 "홈 화면에 추가"를 고르세요.</li>
            </>
          ) : (
            <>
              <li>브라우저 오른쪽 위 메뉴(⋮)를 누르세요.</li>
              <li>"홈 화면에 추가" 또는 "앱 설치"를 고르세요.</li>
            </>
          )}
        </ol>
      )}
    </div>
  );
}
