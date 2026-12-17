import { useCallback, useEffect, useMemo, useState } from 'react';
import Home from './components/Home.jsx';
import Lesson from './components/Lesson.jsx';
import Sidebar from './components/Sidebar.jsx';
import Search from './components/Search.jsx';
import Icon from './components/Icon.jsx';
import VoiceSamples from './components/VoiceSamples.jsx';
import { LESSONS, PATHS, byId } from './data/index.js';
import { useLocal } from './useLocal.js';

// Đọc địa chỉ: #/bai/3 (bài và cảnh), vẫn nhận kiểu cũ #bai
const parse = () => {
  const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [id, s] = raw.split('/');
  if (id === 'giong-mau') return { id: '', step: 0, page: id };
  if (!byId[id]) return { id: '', step: 0 };
  const n = parseInt(s, 10);
  return { id, step: n > 0 ? n - 1 : 0 };
};

const DEF = { rate: 1, vol: 1, muted: false, cc: true, voice: 'auto', sfx: true };

export default function App() {
  const [route, setRoute] = useState(() => ({ ...parse(), nav: 0 }));
  const [done, setDone] = useLocal('bi.done', []);
  const [pathId, setPathId] = useLocal('bi.path', 'moi-ra-truong');
  const [theme, setTheme] = useLocal('bi.theme', 'light');
  const [stored, setStored] = useLocal('bi.player', DEF);
  const [side, setSide] = useState(false);
  const [search, setSearch] = useState(false);
  const set = useMemo(() => ({ ...DEF, ...stored }), [stored]);
  const upd = useCallback((part) => setStored((s) => ({ ...DEF, ...s, ...part })), [setStored]);

  useEffect(() => {
    const f = () => {
      setRoute((r) => ({ ...parse(), nav: r.nav + 1 }));
      setSide(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.title = route.id ? byId[route.id].title + ' · Backend Internal' : 'Backend Internal, xem tận mắt';
  }, [route.id]);

  useEffect(() => {
    const f = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setSearch((v) => !v);
      } else if (e.key === '/' && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  const markDone = useCallback(
    (id, v = true) => setDone((d) => (v ? (d.includes(id) ? d : [...d, id]) : d.filter((x) => x !== id))),
    [setDone]
  );

  const path = PATHS.find((p) => p.id === pathId) || PATHS[0];
  const next = path.ids.find((id) => !done.includes(id)) || path.ids[0];
  const dn = done.filter((d) => byId[d]).length;

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="ib only-sm" onClick={() => setSide((v) => !v)} aria-label="Mở danh sách bài" aria-expanded={side}>
          <Icon n="menu" />
        </button>
        <a href="#/" className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 29 10.5v11L16 29 3 21.5v-11z" fill="var(--logo)" />
            <path d="M3 10.5 16 18l13-7.5v11L16 29 3 21.5z" fill="var(--logo-2)" />
            <path d="M16 18v11L3 21.5v-11z" fill="var(--logo-3)" />
            <circle cx="16" cy="10.6" r="2.4" fill="var(--paper)" />
          </svg>
          <span>
            <b>Backend Internal</b>
            <small>Xem tận mắt từng cơ chế</small>
          </span>
        </a>
        <nav className="tabs" aria-label="Mục chính">
          <a href="#/" className={route.id ? '' : 'on'}>
            <Icon n="map" size={16} /> Lộ trình
          </a>
          <a href={'#/' + next} className={route.id ? 'on' : ''}>
            <Icon n="play" size={14} /> Học tiếp
          </a>
        </nav>
        <span className="grow" />
        <button type="button" className="searchbox" onClick={() => setSearch(true)} aria-label="Tìm bài học">
          <Icon n="search" size={16} />
          <span>Tìm bài học…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <span className="tally" title="Số bài đã học">
          <Icon n="check" size={14} /> {dn}/{LESSONS.length}
        </span>
        <button type="button" className="ib" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'} title="Đổi nền sáng/tối">
          <Icon n={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </header>
      <div className="shell">
        <Sidebar current={route.id} done={done} open={side} onClose={() => setSide(false)} />
        <main className="main">
          {route.id ? (
            <Lesson key={route.id + ':' + route.nav} id={route.id} startStep={route.step} done={done} markDone={markDone} pathId={pathId} set={set} upd={upd} />
          ) : route.page === 'giong-mau' ? (
            <VoiceSamples />
          ) : (
            <Home done={done} pathId={pathId} setPathId={setPathId} />
          )}
        </main>
      </div>
      {search && <Search onClose={() => setSearch(false)} />}
    </div>
  );
}
