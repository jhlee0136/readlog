// 휴대폰에서 아래에서 올라온 창을 손가락으로 끌어내려 닫는다
import { useEffect, useRef, useState } from 'react';

const CLOSE_AT = 100; // 이만큼(px) 끌어내리면 닫는다

/** 돌려받은 함수를 창의 ref 에 단다. 창 안의 글을 맨 위까지 올린 상태에서만 끌린다 */
export function useSwipeDown(onClose: () => void, active = true) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!el || !active) return;
    let from: { x: number; y: number } | null = null;
    let dy = 0;
    let dragging = false;

    const start = (e: TouchEvent) => {
      from = null;
      if (e.touches.length !== 1 || !window.matchMedia('(max-width: 700px)').matches) return;
      // 누른 곳에서 창까지, 아래로 내려 둔 스크롤이 있으면 끌기가 아니라 스크롤
      for (let n = e.target as HTMLElement | null; n; n = n === el ? null : n.parentElement) if (n.scrollTop > 0) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      dy = 0;
      dragging = false;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      dy = e.touches[0].clientY - from.y;
      if (!dragging) {
        const dx = Math.abs(e.touches[0].clientX - from.x);
        if (Math.abs(dy) < 8 && dx < 8) return;
        if (dy <= 0 || dx > dy) {
          from = null; // 위로 올리거나 옆으로 미는 것은 그대로 둔다
          return;
        }
        dragging = true;
        el.style.transition = 'none';
      }
      e.preventDefault();
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
    };
    const end = (e: TouchEvent) => {
      if (!from || !dragging) return;
      from = null;
      el.style.transition = 'transform .2s ease';
      if (e.type === 'touchend' && dy > CLOSE_AT) {
        el.style.transform = 'translateY(100%)';
        window.setTimeout(() => close.current(), 180);
      } else {
        el.style.transform = '';
      }
    };

    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [el, active]);

  return setEl;
}
