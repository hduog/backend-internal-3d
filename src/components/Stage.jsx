import { useEffect, useRef } from 'react';
import { Engine } from '../engine/Engine.js';
import { Flow } from '../engine/Flow.js';
import Icon from './Icon.jsx';

// Khung cảnh isometric: tạo Engine một lần cho mỗi cảnh, gọi onReady để trang điều khiển.
export default function Stage({ def, onReady, onPick, className = '', children, tools = true }) {
  const host = useRef(null);
  const eng = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    const E = def.kind === 'flow' ? Flow : Engine;
    const e = new E(host.current, { onPick: (h) => pickRef.current && pickRef.current(h) });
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
    <div className={'stage ' + (def.kind === 'flow' ? 'is-flow ' : '') + className} ref={host}>
      {tools && (
        <div className="zoom" role="group" aria-label="Góc nhìn">
          <button type="button" onClick={() => eng.current && eng.current.zoomBy(1.2)} aria-label="Phóng to" title="Phóng to">
            <Icon n="plus" size={16} />
          </button>
          <button type="button" onClick={() => eng.current && eng.current.zoomBy(1 / 1.2)} aria-label="Thu nhỏ" title="Thu nhỏ">
            <Icon n="minus" size={16} />
          </button>
          <button type="button" onClick={() => eng.current && eng.current.resetView()} aria-label="Đặt lại góc nhìn" title="Đặt lại góc nhìn">
            <Icon n="rotate" size={16} />
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
