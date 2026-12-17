import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { estimate, getVoice, say, stop as stopSpeech } from '../engine/speech.js';
import { sfx, sfxState } from '../engine/sound.js';
import { sentences, spoken } from '../engine/text.js';

export const PAD = 700; // khoảng nghỉ sau mỗi cảnh (ms)

// Trình phát bài học: một dòng thời gian ghép từ các cảnh.
// Có file giọng tạo sẵn thì phát file; chưa có thì dùng giọng trình duyệt hoặc chỉ phụ đề.
export function usePlayer({ L, sts, engRef, tracks, set, initialStep = 0, onStep, onEnd }) {
  const n = L.steps.length;

  // thời lượng từng cảnh tính theo thời gian gốc (tốc độ 1x)
  const durs = useMemo(
    () => L.steps.map((s, i) => (tracks[i] ? tracks[i].dur * 1000 : estimate(spoken(s.say), 1))),
    [L, tracks]
  );
  const starts = useMemo(() => {
    const a = [];
    let t = 0;
    durs.forEach((d) => {
      a.push(t);
      t += d + PAD;
    });
    return a;
  }, [durs]);
  const total = starts[n - 1] + durs[n - 1] + PAD;

  // mốc phụ đề cho từng cảnh: [{ text, a, b }] tính bằng ms trong cảnh
  const cues = useMemo(
    () =>
      L.steps.map((s, i) => {
        const ss = sentences(s.say);
        const tc = tracks[i] && tracks[i].cues;
        if (tc && tc.length === ss.length) return ss.map((text, k) => ({ text, a: tc[k][0] * 1000, b: tc[k][1] * 1000 }));
        const len = ss.reduce((x, y) => x + y.length, 0) || 1;
        let acc = 0;
        return ss.map((text) => {
          const a = (acc / len) * durs[i];
          acc += text.length;
          return { text, a, b: (acc / len) * durs[i] };
        });
      }),
    [L, tracks, durs]
  );

  const R = useRef({ step: initialStep, local: 0, playing: false, speechDone: true, last: 0, raf: 0, audio: null });
  const setRef = useRef(set);
  setRef.current = set;
  const cb = useRef({ onStep, onEnd });
  cb.current = { onStep, onEnd };

  const [ui, setUi] = useState({ step: initialStep, local: 0, playing: false, ended: false, started: false });
  const push = useCallback((extra = {}) => {
    const r = R.current;
    setUi((u) => ({ ...u, step: r.step, local: r.local, playing: r.playing, ...extra }));
  }, []);

  const audio = () => {
    const r = R.current;
    if (!r.audio && typeof Audio !== 'undefined') {
      r.audio = new Audio();
      r.audio.preload = 'auto';
    }
    return r.audio;
  };

  const mode = (i) => {
    const s = setRef.current;
    if (s.voice === 'off') return 'silent';
    if (tracks[i] && s.voice !== 'browser') return 'file';
    if (getVoice()) return 'speech';
    return 'silent';
  };

  const vol = () => (setRef.current.muted ? 0 : setRef.current.vol);

  const stopMedia = () => {
    const r = R.current;
    if (r.audio) r.audio.pause();
    stopSpeech();
    r.speechDone = true;
  };

  const startMedia = useCallback(
    (offset) => {
      const r = R.current;
      const i = r.step;
      const s = setRef.current;
      stopMedia();
      const m = mode(i);
      if (m === 'file' && offset < durs[i] - 50) {
        const a = audio();
        const src = tracks[i].src;
        if (!a.src.endsWith(src)) a.src = src;
        a.playbackRate = s.rate;
        a.volume = vol();
        try {
          a.currentTime = offset / 1000;
        } catch {
          /* chưa tải xong metadata */
        }
        a.play().catch(() => {
          r.fileFailed = true;
        });
        // tải trước cảnh kế
        if (tracks[i + 1]) {
          const pre = new Audio();
          pre.preload = 'auto';
          pre.src = tracks[i + 1].src;
        }
      } else if (m === 'speech' && offset < durs[i] - 50) {
        const cs = cues[i];
        let k = cs.findIndex((c) => offset < c.b);
        if (k < 0) k = cs.length - 1;
        r.speechDone = false;
        const token = (r.token = (r.token || 0) + 1);
        say(spoken(cs.slice(k).map((c) => c.text).join(' ')), { rate: s.rate, volume: vol() }).then(() => {
          if (R.current.token === token) R.current.speechDone = true;
        });
        // đồng hồ bắt đầu từ đầu câu đang đọc
        r.local = Math.min(offset, cs[k].a);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [durs, tracks, cues]
  );

  // chuyển cảnh: dựng trạng thái 3D, bắn gói tin, phát hiệu ứng
  const enter = useCallback(
    (i, offset = 0, smooth = false) => {
      const r = R.current;
      const prev = r.step;
      r.step = Math.max(0, Math.min(n - 1, i));
      r.local = offset;
      const e = engRef.current;
      const st = L.steps[r.step];
      if (e) {
        e.clearPk();
        e.apply(sts[r.step], !smooth);
        if (offset < 400) e.spawn(st.go, () => sfx('blip'));
      }
      if (offset < 400) {
        if (st.fx) setTimeout(() => sfx(st.fx), smooth ? 450 : 0);
        else if (prev !== r.step) sfx('tick');
      }
      if (r.playing) startMedia(offset);
      cb.current.onStep && cb.current.onStep(r.step);
      push({ ended: false });
    },
    [n, L, sts, engRef, startMedia, push]
  );

  const tick = useCallback(
    (ts) => {
      const r = R.current;
      if (!r.playing) return;
      r.raf = requestAnimationFrame(tick);
      const dt = Math.min(250, ts - (r.last || ts)) * setRef.current.rate;
      r.last = ts;
      const i = r.step;
      const m = mode(i);
      const a = r.audio;
      if (m === 'file' && a && !a.ended && !a.paused && !r.fileFailed) {
        r.local = a.currentTime * 1000;
      } else if (m === 'file' && a && !a.ended && a.paused && !r.fileFailed && r.local < durs[i] - 50) {
        // đang tải file: giữ nguyên
      } else {
        r.local += dt;
        if (m === 'speech' && !r.speechDone && r.local > durs[i]) r.local = durs[i];
      }
      if (r.local >= durs[i] + PAD) {
        if (i >= n - 1) {
          r.playing = false;
          r.local = durs[i] + PAD;
          stopMedia();
          push({ ended: true });
          cb.current.onEnd && cb.current.onEnd();
          return;
        }
        r.fileFailed = false;
        enter(i + 1, 0, true);
        return;
      }
      const now = performance.now();
      if (now - (r.lastPush || 0) > 90) {
        r.lastPush = now;
        push();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [durs, n, enter, push]
  );

  const play = useCallback(() => {
    const r = R.current;
    if (r.playing) return;
    r.playing = true;
    r.last = 0;
    r.fileFailed = false;
    setUi((u) => ({ ...u, started: true }));
    if (ui.ended || r.local >= durs[r.step] + PAD - 10) {
      enter(r.step >= n - 1 ? 0 : r.step + 1, 0, false);
    } else startMedia(r.local);
    cancelAnimationFrame(r.raf);
    r.raf = requestAnimationFrame(tick);
    push({ ended: false });
  }, [ui.ended, durs, n, enter, startMedia, tick, push]);

  const pause = useCallback(() => {
    const r = R.current;
    r.playing = false;
    cancelAnimationFrame(r.raf);
    stopMedia();
    push();
  }, [push]);

  const toggle = useCallback(() => (R.current.playing ? pause() : play()), [play, pause]);

  const seek = useCallback(
    (t) => {
      t = Math.max(0, Math.min(total - 1, t));
      let i = n - 1;
      while (i > 0 && starts[i] > t) i--;
      const off = Math.min(t - starts[i], durs[i] + PAD - 20);
      const r = R.current;
      if (i === r.step) {
        r.local = off;
        if (r.playing) startMedia(off);
        push({ ended: false });
      } else enter(i, off, Math.abs(i - r.step) === 1 && off < 400);
      setUi((u) => ({ ...u, started: true }));
    },
    [total, n, starts, durs, enter, startMedia, push]
  );

  const goStep = useCallback(
    (i) => {
      if (i < 0 || i >= n) return;
      enter(i, 0, Math.abs(i - R.current.step) === 1);
      setUi((u) => ({ ...u, started: true }));
    },
    [n, enter]
  );

  // đổi tốc độ, âm lượng, giọng khi đang phát
  useEffect(() => {
    const r = R.current;
    sfxState.vol = set.muted ? 0 : set.vol;
    sfxState.on = set.sfx;
    if (r.audio) {
      r.audio.volume = set.muted ? 0 : set.vol;
      r.audio.playbackRate = set.rate;
    }
  }, [set.muted, set.vol, set.rate, set.sfx]);

  const restartKey = set.voice + '|' + set.rate + '|' + (set.muted ? 0 : 1);
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const r = R.current;
    // giọng trình duyệt không đổi tốc độ giữa chừng được: đọc lại từ câu hiện tại
    if (r.playing && mode(r.step) !== 'file') startMedia(r.local);
    if (r.playing && mode(r.step) === 'file' && (!r.audio || r.audio.paused)) startMedia(r.local);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  useEffect(
    () => () => {
      const r = R.current;
      r.playing = false;
      cancelAnimationFrame(r.raf);
      stopMedia();
      if (r.audio) r.audio.src = '';
    },
    []
  );

  const t = starts[ui.step] + ui.local;
  const cs = cues[ui.step];
  const cue = cs.find((c) => ui.local < c.b) || cs[cs.length - 1];

  return { ui, durs, starts, total, t, cue, cues, play, pause, toggle, seek, goStep, enter, mode: mode(ui.step), R };
}
