import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Stage from './Stage.jsx';
import Icon, { MOD_ICON } from './Icon.jsx';
import { PAD, usePlayer } from './usePlayer.js';
import { LESSONS, MODULES, PATHS, byId, flowDef, states } from '../data/index.js';
import { TITLES } from '../data/titles.js';
import { getVoice, hasSpeech, onVoice } from '../engine/speech.js';
import { loadManifest, tracksFor } from '../engine/audio.js';
import { sfx } from '../engine/sound.js';

const RATES = [0.75, 1, 1.25, 1.5, 2];
const fmt = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const rateTxt = (r) => String(r).replace('.', ',') + '×';
const kind = (i, n) => (i === 0 ? 'Bối cảnh' : i === n - 1 ? 'Chốt lại' : 'Cơ chế');

function Quiz({ quiz }) {
  const [ans, setAns] = useState({});
  const done = Object.keys(ans).length;
  const right = quiz.filter((q, i) => ans[i] === q.k).length;
  return (
    <>
      <div className="qbar">
        <span>
          Đã làm <b>{done}/{quiz.length}</b>
          {done > 0 && (
            <>
              {' · '}đúng <b>{right}</b>
            </>
          )}
        </span>
        {done > 0 && (
          <button type="button" className="btn ghost sm" onClick={() => setAns({})}>
            <Icon n="rotate" size={14} /> Làm lại
          </button>
        )}
      </div>
      <div className="qprog" aria-hidden="true">
        {quiz.map((q, i) => (
          <i key={i} className={ans[i] === undefined ? '' : ans[i] === q.k ? 'ok' : 'bad'} />
        ))}
      </div>
      <div className="quiz">
        {quiz.map((q, i) => (
          <div key={i} className="q">
            <p className="qq">
              <span className="qn">{i + 1}</span>
              {q.q}
            </p>
            <div className="opts">
              {q.a.map((a, j) => {
                const picked = ans[i] === j;
                const cls = ans[i] === undefined ? '' : j === q.k ? 'ok' : picked ? 'bad' : 'dim';
                return (
                  <button
                    key={j}
                    type="button"
                    className={cls}
                    disabled={ans[i] !== undefined}
                    onClick={() => {
                      setAns((s) => ({ ...s, [i]: j }));
                      sfx(j === q.k ? 'ding' : 'err');
                    }}
                  >
                    <span className="ol">{String.fromCharCode(65 + j)}</span>
                    {a}
                  </button>
                );
              })}
            </div>
            {ans[i] !== undefined && (
              <p className={'why ' + (ans[i] === q.k ? 'ok' : 'bad')}>
                <strong>{ans[i] === q.k ? 'Đúng. ' : 'Chưa đúng. '}</strong>
                {q.why}
              </p>
            )}
          </div>
        ))}
      </div>
      {done === quiz.length && (
        <p className={'qdone ' + (right >= Math.ceil(quiz.length * 0.8) ? 'ok' : '')}>
          {right >= Math.ceil(quiz.length * 0.8)
            ? `Đúng ${right}/${quiz.length} câu. Bạn đã nắm chắc bài này.`
            : `Đúng ${right}/${quiz.length} câu. Xem lại các cảnh liên quan tới câu sai rồi bấm Làm lại.`}
        </p>
      )}
    </>
  );
}

