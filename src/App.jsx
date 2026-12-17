import { useCallback, useEffect, useState } from 'react';
import Home from './components/Home.jsx';
import Lesson from './components/Lesson.jsx';
import { byId } from './data/index.js';
import { useLocal } from './useLocal.js';

const parse = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  return byId[h] ? h : '';
};

export default function App() {
  const [route, setRoute] = useState(parse);
  const [done, setDone] = useLocal('bi.done', []);
  const [pathId, setPathId] = useLocal('bi.path', 'moi-ra-truong');

  useEffect(() => {
    const f = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  useEffect(() => {
    document.title = route ? byId[route].title + ' · Học Backend Internal' : 'Học Backend Internal';
  }, [route]);

  const markDone = useCallback(
    (id, v = true) => setDone((d) => (v ? (d.includes(id) ? d : [...d, id]) : d.filter((x) => x !== id))),
    [setDone]
  );

  return (
    <>
      <nav className="top">
        <a href="#" className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 29 10.5v11L16 29 3 21.5v-11z" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <path d="M3 10.5 16 18l13-7.5M16 18v11" fill="none" stroke="var(--ink)" strokeWidth="1.6" />
            <circle cx="16" cy="11" r="2.6" fill="var(--mag)" />
          </svg>
          Học Backend Internal
        </a>
        <span className="tally">{done.length}/12 bài</span>
      </nav>
      {route ? <Lesson key={route} id={route} done={done} markDone={markDone} pathId={pathId} /> : <Home done={done} pathId={pathId} setPathId={setPathId} />}
    </>
  );
}
