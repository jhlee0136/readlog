import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  initialFile?: File; // 열자마자 읽어 둘 사진 (책 화면에서 이미 골랐을 때)
  onUse: (text: string) => void;
  onClose: () => void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAX_SIDE = 1800; // 큰 사진은 줄여서 다룬다 (속도·메모리)

// 사진을 고르고 → 글귀가 있는 영역을 드래그로 선택 → 그 영역만 글자로 읽는다.
// 사진은 이 브라우저 안에서만 처리되며 서버로 보내거나 저장하지 않는다.
export default function QuoteScanner({ initialFile, onUse, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [hasImg, setHasImg] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  // 이 창에서 Esc 는 이 창만 닫는다 (뒤의 책 펼침 화면은 유지)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [onClose]);

  const load = (file: File) => {
    setErr('');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const c = canvasRef.current!;
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      setHasImg(true);
      setRect(null);
      setText('');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErr('이미지를 열지 못했어요. 다른 사진을 골라 주세요.');
    };
    img.src = url;
  };

  useEffect(() => {
    if (initialFile) load(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent) => {
    const b = canvasRef.current!.getBoundingClientRect();
    return {
      x: Math.min(Math.max(e.clientX - b.left, 0), b.width),
      y: Math.min(Math.max(e.clientY - b.top, 0), b.height),
    };
  };
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = pos(e);
    setRect({ ...start.current, w: 0, h: 0 });
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const p = pos(e);
    const s = start.current;
    setRect({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const up = () => {
    start.current = null;
  };

  const read = async () => {
    const src = canvasRef.current!;
    const b = src.getBoundingClientRect();
    const k = src.width / b.width;
    const r = rect && rect.w > 12 && rect.h > 12 ? rect : { x: 0, y: 0, w: b.width, h: b.height };
    const sx = Math.round(r.x * k), sy = Math.round(r.y * k), sw = Math.round(r.w * k), sh = Math.round(r.h * k);

    // 선택 영역만 잘라 흑백·대비를 높이고, 작으면 키워서 인식률을 올린다
    const up = Math.max(1, Math.min(3, 1200 / sw));
    const crop = document.createElement('canvas');
    crop.width = Math.round(sw * up);
    crop.height = Math.round(sh * up);
    const ctx = crop.getContext('2d')!;
    ctx.filter = 'grayscale(1) contrast(1.35)';
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, crop.width, crop.height);

    setBusy(true);
    setErr('');
    setStatus('글자 인식 준비 중… (처음에는 언어 데이터를 내려받느라 시간이 걸려요)');
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('kor+eng', 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') setStatus(`글자를 읽는 중… ${Math.round(m.progress * 100)}%`);
        },
      });
      const { data } = await worker.recognize(crop);
      await worker.terminate();
      const cleaned = data.text.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
      if (!cleaned) setErr('글자를 찾지 못했어요. 글귀 부분만 더 가깝고 또렷하게 선택해 보세요.');
      setText(cleaned);
    } catch (e) {
      console.error(e);
      setErr('글자 인식에 실패했어요. 네트워크를 확인하고 다시 시도해 주세요.');
    } finally {
      setBusy(false);
      setStatus('');
    }
  };

  return createPortal(
    // 책 펼침 화면의 클릭/키 이벤트와 섞이지 않도록 포털 + 전파 차단
    <div className="overlay scanner-ov" onClick={(e) => e.stopPropagation()}>
      <div className="dialog scanner" role="dialog" aria-label="사진에서 글귀 가져오기">
        <h2>사진에서 글귀 가져오기</h2>

        <label className="filebtn">
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) load(f);
              e.target.value = '';
            }}
          />
          {hasImg ? '다른 사진 고르기' : '📷 사진 찍기 / 고르기'}
        </label>

        <div className="shot" hidden={!hasImg}>
          <div className="shotwrap" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <canvas ref={canvasRef} />
            {rect && rect.w > 2 && (
              <div className="sel" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />
            )}
          </div>
          <p className="muted small">글귀가 있는 부분을 드래그해서 선택하세요. 선택하지 않으면 사진 전체를 읽어요.</p>
          <button className="primary" onClick={read} disabled={busy}>{busy ? '읽는 중…' : '선택한 부분 읽기'}</button>
        </div>

        {status && <p className="muted small" role="status">{status}</p>}
        {err && <p className="warn">{err}</p>}

        {text && (
          <label>
            읽은 글귀 (잘못 읽힌 글자는 고쳐 주세요)
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
          </label>
        )}

        <div className="actions">
          <button className="link" onClick={onClose}>닫기</button>
          <button className="primary" disabled={!text.trim() || busy} onClick={() => onUse(text.trim())}>이 글귀 사용</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
