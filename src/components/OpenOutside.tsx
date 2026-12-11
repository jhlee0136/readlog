import { useState } from 'react';
import { copyText } from '../invite';

/** 카카오톡 같은 앱 안의 브라우저에서는 구글이 로그인을 막는다. 휴대폰의 브라우저로 넘겨 준다 */
const ua = navigator.userAgent;
export const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(ua);

// 바로 열 수 있는 주소. 방법이 없는 앱(아이폰의 인스타그램 등)은 null → 링크 복사만
function outsideUrl(): string | null {
  const here = window.location.href; // 초대받은 모임(?club=)이 담겨 있다
  if (/KAKAOTALK/i.test(ua)) return `kakaotalk://web/openExternal?url=${encodeURIComponent(here)}`;
  if (/Line\//i.test(ua)) {
    const u = new URL(here);
    u.searchParams.set('openExternalBrowser', '1');
    return u.toString();
  }
  if (/Android/i.test(ua)) return `intent://${here.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`;
  return null;
}

export default function OpenOutside() {
  const [msg, setMsg] = useState('');
  const url = outsideUrl();
  const browser = /iPhone|iPad|iPod/i.test(ua) ? 'Safari' : 'Chrome';

  return (
    <div className="outside">
      <p>이 앱 안에서는 구글 로그인이 막혀요. {browser}에서 열어 주세요.</p>
      {url && (
        <button className="primary" onClick={() => (window.location.href = url)}>{browser}에서 열기</button>
      )}
      <button
        className={url ? 'link' : 'primary'}
        onClick={async () =>
          setMsg((await copyText(window.location.href)) ? `링크를 복사했어요. ${browser} 주소창에 붙여넣어 주세요.` : '복사하지 못했어요. 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.')
        }
      >
        링크 복사하기
      </button>
      {msg && <p className="muted small" role="status">{msg}</p>}
    </div>
  );
}
