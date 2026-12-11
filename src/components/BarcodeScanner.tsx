import { useEffect, useRef, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBack } from '../back';

interface Props {
  onFound: (isbn: string) => void;
  onClose: () => void;
}

// 책의 바코드는 978 또는 979 로 시작하는 13자리. 옆의 가격 바코드 등은 무시한다
const isIsbn = (code: string) => /^97[89]\d{10}$/.test(code);

// 읽는 도구가 커서 바코드를 쓸 때만 내려받는다
async function makeReader() {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
  return new BrowserMultiFormatReader(
    new Map<number, unknown>([
      [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]],
      [DecodeHintType.TRY_HARDER, true],
    ]),
  );
}

/** 카메라로 책 뒷표지의 바코드를 읽는다. 카메라를 못 쓰면 사진으로 */
export default function BarcodeScanner({ onFound, onClose }: Props) {
  useBack(true, onClose);
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onFound);
  found.current = onFound;
  const [noCamera, setNoCamera] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let live = true;
    let stop = () => {};
    (async () => {
      try {
        const reader = await makeReader();
        if (!live) return;
        const controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (result) => {
          const code = result?.getText() ?? '';
          if (!live || !isIsbn(code)) return;
          live = false;
          navigator.vibrate?.(60);
          found.current(code);
        });
        stop = () => controls.stop();
        if (!live) stop(); // 켜지는 사이에 닫았으면 바로 끈다
      } catch (e) {
        console.error(e);
        if (live) setNoCamera(true);
      }
    })();
    return () => {
      live = false;
      stop();
    };
  }, []);

  const fromPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMsg('바코드를 읽는 중…');
    const url = URL.createObjectURL(file);
    try {
      const code = (await (await makeReader()).decodeFromImageUrl(url)).getText();
      if (isIsbn(code)) found.current(code);
      else setMsg('책의 바코드(978로 시작)가 아니에요.');
    } catch {
      setMsg('바코드를 찾지 못했어요. 바코드가 크고 또렷하게 나오게 다시 찍어 주세요.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const stopEvent = (e: SyntheticEvent) => e.stopPropagation();
  return createPortal(
    <div className="overlay" onClick={(e) => { stopEvent(e); onClose(); }}>
      <div className="dialog scanner" onClick={stopEvent} role="dialog" aria-label="바코드로 책 찾기">
        <h2>바코드로 책 찾기</h2>
        {noCamera ? (
          <p className="warn" role="alert">카메라를 켜지 못했어요. 카메라 사용을 허용하거나, 바코드 사진을 골라 주세요.</p>
        ) : (
          <>
            <div className="camera">
              <video ref={video} muted playsInline />
              <i aria-hidden="true" />
            </div>
            <p className="muted small">책 뒷표지의 바코드를 네모 안에 맞춰 주세요.</p>
          </>
        )}
        {msg && <p className="muted small" role="status">{msg}</p>}
        <div className="actions">
          <button type="button" className="link" onClick={onClose}>닫기</button>
          <label className="ghost filebtn">
            사진으로 읽기
            <input type="file" accept="image/*" onChange={fromPhoto} />
          </label>
        </div>
      </div>
    </div>,
    document.body,
  );
}
