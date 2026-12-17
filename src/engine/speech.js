// Thuyết minh tiếng Việt bằng Web Speech API của trình duyệt
let voice = null;
let current = null;
const listeners = new Set();
const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window;

function pick() {
  try {
    const vs = window.speechSynthesis.getVoices();
    voice = vs.find((v) => /^vi([-_]|$)/i.test(v.lang)) || null;
  } catch {
    voice = null;
  }
  listeners.forEach((f) => f(voice));
}

if (hasTTS) {
  pick();
  window.speechSynthesis.addEventListener?.('voiceschanged', pick);
}

export const getVoice = () => voice;
export const hasSpeech = () => hasTTS;
export function onVoice(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}

// Thời gian đọc ước lượng, dùng khi không có giọng đọc (chỉ chạy phụ đề)
export function estimate(text, rate = 1) {
  return (1000 + text.split(/\s+/).length * 340) / rate;
}

export function stop() {
  const c = current;
  current = null;
  if (c) c();
  if (hasTTS) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* bỏ qua */
    }
  }
}

export function say(text, { rate = 1, on = true, volume = 1 } = {}) {
  stop();
  return new Promise((res) => {
    const est = estimate(text, rate);
    let done = false;
    let guard;
    const fin = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      res();
    };
    current = fin;
    if (!on || !voice || !hasTTS) {
      guard = setTimeout(fin, est);
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = rate;
      u.volume = volume;
      u.onend = fin;
      u.onerror = fin;
      guard = setTimeout(fin, est * 1.8 + 4000);
      window.speechSynthesis.speak(u);
    } catch {
      guard = setTimeout(fin, est);
    }
  });
}
