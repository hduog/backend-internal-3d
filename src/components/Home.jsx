import { useCallback, useEffect, useMemo, useRef } from 'react';
import Stage from './Stage.jsx';
import Icon, { MOD_ICON } from './Icon.jsx';
import { LESSONS, MODULES, PATHS, UPCOMING, SOURCE, byId } from '../data/index.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Bản đồ lộ trình: mỗi nhóm bài là một nền đất, mỗi bài là một trạm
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
    objs.push({ id: 'st-' + l.id, s: 'box', p: [l.map[0], 0.3, l.map[1]], d: [1.1, l.map[2], 1.1], c: MODULES[l.m].color, t: l.title, href: '#/' + l.id });
  });
  return { ext: [24, 16], plate: false, pad: 0.9, lift: -0.07, objs };
}

const PATH_ICON = { 'moi-ra-truong': 'sparkle', 'di-lam-1-2-nam': 'gearjob', 'hieu-ben-duoi': 'db' };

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

  const onReady = useCallback(
    (e) => {
      eng.current = e;
      paint();
    },
    [paint]
  );

  useEffect(() => {
    paint();
  }, [paint]);

  const next = path.ids.find((id) => !done.includes(id)) || path.ids[0];
  const count = path.ids.filter((id) => done.includes(id)).length;
  const mins = path.ids.reduce((a, id) => a + byId[id].min, 0);

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-txt">
          <p className="eyebrow">
            <Icon n="sparkle" size={15} /> {LESSONS.length} bài · {Object.keys(MODULES).length} nhóm · có thuyết minh tiếng Việt
          </p>
          <h1>
            Backend bên dưới, <em>xem tận mắt</em>
          </h1>
          <p className="lede">Index, khoá và giao dịch, PostgreSQL, Redis, JWT, job nền và Kafka, mỗi bài là một mô hình chạy từng cảnh như một đoạn video ngắn. Bấm phát, nghe giảng, kéo để xoay mô hình.</p>
        </div>
        <div className="paths" role="radiogroup" aria-label="Chọn lộ trình">
          {PATHS.map((p) => {
            const on = p.id === path.id;
            const c = p.ids.filter((id) => done.includes(id)).length;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={on} className={'pathcard' + (on ? ' on' : '')} onClick={() => setPathId(p.id)}>
                <span className="pi">
                  <Icon n={PATH_ICON[p.id] || 'map'} size={18} />
                </span>
                <b>{p.name}</b>
                <small>{p.note}</small>
                <span className="pm">
                  {p.ids.length} bài
                  {c ? ` · đã học ${c}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mapwrap">
        <div className="maphead">
          <div>
            <h2>Lộ trình “{path.name}”</h2>
            <p>
              {path.ids.length} chặng · khoảng {mins} phút · đã học {count}/{path.ids.length}
            </p>
          </div>
          <div className="bar" aria-hidden="true">
            <i style={{ width: (count / path.ids.length) * 100 + '%' }} />
          </div>
          <a className="btn primary" href={'#/' + next}>
            <Icon n="play" size={14} /> {count ? 'Học tiếp' : 'Bắt đầu'}: {byId[next].title}
          </a>
        </div>
        <Stage def={def} onReady={onReady} onPick={(h) => (location.hash = h)} className="map">
          <p className="maphint">
            <Icon n="rotate" size={14} /> Kéo để xoay · bấm vào trạm để mở bài
          </p>
        </Stage>
        <ol className="legs">
          {path.ids.map((id, i) => {
            const l = byId[id];
            const d = done.includes(id);
            return (
              <li key={id} className={(d ? 'done ' : '') + (id === next ? 'next' : '')}>
                <a href={'#/' + id}>
                  <span className="no">{d ? <Icon n="check" size={13} /> : i + 1}</span>
                  <span className="tt">{l.title}</span>
                  <span className={'tag c-' + MODULES[l.m].color}>{MODULES[l.m].name}</span>
                  <span className="mn">{l.min}′</span>
                </a>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="sec">
        <h2>Tất cả bài học</h2>
        <div className="mods">
          {Object.entries(MODULES).map(([m, info], mi) => {
            const ls = LESSONS.filter((l) => l.m === m);
            return (
              <div key={m} className={'mod c-' + info.color}>
                <div className="mh">
                  <span className="gi">
                    <Icon n={MOD_ICON[m]} size={18} />
                  </span>
                  <h3>
                    <small>{String(mi + 1).padStart(2, '0')}</small> {info.name}
                  </h3>
                  <span className="gc">
                    {ls.filter((l) => done.includes(l.id)).length}/{ls.length}
                  </span>
                </div>
                {ls.map((l) => (
                  <a key={l.id} href={'#/' + l.id} className={'lcard' + (done.includes(l.id) ? ' done' : '')}>
                    <strong>{l.title}</strong>
                    <span>{l.sub}</span>
                    <em>
                      <Icon n="play" size={11} /> {l.steps.length} cảnh · {l.min} phút
                      {done.includes(l.id) && (
                        <b>
                          <Icon n="check" size={12} /> Đã học
                        </b>
                      )}
                    </em>
                  </a>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {UPCOMING.length > 0 && (
      <section className="sec soon">
        <h2>Sắp có</h2>
        <p className="muted">Các chủ đề còn lại trong mục lục của bài gốc. Mình sẽ làm thêm khi bạn muốn học tới.</p>
        <div className="soongrid">
          {UPCOMING.map((g) => (
            <div key={g.g} className="sg">
              <h3>{g.g}</h3>
              <ul>
                {g.items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      )}

      <footer className="foot">
        <p>
          Danh sách chủ đề lấy theo mục lục bài viết{' '}
          <a href={SOURCE.url} target="_blank" rel="noreferrer">
            “{SOURCE.title}”
          </a>{' '}
          của {SOURCE.author}. Phần giảng giải, mô hình và câu hỏi ở đây được viết lại từ kiến thức chung và tài liệu chính thức của MySQL, PostgreSQL và Kafka, không chép nội dung trả phí của bài gốc. Muốn bản đầy đủ, hãy đọc bài gốc.
        </p>
      </footer>
    </div>
  );
}
