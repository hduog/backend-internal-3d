import { useEffect, useMemo, useRef, useState } from 'react';
import Icon, { MOD_ICON } from './Icon.jsx';
import { LESSONS, MODULES } from '../data/index.js';
import { TITLES } from '../data/titles.js';

const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

// Ô tìm bài (Ctrl K): tìm theo tên bài, mô tả và tên cảnh, gõ không dấu cũng được
export default function Search({ onClose }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inp = useRef(null);
  useEffect(() => inp.current?.focus(), []);
  const res = useMemo(() => {
    const k = norm(q.trim());
    const out = [];
    LESSONS.forEach((l) => {
      if (!k || norm(l.title + ' ' + l.sub).includes(k)) out.push({ href: '#/' + l.id, l, t: l.title, s: l.sub });
      if (k)
        (TITLES[l.id] || []).forEach((t, i) => {
          if (norm(t).includes(k) && !norm(l.title).includes(k)) out.push({ href: `#/${l.id}/${i + 1}`, l, t: `${t}`, s: `Cảnh ${i + 1} trong “${l.title}”` });
        });
    });
    return out.slice(0, 12);
  }, [q]);
  useEffect(() => setSel(0), [q]);
  const go = (r) => {
    location.hash = r.href;
    onClose();
  };
  return (
    <div className="palette-bg" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Tìm bài học">
        <div className="pin">
          <Icon n="search" />
          <input
            ref={inp}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm bài hoặc khái niệm: vacuum, jwt, offset…"
            aria-label="Tìm bài học"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSel((s) => Math.min(res.length - 1, s + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              } else if (e.key === 'Enter' && res[sel]) go(res[sel]);
              else if (e.key === 'Escape') onClose();
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="pres">
          {res.map((r, i) => (
            <li key={r.href}>
              <button type="button" className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => go(r)}>
                <span className={'gi c-' + MODULES[r.l.m].color}>
                  <Icon n={MOD_ICON[r.l.m]} size={16} />
                </span>
                <span className="pt">
                  <b>{r.t}</b>
                  <small>{r.s}</small>
                </span>
              </button>
            </li>
          ))}
          {!res.length && <li className="none">Chưa có bài nào khớp. Thử từ khác nhé.</li>}
        </ul>
      </div>
    </div>
  );
}