function Practice({ p }) {
  return (
    <div className="prac">
      <p className="prac-why">{p.why}</p>
      <div className="prac-scene">
        <span className="prac-k">Tình huống</span>
        <p>{p.scene}</p>
      </div>
      <h3>Trong dự án thường làm thế này</h3>
      <ul className="prac-how">
        {p.how.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
      {p.code && (
        <pre>
          <code>{p.code}</code>
        </pre>
      )}
      <h3>Lỗi hay gặp</h3>
      <ul className="prac-bad">
        {p.mistakes.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

// Thanh thời gian chia đoạn theo cảnh, kéo để tua
function Seek({ p, titles }) {
  const bar = useRef(null);
  const [hover, setHover] = useState(null);
  const [drag, setDrag] = useState(null);
  const at = (e) => {
    const r = bar.current.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    return { u, t: u * p.total };
  };
  const stepAt = (t) => {
    let i = p.starts.length - 1;
    while (i > 0 && p.starts[i] > t) i--;
    return i;
  };
  const shown = drag ? drag.t : p.t;
  return (
    <div
      className={'seek' + (drag ? ' drag' : '')}
      ref={bar}
      role="slider"
      tabIndex={0}
      aria-label="Thanh thời gian"
      aria-valuemin={0}
      aria-valuemax={Math.round(p.total / 1000)}
      aria-valuenow={Math.round(p.t / 1000)}
      aria-valuetext={fmt(p.t) + ' trên ' + fmt(p.total)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(at(e));
      }}
      onPointerMove={(e) => {
        const a = at(e);
        setHover(a);
        if (drag) setDrag(a);
      }}
      onPointerUp={(e) => {
        if (drag) p.seek(at(e).t);
        setDrag(null);
      }}
      onPointerLeave={() => setHover(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          p.seek(p.t + (e.key === 'ArrowRight' ? 5000 : -5000));
        }
      }}
    >
      <div className="segs">
        {p.durs.map((d, i) => {
          const a = p.starts[i], len = d + PAD;
          const fill = Math.max(0, Math.min(1, (shown - a) / len));
          return (
            <div key={i} className={'seg' + (i === stepAt(shown) ? ' cur' : '')} style={{ flexGrow: len }}>
              <i className="buf" />
              <i className="fill" style={{ transform: `scaleX(${fill})` }} />
            </div>
          );
        })}
      </div>
      <span className="knob" style={{ left: (shown / p.total) * 100 + '%' }} />
      {hover && (
        <span className="tip" style={{ left: hover.u * 100 + '%' }}>
          <b>{fmt(hover.t)}</b> Cảnh {stepAt(hover.t) + 1}: {titles[stepAt(hover.t)]}
        </span>
      )}
    </div>
  );
}

function Menu({ set, upd, hasFile, voiceName, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const f = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !e.target.closest('.menu-btn')) onClose();
    };
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', f);
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('pointerdown', f);
      window.removeEventListener('keydown', k);
    };
  }, [onClose]);
  const voices = [
    ['auto', hasFile ? 'Giọng tạo sẵn' : 'Tự động'],
    ['browser', 'Giọng trình duyệt'],
    ['off', 'Tắt, chỉ phụ đề'],
  ];
  return (
    <div className="menu" ref={ref} role="dialog" aria-label="Cài đặt trình phát">
      <div className="mrow">
        <span>Tốc độ</span>
        <div className="chips">
          {RATES.map((r) => (
            <button key={r} type="button" className={set.rate === r ? 'on' : ''} onClick={() => upd({ rate: r })}>
              {rateTxt(r)}
            </button>
          ))}
        </div>
      </div>
      <div className="mrow">
        <span>Giọng đọc</span>
        <div className="chips">
          {voices.map(([k, t]) => (
            <button key={k} type="button" className={set.voice === k ? 'on' : ''} onClick={() => upd({ voice: k })}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <p className="mnote">{voiceName}</p>
      <label className="mrow sw">
        <span>Hiệu ứng âm thanh</span>
        <input type="checkbox" checked={set.sfx} onChange={(e) => upd({ sfx: e.target.checked })} />
      </label>
      <label className="mrow sw">
        <span>Phụ đề</span>
        <input type="checkbox" checked={set.cc} onChange={(e) => upd({ cc: e.target.checked })} />
      </label>
    </div>
  );
}

const KEYS = [
  ['Space / K', 'Phát hoặc tạm dừng'],
  ['← →', 'Cảnh trước, cảnh sau'],
  ['J / L', 'Lùi hoặc tới 5 giây'],
  ['1 … 9', 'Nhảy tới cảnh'],
  ['M', 'Tắt hoặc bật tiếng'],
  ['C', 'Phụ đề'],
  ['F', 'Toàn màn hình'],
  ['< >', 'Giảm hoặc tăng tốc độ'],
  ['?', 'Bảng phím tắt'],
];

export default function Lesson({ id, startStep, done, markDone, pathId, set, upd }) {
  const L = byId[id];
  const n = L.steps.length;
  const titles = TITLES[id] || L.steps.map((_, i) => 'Cảnh ' + (i + 1));
  const sts = useMemo(() => states(L), [L]);
  const def = useMemo(() => (L.kind === 'flow' ? flowDef(L) : { ext: L.ext, objs: L.objs }), [L]);
  const eng = useRef(null);
  const box = useRef(null);
  const [man, setMan] = useState(null);
  const [voice, setVoice] = useState(getVoice());
  const [menu, setMenu] = useState(false);
  const [keys, setKeys] = useState(false);
  const [fs, setFs] = useState(false);
  const [copied, setCopied] = useState(false);
  const [vHover, setVHover] = useState(false);
  const init = Math.max(0, Math.min(n - 1, startStep || 0));

  useEffect(() => onVoice(setVoice), []);
  useEffect(() => {
    let live = true;
    loadManifest().then((m) => live && setMan(m));
    return () => {
      live = false;
    };
  }, []);
  const tracks = useMemo(() => tracksFor(man, L), [man, L]);
  const hasFile = tracks.some(Boolean);

  const onStep = useCallback(
    (i) => {
      history.replaceState(null, '', '#/' + id + '/' + (i + 1));
      if (i === n - 1) markDone(id, true);
    },
    [id, n, markDone]
  );
  const p = usePlayer({ L, sts, engRef: eng, tracks, set, initialStep: init, onStep });
  const { ui } = p;
  const step = ui.step;

  const onReady = useCallback(
    (e) => {
      eng.current = e;
      e.apply(sts[p.R.current.step], true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sts]
  );

  const toggleFs = useCallback(() => {
    const el = box.current;
    if (!document.fullscreenElement) (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    else (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
  }, []);
  useEffect(() => {
    const f = () => setFs(document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  // phím tắt
  useEffect(() => {
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = e.key;
      const onBtn = tag === 'BUTTON' || tag === 'A';
      if (k === ' ' || k === 'k' || k === 'K') {
        if (onBtn && k === ' ') return;
        e.preventDefault();
        p.toggle();
      } else if (k === 'ArrowRight') p.goStep(step + 1);
      else if (k === 'ArrowLeft') p.goStep(step - 1);
      else if (k === 'l' || k === 'L') p.seek(p.t + 5000);
      else if (k === 'j' || k === 'J') p.seek(p.t - 5000);
      else if (k === 'm' || k === 'M') upd({ muted: !set.muted });
      else if (k === 'c' || k === 'C') upd({ cc: !set.cc });
      else if (k === 'f' || k === 'F') toggleFs();
      else if (k === '?') setKeys((v) => !v);
      else if (k === '>' || k === '.') upd({ rate: RATES[Math.min(RATES.length - 1, RATES.indexOf(set.rate) + 1)] || 1 });
      else if (k === '<' || k === ',') upd({ rate: RATES[Math.max(0, RATES.indexOf(set.rate) - 1)] || 1 });
      else if (/^[1-9]$/.test(k)) p.goStep(Number(k) - 1);
      else if (k === 'Escape') {
        setKeys(false);
        setMenu(false);
      } else return;
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [p, step, set, upd, toggleFs]);

  const path = PATHS.find((x) => x.id === pathId) || PATHS[0];
  const order = path.ids.includes(id) ? path.ids : LESSONS.map((l) => l.id);
  const at = order.indexOf(id);
  const prevL = at > 0 ? byId[order[at - 1]] : null;
  const nextL = at < order.length - 1 ? byId[order[at + 1]] : null;
  const isDone = done.includes(id);
  const mod = MODULES[L.m];
  const lessonNo = LESSONS.indexOf(L) + 1;
  const learned = L.keys.map((_, k) => step >= Math.round(((k + 1) / L.keys.length) * (n - 1)));

  const voiceName = hasFile
    ? set.voice === 'auto'
      ? `Đang dùng giọng ${man.voice?.name || 'tạo sẵn'} đã tạo sẵn.`
      : 'Bài này có sẵn giọng tạo sẵn, chọn "Giọng tạo sẵn" để nghe.'
    : voice
      ? `Bài này chưa có file giọng tạo sẵn, đang dùng giọng ${voice.name} của trình duyệt.`
      : hasSpeech()
        ? 'Bài này chưa có file giọng tạo sẵn và máy chưa có giọng tiếng Việt, nên chạy bằng phụ đề.'
        : 'Bài này chưa có file giọng tạo sẵn, nên chạy bằng phụ đề.';

  const copy = () => {
    navigator.clipboard?.writeText(L.code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {}
    );
  };

  const vol = set.muted ? 0 : set.vol;

  return (
    <div className="lesson">
      <div className="lmain">
        <header className="lhead">
          <div>
            <h1>{L.title}</h1>
            <p className="lsub">{L.sub}</p>
          </div>
          <nav className="crumb" aria-label="Vị trí">
            <a href="#/">
              <Icon n="map" size={15} /> Lộ trình
            </a>
            <span className={'mchip c-' + mod.color}>
              <Icon n={MOD_ICON[L.m]} size={15} /> {mod.name}
            </span>
          </nav>
        </header>

        <section
          className={'player' + (ui.playing ? ' playing' : '') + (fs ? ' fs' : '')}
          ref={box}
          aria-label="Trình phát bài học"
        >
          <Stage def={def} onReady={onReady} className="scene">
            <div className={'status' + (ui.playing ? ' on' : '')}>
              <span className="dot" />
              {ui.playing ? 'Đang phát' : ui.ended ? 'Đã xem xong' : 'Đang dừng'}
              <kbd>Space</kbd>
            </div>
            {set.cc && ui.started && (
              <p className="caption" aria-live="polite">
                <span>{p.cue.text}</span>
              </p>
            )}
            {!ui.started && (
              <button type="button" className="bigplay" onClick={p.play}>
                <span className="pc">
                  <Icon n="play" size={30} />
                </span>
                <span className="bt">
                  <b>Xem bài học</b>
                  <small>
                    {n} cảnh · {fmt(p.total)}
                  </small>
                </span>
              </button>
            )}
            {ui.ended && (
              <div className="endcard">
                <p className="ek">Xong bài {lessonNo}</p>
                <h3>{L.title}</h3>
                <div className="eb">
                  <button type="button" className="btn ghost" onClick={p.play}>
                    <Icon n="rotate" size={16} /> Xem lại
                  </button>
                  {nextL ? (
                    <a className="btn primary" href={'#/' + nextL.id}>
                      Bài tiếp: {nextL.title} <Icon n="chev" size={16} />
                    </a>
                  ) : (
                    <a className="btn primary" href="#/">
                      Về lộ trình <Icon n="chev" size={16} />
                    </a>
                  )}
                </div>
              </div>
            )}
          </Stage>

          <div className="controls">
            <Seek p={p} titles={titles} />
            <div className="crow">
              <button type="button" className="cb big" onClick={p.toggle} aria-label={ui.playing ? 'Tạm dừng' : 'Phát'} title={ui.playing ? 'Tạm dừng (K)' : 'Phát (K)'}>
                <Icon n={ui.playing ? 'pause' : ui.ended ? 'rotate' : 'play'} size={20} />
              </button>
              <button type="button" className="cb" onClick={() => p.goStep(step - 1)} disabled={step === 0} aria-label="Cảnh trước" title="Cảnh trước (←)">
                <Icon n="prev" />
              </button>
              <button type="button" className="cb" onClick={() => p.goStep(step + 1)} disabled={step === n - 1} aria-label="Cảnh sau" title="Cảnh sau (→)">
                <Icon n="next" />
              </button>
              <div className={'volume' + (vHover ? ' open' : '')} onMouseEnter={() => setVHover(true)} onMouseLeave={() => setVHover(false)}>
                <button type="button" className="cb" onClick={() => upd({ muted: !set.muted })} aria-label={set.muted ? 'Bật tiếng' : 'Tắt tiếng'} title="Tắt tiếng (M)">
                  <Icon n={vol === 0 ? 'mute' : 'vol'} />
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={vol}
                  aria-label="Âm lượng"
                  style={{ '--v': vol * 100 + '%' }}
                  onChange={(e) => upd({ vol: Number(e.target.value), muted: Number(e.target.value) === 0 })}
                  onFocus={() => setVHover(true)}
                  onBlur={() => setVHover(false)}
                />
              </div>
              <span className="time">
                {fmt(p.t)} <i>/</i> {fmt(p.total)}
              </span>
              <span className="chap">
                <i>·</i> Cảnh {step + 1}: {titles[step]}
              </span>
              <span className="grow" />
              <button type="button" className={'cb' + (set.cc ? ' on' : '')} onClick={() => upd({ cc: !set.cc })} aria-pressed={set.cc} aria-label="Phụ đề" title="Phụ đề (C)">
                <Icon n="cc" />
              </button>
              <div className="mwrap">
                <button type="button" className={'cb menu-btn' + (menu ? ' on' : '')} onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label="Cài đặt" title="Cài đặt">
                  <Icon n="gear" />
                  {set.rate !== 1 && <span className="badge">{rateTxt(set.rate)}</span>}
                </button>
                {menu && <Menu set={set} upd={upd} hasFile={hasFile} voiceName={voiceName} onClose={() => setMenu(false)} />}
              </div>
              <button type="button" className="cb hide-sm" onClick={() => setKeys((v) => !v)} aria-label="Phím tắt" title="Phím tắt (?)">
                <Icon n="key" />
              </button>
              <button type="button" className="cb" onClick={toggleFs} aria-label={fs ? 'Thoát toàn màn hình' : 'Toàn màn hình'} title="Toàn màn hình (F)">
                <Icon n={fs ? 'unfull' : 'full'} />
              </button>
            </div>
          </div>
          {keys && (
            <div className="keys-pop" role="dialog" aria-label="Phím tắt">
              <div className="kh">
                <b>Phím tắt</b>
                <button type="button" className="cb" onClick={() => setKeys(false)} aria-label="Đóng">
                  <Icon n="x" size={16} />
                </button>
              </div>
              <dl>
                {KEYS.map(([a, b]) => (
                  <div key={a}>
                    <dt>
                      <kbd>{a}</kbd>
                    </dt>
                    <dd>{b}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>

        <section className="extras">
          <div className="card codecard">
            <div className="ch">
              <h2>
                <Icon n="code" size={17} /> Thử trên máy
              </h2>
              <button type="button" className="btn ghost sm" onClick={copy}>
                <Icon n={copied ? 'check' : 'copy'} size={15} /> {copied ? 'Đã chép' : 'Chép'}
              </button>
            </div>
            <pre>
              <code>{L.code}</code>
            </pre>
          </div>
          {L.practice && (
            <div className="card praccard">
              <h2>
                <Icon n="work" size={17} /> Ứng dụng thực tế
              </h2>
              <Practice p={L.practice} />
            </div>
          )}
          <div className="card quizcard">
            <h2>
              <Icon n="quiz" size={17} /> Ôn tập {L.quiz.length} câu
            </h2>
            <Quiz key={id} quiz={L.quiz} />
          </div>
        </section>
      </div>

      <aside className="lside" aria-label="Cảnh hiện tại">
        <div className="card stepcard">
          <div className="sk">
            <span>
              Cảnh {step + 1} / {n}
            </span>
            <span className="kind">{(L.steps[step].tag || kind(step, n))}</span>
          </div>
          <h2>{titles[step]}</h2>
          <p>{L.steps[step].say}</p>
        </div>
        <div className="card learn">
          <h3>
            <Icon n="target" size={17} /> Bạn sẽ nắm được
            <span className="cnt">
              {learned.filter(Boolean).length}/{L.keys.length}
            </span>
          </h3>
          <ul>
            {L.keys.map((k, i) => (
              <li key={k} className={learned[i] ? 'got' : ''}>
                <span className="bx">{learned[i] && <Icon n="check" size={12} />}</span>
                {k}
              </li>
            ))}
          </ul>
          <button type="button" className={'btn sm ' + (isDone ? 'done' : 'ghost')} onClick={() => markDone(id, !isDone)}>
            <Icon n="check" size={15} /> {isDone ? 'Đã học xong' : 'Đánh dấu đã học'}
          </button>
        </div>
      </aside>

      <footer className="lbar">
        <div className="lmeta">
          <span className="li">
            <Icon n="book" size={17} />
          </span>
          <div>
            <small>
              Bài {lessonNo} / {LESSONS.length} <i>·</i> <Icon n="clock" size={12} /> {L.min} phút
            </small>
            <strong>{L.title}</strong>
          </div>
        </div>
        <nav className="schips" aria-label="Các cảnh">
          {titles.map((t, i) => (
            <button key={i} type="button" className={i === step ? 'on' : i < step ? 'past' : ''} onClick={() => p.goStep(i)} aria-label={'Cảnh ' + (i + 1) + ': ' + t} aria-current={i === step ? 'step' : undefined}>
              <span className="no">{i + 1}</span>
              {i === step && <span className="tt">{t}</span>}
            </button>
          ))}
        </nav>
        <div className="lnav">
          {step > 0 ? (
            <button type="button" className="btn ghost" onClick={() => p.goStep(step - 1)}>
              <Icon n="chevL" size={16} /> Trước
            </button>
          ) : prevL ? (
            <a className="btn ghost" href={'#/' + prevL.id} title={prevL.title}>
              <Icon n="chevL" size={16} /> Bài trước
            </a>
          ) : (
            <span />
          )}
          {step < n - 1 ? (
            <button type="button" className="btn primary" onClick={() => p.goStep(step + 1)}>
              Tiếp <Icon n="chev" size={16} />
            </button>
          ) : nextL ? (
            <a className="btn primary" href={'#/' + nextL.id} title={nextL.title}>
              Bài tiếp <Icon n="chev" size={16} />
            </a>
          ) : (
            <a className="btn primary" href="#/">
              Về lộ trình <Icon n="chev" size={16} />
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
