import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

const WIDTH = 84; // 삭제 버튼의 너비

interface Props {
  open: boolean;
  onOpen: (open: boolean) => void;
  onDelete: () => void;
  label: string; // 삭제 버튼 설명
  children: ReactNode;
}

/** 왼쪽으로 밀면 삭제 버튼이 나오는 줄 */
export default function SwipeRow({ open, onOpen, onDelete, label, children }: Props) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<number | null>(null); // 끄는 동안의 위치

  const down = (e: PointerEvent) => {
    dragged.current = false;
    from.current = { x: e.clientX, y: e.clientY };
  };
  const move = (e: PointerEvent) => {
    if (!from.current) return;
    const dx = e.clientX - from.current.x;
    if (!dragged.current) {
      const dy = Math.abs(e.clientY - from.current.y);
      if (Math.abs(dx) < 8) return;
      if (dy > Math.abs(dx)) {
        from.current = null; // 위아래로 넘기는 중
        return;
      }
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDrag(Math.min(0, Math.max(-WIDTH, dx - (open ? WIDTH : 0))));
  };
  const up = () => {
    if (drag !== null) onOpen(drag < -WIDTH / 2);
    from.current = null;
    setDrag(null);
  };

  return (
    <div className="swiperow">
      <div
        className="swipeinner"
        style={{ transform: `translateX(${drag ?? (open ? -WIDTH : 0)}px)`, transition: drag === null ? undefined : 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          // 민 뒤에 따라오는 클릭, 그리고 열린 줄을 누른 것은 대화를 열지 않고 닫기만
          const onDeleteButton = (e.target as HTMLElement).closest('.swipedel');
          if (dragged.current || (open && !onDeleteButton)) {
            e.preventDefault();
            e.stopPropagation();
            if (!dragged.current) onOpen(false);
            dragged.current = false;
          }
        }}
      >
        {children}
        <button type="button" className="swipedel" onClick={onDelete} aria-label={label}>삭제</button>
      </div>
    </div>
  );
}
