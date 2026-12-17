import { useCallback, useEffect, useMemo, useRef } from 'react';
import Stage from './Stage.jsx';
import { LESSONS, MODULES, PATHS, UPCOMING, SOURCE, byId } from '../data/index.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Bản đồ lộ trình: mỗi nhóm bài là một hòn đảo, mỗi bài là một trạm
function mapDef() {
  const objs = [];
  Object.keys(MODULES).forEach((m, i) => {
    const ls = LESSONS.filter((l) => l.m === m);
    const xs = ls.map((l) => l.map[0]);
    const zs = ls.map((l) => l.map[1]);
    const pad = 1.1;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad;
    const z0 = Math.min(...zs) - pad, z1 = Math.max(...zs) + pad;
    objs.push({ id: 'is-' + m, s: 'box', p: [(x0 + x1) / 2, 0, (z0 + z1) / 2], d: [x1 - x0, 0.3 + i * 0.02, z1 - z0], c: 'sand' });
  });
  LESSONS.forEach((l) => {
    objs.push({ id: 'st-' + l.id, s: 'box', p: [l.map[0], 0.3, l.map[1]], d: [1.1, l.map[2], 1.1], c: MODULES[l.m].color, t: l.title, href: '#' + l.id });
  });
  return { ext: [16, 9.5], plate: false, shift: 0.42, objs };
}

export default function Home({ done, pathId, setPathId }) {
  const def = useMemo(mapDef, []);
  const eng = useRef(null);
  const path = PATHS.find((p) => p.id === pathId) || PATHS[0];

  const paint = useCallback(() => {
    const e = eng.current;
    if (!e) return;
    LESSONS.forEach((l) => {
      const i = path.ids.indexOf(l.id);
      const n = i >= 0 ? String(i + 1) : '·';
      const mark = done.includes(l.id) ? ' ✓' : '';
      e.setLabel('st-' + l.id, l.title, `<b>${n}</b><span class="full"> ${esc(l.title)}</span>${mark}`);
      const ob = e.objs['st-' + l.id];
      if (ob && ob.lab) ob.lab.classList.toggle('off', i < 0);
    });
    e.setRoute(path.ids.map((id) => byId[id].map));
  }, [path, done]);

  const onReady = useCallback((e) => {
    eng.current = e;
    paint();
  }, [paint]);

  useEffect(() => {
    paint();
  }, [paint]);

  const next = path.ids.find((id) => !done.includes(id)) || path.ids[0];
  const count = path.ids.filter((id) => done.includes(id)).length;

  return (
    <main>
      <section className="hero">
        <Stage def={def} onReady={onReady} onPick={(h) => (location.hash = h)} className="map" />
        <div className="legend">
          <h1>Backend Internal, xem tận mắt</h1>
          <p className="lede">12 bài về database, bảo mật API, xử lý nền và Kafka. Mỗi bài là một mô hình 3D chạy từng bước, có thuyết minh tiếng Việt và âm thanh.</p>
          <div className="paths" role="group" aria-label="Chọn lộ trình">
            {PATHS.map((p) => (
              <button key={p.id} type="button" className={p.id === path.id ? 'on' : ''} aria-pressed={p.id === path.id} onClick={() => setPathId(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
          <p className="pnote">{path.note}</p>
          <div className="prog">
            <div className="bar"><i style={{ width: (count / path.ids.length) * 100 + '%' }} /></div>
            <span>{count}/{path.ids.length} bài đã học</span>
          </div>
          <a className="cta" href={'#' + next}>{count ? 'Học tiếp: ' : 'Bắt đầu: '}{byId[next].title}</a>
        </div>
      </section>

      <section className="band route">
        <h2>Lộ trình “{path.name}”</h2>
        <ol className="steps">
          {path.ids.map((id, i) => {
            const l = byId[id];
            return (
              <li key={id} className={done.includes(id) ? 'done' : ''}>
                <a href={'#' + id}>
                  <span className="no">Chặng {i + 1}</span>
                  <span className="tt">{l.title}</span>
                  <span className="meta">{MODULES[l.m].name} · {l.min} phút{done.includes(id) ? ' · đã học' : ''}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="band all">
        <h2>Tất cả bài học</h2>
        <div className="mods">
          {Object.entries(MODULES).map(([m, info]) => (
            <div key={m} className={'mod c-' + info.color}>
              <h3>{info.name}</h3>
              {LESSONS.filter((l) => l.m === m).map((l) => (
                <a key={l.id} href={'#' + l.id} className="card">
                  <strong>{l.title}{done.includes(l.id) ? ' ✓' : ''}</strong>
                  <span>{l.sub}</span>
                  <em>{l.steps.length} cảnh · {l.min} phút</em>
                </a>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="band soon">
        <h2>Sắp có</h2>
        <p>Các chủ đề còn lại trong mục lục của bài gốc. Mình sẽ làm thêm khi bạn muốn học tới.</p>
        <div className="soongrid">
          {UPCOMING.map((g) => (
            <div key={g.g}>
              <h3>{g.g}</h3>
              <ul>{g.items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <footer className="band foot">
        <p>
          Danh sách chủ đề lấy theo mục lục bài viết <a href={SOURCE.url} target="_blank" rel="noreferrer">“{SOURCE.title}”</a> của {SOURCE.author}. Phần giảng giải, mô hình và câu hỏi ở đây được viết lại từ kiến thức chung và tài liệu chính thức của MySQL, PostgreSQL và Kafka, không chép nội dung trả phí của bài gốc. Muốn bản đầy đủ, hãy đọc bài gốc.
        </p>
      </footer>
    </main>
  );
}
