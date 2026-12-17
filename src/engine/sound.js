// Hiệu ứng âm thanh tạo bằng Web Audio (không cần file âm thanh)
let ac = null;
let acted = false;
export const sfxState = { on: true, vol: 1 };

if (typeof window !== 'undefined') {
  const mark = () => (acted = true);
  window.addEventListener('pointerdown', mark, { capture: true });
  window.addEventListener('keydown', mark, { capture: true });
}

function ctx() {
  if (!acted) return null;
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

// [kiểu sóng, tần số đầu, tần số cuối, thời lượng, âm lượng]
const S = {
  tick: ['triangle', 880, 860, 0.06, 0.05],
  blip: ['sine', 480, 920, 0.14, 0.045],
  ding: ['sine', 1046, 1046, 0.55, 0.08],
  thud: ['sine', 150, 50, 0.4, 0.25],
  err: ['square', 230, 140, 0.28, 0.04],
};

function tone(a, s, at) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = s[0];
  o.frequency.setValueAtTime(s[1], at);
  o.frequency.exponentialRampToValueAtTime(s[2], at + s[3]);
  g.gain.setValueAtTime(Math.max(0.0002, s[4] * sfxState.vol), at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + s[3]);
  o.connect(g);
  g.connect(a.destination);
  o.start(at);
  o.stop(at + s[3] + 0.03);
}

export function sfx(k) {
  if (!sfxState.on || sfxState.vol <= 0.01) return;
  const a = ctx();
  const s = S[k];
  if (!a || !s) return;
  const t = a.currentTime;
  tone(a, s, t);
  if (k === 'ding') tone(a, ['sine', 1568, 1568, 0.6, 0.06], t + 0.13);
  if (k === 'err') tone(a, ['square', 180, 110, 0.3, 0.035], t + 0.16);
}
