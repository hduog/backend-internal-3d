import { useEffect, useState } from 'react';
import Icon, { MOD_ICON } from './Icon.jsx';
import { LESSONS, MODULES } from '../data/index.js';

// Cây khoá học bên trái: nhóm bài, tiến độ từng nhóm, bài đang học
export default function Sidebar({ current, done, open, onClose }) {
  const curMod = current ? LESSONS.find((l) => l.id === current)?.m : null;
  const [exp, setExp] = useState(() => new Set(curMod ? [curMod] : Object.keys(MODULES)));
  useEffect(() => {
    if (curMod) setExp((s) => (s.has(curMod) ? s : new Set([...s, curMod])));
  }, [curMod]);
  const flip = (m) =>
    setExp((s) => {
      const nx = new Set(s);
      if (nx.has(m)) nx.delete(m);
      else nx.add(m);
      return nx;
    });
  const total = LESSONS.length;
  const dn = done.filter((d) => LESSONS.some((l) => l.id === d)).length;

  return (
    <>
      <div className={'scrim' + (open ? ' on' : '')} onClick={onClose} />
      <aside className={'side' + (open ? ' open' : '')} aria-label="Khoá học">
        <div className="sh">
          <Icon n="book" size={18} />
          <b>Khoá học</b>
          <span>{total} bài</span>
        </div>
        <nav className="tree">
          {Object.entries(MODULES).map(([m, info], mi) => {
            const ls = LESSONS.filter((l) => l.m === m);
            const c = ls.filter((l) => done.includes(l.id)).length;
            const isOpen = exp.has(m);
            return (
              <div key={m} className={'grp' + (m === curMod ? ' cur' : '')}>
                <button type="button" className="gh" onClick={() => flip(m)} aria-expanded={isOpen}>
                  <Icon n="chev" size={14} className={'tw' + (isOpen ? ' op' : '')} />
                  <span className={'gi c-' + info.color}>
                    <Icon n={MOD_ICON[m]} size={16} />
                  </span>
                  <span className="gt">
                    {String(mi + 1).padStart(2, '0')}. {info.name}
                  </span>
                  <span className="gc">
                    {c}/{ls.length}
                  </span>
                </button>
                {isOpen && (
                  <ul>
                    {ls.map((l) => {
                      const d = done.includes(l.id);
                      const on = l.id === current;
                      return (
                        <li key={l.id}>
                          <a href={'#/' + l.id} className={(on ? 'on ' : '') + (d ? 'done' : '')} aria-current={on ? 'page' : undefined} onClick={onClose}>
                            <span className="st">{d ? <Icon n="check" size={11} /> : null}</span>
                            <span className="lt">{l.title}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
        <div className="sprog" role="status" aria-label={`Tiến độ: ${dn} trên ${total} bài`}>
          <b>Tiến độ</b>
          <span className="pb">
            <i style={{ width: (dn / total) * 100 + '%' }} />
          </span>
          <span className="pn">
            {dn} / {total}
          </span>
        </div>
      </aside>
    </>
  );
}
