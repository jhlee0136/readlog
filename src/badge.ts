// 안 읽은 알림·메시지 수를 앱 아이콘에 표시하고, 푸시가 오거나 앱으로 돌아오면 바로 다시 읽는다
import { useEffect, useRef } from 'react';

type BadgeNavigator = Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };

export async function setBadge(n: number) {
  try {
    // public/sw.js 가 이 값에 이어서 센다
    if ('caches' in window) await (await caches.open('badge')).put('/__badge', new Response(String(n)));
    const nav = navigator as BadgeNavigator;
    await (n > 0 ? nav.setAppBadge?.(n) : nav.clearAppBadge?.());
  } catch (e) {
    console.error(e); // 표시를 못 해도 앱은 그대로 쓴다
  }
}

/** count: 안 읽은 수 (아직 모르면 null). reload: 다시 읽어 오기 */
export function useBadge(count: number | null, reload: () => void) {
  const latest = useRef(reload);
  latest.current = reload;

  useEffect(() => {
    if (count !== null) setBadge(count);
  }, [count]);

  useEffect(() => {
    const again = () => latest.current();
    const back = () => document.visibilityState === 'visible' && again();
    document.addEventListener('visibilitychange', back);
    navigator.serviceWorker?.addEventListener('message', again);
    navigator.serviceWorker?.startMessages();
    return () => {
      document.removeEventListener('visibilitychange', back);
      navigator.serviceWorker?.removeEventListener('message', again);
    };
  }, []);
}
