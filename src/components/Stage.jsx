import { useEffect, useRef } from 'react';
import { Engine } from '../engine/Engine.js';

// Khung 3D: tạo Engine một lần cho mỗi cảnh, gọi onReady để trang điều khiển.
export default function Stage({ def, onReady, onPick, className = '', children }) {
  const host = useRef(null);
  const eng = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    let e;
    try {
      e = new Engine(host.current, { onPick: (h) => pickRef.current && pickRef.current(h) });
    } catch (err) {
      host.current.classList.add('nogl');
      return undefined;
    }
    eng.current = e;
    e.load(def);
    if (onReady) onReady(e);
    return () => {
      e.dispose();
      eng.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def]);

  return (
    <div className={'stage ' + className} ref={host}>
      <p className="nogl-msg">Trình duyệt này không bật được WebGL nên không vẽ được cảnh 3D. Phụ đề và nội dung bài vẫn đọc được bên dưới.</p>
      <div className="zoom">
        <button type="button" onClick={() => eng.current && eng.current.zoomBy(1.2)} aria-label="Phóng to">+</button>
        <button type="button" onClick={() => eng.current && eng.current.zoomBy(1 / 1.2)} aria-label="Thu nhỏ">−</button>
        <button type="button" onClick={() => eng.current && eng.current.resetView()} aria-label="Đặt lại góc nhìn">⟲</button>
      </div>
      <p className="hint">Kéo để xoay</p>
      {children}
    </div>
  );
}
