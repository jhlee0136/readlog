// 모임 참여 링크 (?club=모임id)
const KEY = 'readlog.invite';

// 앱을 열 때 한 번: 모임 id 를 기억해 둔다 (구글 로그인에 다녀오면 주소의 값은 사라지므로)
// 모임에 들어가기 전까지는 주소에도 남겨 둔다. 카카오톡 안에서 열었다가 Safari 로 다시 열 수 있게
const fromLink = new URLSearchParams(window.location.search).get('club');
if (fromLink && /^[\w-]{1,64}$/.test(fromLink)) sessionStorage.setItem(KEY, fromLink);

export const pendingInvite = () => sessionStorage.getItem(KEY);
export function clearInvite() {
  sessionStorage.removeItem(KEY);
  const url = new URL(window.location.href);
  if (!url.searchParams.has('club')) return;
  url.searchParams.delete('club');
  window.history.replaceState(null, '', url);
}
export const inviteUrl = (clubId: string) => `${window.location.origin}${window.location.pathname}?club=${clubId}`;

/** 클립보드에 복사. 최신 방식이 막힌 브라우저(앱 안 브라우저 등)는 예전 방식으로 한 번 더 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true; // 휴대폰 키보드가 올라오지 않게
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  }
}
