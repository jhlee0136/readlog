// 낮/밤 화면. 고른 값은 이 기기에 저장한다 (처음에는 낮)
const KEY = 'readlog.theme';

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'night';
  } catch {
    return false;
  }
}

function apply(night: boolean) {
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  // 휴대폰 상단 상태줄 색
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#2a2c2f' : '#fcfaf3');
}

export const isNight = () => document.documentElement.dataset.theme === 'night';

export function setNight(night: boolean) {
  apply(night);
  try {
    localStorage.setItem(KEY, night ? 'night' : 'day');
  } catch {
    // 저장이 막힌 브라우저에서는 이번에만 적용된다
  }
}

apply(read());
