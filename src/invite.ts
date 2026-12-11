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
