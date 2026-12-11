import { useBack } from '../back';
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

// 사진 속 글자는 회색 배경·그림자·조명 때문에 명암이 고르지 않다. 한 가지 기준으로 흑백을 나누면 글자가 뭉개지므로
// 각 점을 "주변 평균"과 비교해(적응형 이진화) 어두운 글자만 검게, 나머지는 흰색으로 만든다. 가장자리에는 흰 여백을 둔다.
function prepare(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const d = src.getContext('2d')!.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  // 적분 이미지로 창 평균을 빠르게
  const W = w + 1;
  const ii = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += g[y * w + x];
      ii[(y + 1) * W + x + 1] = ii[y * W + x + 1] + row;
    }
  }
  const r = Math.max(12, Math.min(40, Math.round(Math.min(w, h) / 6)));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const sum = ii[y1 * W + x1] - ii[y0 * W + x1] - ii[y1 * W + x0] + ii[y0 * W + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const v = g[y * w + x] < mean * 0.86 ? 0 : 255;
      const o = (y * w + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = v;
      out[o + 3] = 255;
    }
  }
  const pad = 24;
  const res = document.createElement('canvas');
  res.width = w + pad * 2;
  res.height = h + pad * 2;
  const rc = res.getContext('2d')!;
  rc.fillStyle = '#fff';
  rc.fillRect(0, 0, res.width, res.height);
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  tmp.getContext('2d')!.putImageData(new ImageData(out, w, h), 0, 0);
  rc.drawImage(tmp, pad, pad);
  return res;
}

// 사진을 고르고 → 글귀가 있는 영역을 드래그로 선택 → 그 영역만 글자로 읽는다.
// 사진은 이 브라우저 안에서만 처리되며 서버로 보내거나 저장하지 않는다.
export default function QuoteScanner({ initialFile, onUse, onClose }: Props) {
  useBack(true, onClose);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [hasImg, setHasImg] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState(''); // 실제로 글자 인식에 쓰인 (흑백으로 정리된) 이미지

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
      // 화면에 그려지는 크기가 사진 비율과 정확히 같아야 드래그 좌표가 사진 위치와 맞는다 (CSS 가 이 비율로 크기를 정한다)
      c.style.setProperty('--ar', String(c.width / c.height));
      setHasImg(true);
      setRect(null);
      setText('');
      setPreview('');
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

    // 선택 영역만 잘라, 작으면 키워서(글자 높이가 충분하도록) 흑백으로 정리한다
    const up = Math.max(1, Math.min(4, 1400 / sw));
    const crop = document.createElement('canvas');
    crop.width = Math.round(sw * up);
    crop.height = Math.round(sh * up);
    const ctx = crop.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, crop.width, crop.height);
    const clean = prepare(crop);
    setPreview(clean.toDataURL('image/png'));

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
      // 6: 한 덩어리의 글(여러 줄 가능)로 보고 읽는다. 사진 속 한두 줄 글귀에 가장 잘 맞는다.
      await worker.setParameters({ tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1' });
      const { data } = await worker.recognize(clean);
      await worker.terminate();
      const cleaned = data.text.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
      if (!cleaned) setErr('글자를 찾지 못했어요. 문장 부분만 더 가깝고 또렷하게 선택해 보세요.');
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
      <div className="dialog scanner" role="dialog" aria-label="사진에서 문장 가져오기">
        <h2>사진에서 문장 가져오기</h2>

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
              <div className="sel" style={{ left: rect.x + (canvasRef.current?.offsetLeft ?? 0), top: rect.y, width: rect.w, height: rect.h }} />
            )}
          </div>
          <p className="muted small">문장이 있는 부분을 드래그해서 선택하세요. 선택하지 않으면 사진 전체를 읽어요.</p>
          <button className="primary" onClick={read} disabled={busy}>{busy ? '읽는 중…' : '선택한 부분 읽기'}</button>
        </div>

        {status && <p className="muted small" role="status">{status}</p>}
        {err && <p className="warn">{err}</p>}

        {preview && !busy && (
          <details className="muted small">
            <summary>글자 인식에 쓴 이미지 보기</summary>
            <img className="pvimg" src={preview} alt="인식에 사용한 흑백 이미지" />
          </details>
        )}

        {text && (
          <label>
            읽은 문장 (잘못 읽힌 글자는 고쳐 주세요)
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
          </label>
        )}

        <div className="actions">
          <button className="link" onClick={onClose}>닫기</button>
          <button className="primary" disabled={!text.trim() || busy} onClick={() => onUse(text.trim())}>이 문장 사용</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
