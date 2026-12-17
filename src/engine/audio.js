import { hash } from './text.js';

// Đọc danh sách file thuyết minh đã tạo sẵn (public/audio/manifest.json).
// Chưa có file thì trang dùng giọng đọc của trình duyệt hoặc chỉ phụ đề.
let pending = null;
export function loadManifest() {
  if (!pending) {
    pending = fetch(import.meta.env.BASE_URL + 'audio/manifest.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return pending;
}

// Trả về mảng theo từng cảnh: { src, dur (giây), cues } hoặc null nếu cảnh đó chưa có file khớp lời hiện tại
export function tracksFor(man, L) {
  const list = man && man.lessons && man.lessons[L.id];
  return L.steps.map((s, i) => {
    const t = list && list[i];
    if (!t || t.h !== hash(s.say)) return null;
    return { src: import.meta.env.BASE_URL + t.f, dur: t.dur, cues: t.cues || null };
  });
}
