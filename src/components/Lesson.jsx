import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Stage from './Stage.jsx';
import { byId, states, MODULES, PATHS, LESSONS } from '../data/index.js';
import { say, stop as stopSpeech, getVoice, onVoice, hasSpeech } from '../engine/speech.js';
import { sfx, sfxState } from '../engine/sound.js';
import { useLocal } from '../useLocal.js';

const Ico = {
  play: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>,
  pause: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z" /></svg>,
  prev: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.4v14H6zM20 5v14L9.5 12z" /></svg>,
  next: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 5H18v14h-2.4zM4 5v14l10.5-7z" /></svg>,
  again: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" /></svg>,
};

function Quiz({ quiz }) {
  const [ans, setAns] = useState({});
  return (
    <div className="quiz">
      {quiz.map((q, i) => (
        <div key={i} className="q">
          <p className="qq">{q.q}</p>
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
                  {a}
                </button>
              );
            })}
          </div>
          {ans[i] !== undefined && (
            <p className={'why ' + (ans[i] === q.k ? 'ok' : 'bad')}>
              {ans[i] === q.k ? 'Đúng. ' : 'Chưa đúng. '}
              {q.why}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Lesson({ id, done, markDone, pathId }) {
  const L = byId[id];
  const S = useMemo(() => states(L), [L]);
  const n = L.steps.length;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [rate, setRate] = useLocal('bi.rate', 1);
  const [voiceOn, setVoiceOn] = useLocal('bi.voice', true);
  const [fxOn, setFxOn] = useLocal('bi.sfx', true);
  const [voice, setVoice] = useState(getVoice());
  const [copied, setCopied] = useState(false);
  const eng = useRef(null);
  const first = useRef(true);

  useEffect(() => onVoice(setVoice), []);
  useEffect(() => {
    sfxState.on = fxOn;
  }, [fxOn]);
  useEffect(() => () => stopSpeech(), []);

  const def = useMemo(() => ({ ext: L.ext, objs: L.objs }), [L]);
  const onReady = useCallback((e) => {
    eng.current = e;
    e.apply(S[0], true);
  }, [S]);

  // Áp cảnh của bước hiện tại
  useEffect(() => {
    const e = eng.current;
    if (!e) return;
    if (first.current) {
      first.current = false;
      e.spawn(L.steps[0].go);
      return;
    }
    e.clearPk();
    e.apply(S[step]);
    e.spawn(L.steps[step].go, () => sfx('blip'));
    sfx(L.steps[step].fx || 'tick');
    if (step === n - 1) markDone(L.id);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Thuyết minh và tự chuyển bước khi đang phát
  useEffect(() => {
    if (!playing) {
      stopSpeech();
      return undefined;
    }
    let alive = true;
    let tm;
    say(L.steps[step].say, { rate, on: voiceOn }).then(() => {
      if (!alive) return;
      tm = setTimeout(() => {
        if (!alive) return;
        if (step < n - 1) setStep(step + 1);
        else {
          setPlaying(false);
          setEnded(true);
          markDone(L.id);
          sfx('ding');
        }
      }, 700);
    });
    return () => {
      alive = false;
      clearTimeout(tm);
    };
  }, [playing, step, rate, voiceOn]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(() => {
    setStarted(true);
    if (ended) {
      setEnded(false);
      if (step !== 0) setStep(0);
      else if (eng.current) {
        eng.current.apply(S[0], false);
        eng.current.spawn(L.steps[0].go, () => sfx('blip'));
      }
      setPlaying(true);
      return;
    }
    if (!playing && step === 0 && !started && eng.current) {
      eng.current.clearPk();
      eng.current.spawn(L.steps[0].go, () => sfx('blip'));
    }
    setPlaying((p) => !p);
  }, [ended, playing, step, n, started, S, L]);

  const go = useCallback((i) => {
    setStarted(true);
    setEnded(false);
    setStep(Math.max(0, Math.min(n - 1, i)));
  }, [n]);

  useEffect(() => {
    const f = (e) => {
      const tag = e.target.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'A') return;
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'ArrowRight') go(step + 1);
      else if (e.key === 'ArrowLeft') go(step - 1);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [toggle, go, step]);

  const path = PATHS.find((p) => p.id === pathId) || PATHS[0];
  const order = path.ids.includes(id) ? path.ids : LESSONS.map((l) => l.id);
  const at = order.indexOf(id);
  const prevL = at > 0 ? byId[order[at - 1]] : null;
  const nextL = at < order.length - 1 ? byId[order[at + 1]] : null;
  const isDone = done.includes(id);

  const copy = () => {
    navigator.clipboard?.writeText(L.code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {}
    );
  };

  return (
    <main className="lesson">
      <header className="lhead band">
        <a className="back" href="#">← Lộ trình</a>
        <p className={'mtag c-' + MODULES[L.m].color}>{MODULES[L.m].name} · {L.min} phút{isDone ? ' · đã học' : ''}</p>
        <h1>{L.title}</h1>
        <p className="lsub">{L.sub}</p>
      </header>

      <Stage def={def} onReady={onReady} className="scene">
        {!started && (
          <button type="button" className="bigplay" onClick={toggle}>
            {Ico.play}
            <span>Xem bài học</span>
          </button>
        )}
      </Stage>

      <section className="player band" aria-label="Trình phát bài học">
        <p className="cap" aria-live="polite">
          <span className="sn">Cảnh {step + 1}/{n}</span>
          {L.steps[step].say}
        </p>
        <div className="tl" role="group" aria-label="Các cảnh">
          {L.steps.map((s, i) => (
            <button key={i} type="button" className={i < step ? 'past' : i === step ? 'now' : ''} onClick={() => go(i)} aria-label={'Cảnh ' + (i + 1)} />
          ))}
        </div>
        <div className="ctrl">
          <button type="button" className="ib" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Cảnh trước">{Ico.prev}</button>
          <button type="button" className="ib main" onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Phát'}>
            {playing ? Ico.pause : ended ? Ico.again : Ico.play}
          </button>
          <button type="button" className="ib" onClick={() => go(step + 1)} disabled={step === n - 1} aria-label="Cảnh sau">{Ico.next}</button>
          <label className="sel">
            Tốc độ
            <select id="rate" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
              <option value={0.8}>0,8×</option>
              <option value={1}>1×</option>
              <option value={1.25}>1,25×</option>
              <option value={1.5}>1,5×</option>
            </select>
          </label>
          <label className="tg">
            <input id="voice" type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} /> Giọng đọc
          </label>
          <label className="tg">
            <input id="sfx" type="checkbox" checked={fxOn} onChange={(e) => setFxOn(e.target.checked)} /> Hiệu ứng âm thanh
          </label>
        </div>
        <p className="vnote">
          {voice
            ? `Giọng đọc: ${voice.name}. Phím tắt: cách để phát hoặc dừng, mũi tên trái phải để chuyển cảnh.`
            : hasSpeech()
              ? 'Máy này chưa có giọng đọc tiếng Việt, nên bài chạy kèm phụ đề theo thời gian. Bạn có thể cài giọng Tiếng Việt trong cài đặt giọng nói của hệ điều hành; trình duyệt Microsoft Edge thường có sẵn.'
              : 'Trình duyệt này không hỗ trợ đọc thành tiếng, nên bài chạy kèm phụ đề theo thời gian.'}
        </p>
      </section>

      <section className="band notes">
        <div className="grid3">
          <div>
            <h2>Ghi nhớ</h2>
            <ul className="keys">{L.keys.map((k) => <li key={k}>{k}</li>)}</ul>
          </div>
          <div className="codebox">
            <div className="ch">
              <h2>Thử trên máy</h2>
              <button type="button" className="copy" onClick={copy}>{copied ? 'Đã chép' : 'Chép'}</button>
            </div>
            <pre><code>{L.code}</code></pre>
          </div>
          <div>
            <h2>Kiểm tra nhanh</h2>
            <Quiz quiz={L.quiz} />
          </div>
        </div>
        <div className="lnav">
          {prevL ? <a href={'#' + prevL.id}>← {prevL.title}</a> : <span />}
          <button type="button" className={'mark' + (isDone ? ' on' : '')} onClick={() => markDone(id, !isDone)}>
            {isDone ? 'Đã học ✓' : 'Đánh dấu đã học'}
          </button>
          {nextL ? <a href={'#' + nextL.id} className="nx">{nextL.title} →</a> : <a href="#" className="nx">Về lộ trình →</a>}
        </div>
      </section>
    </main>
  );
}
