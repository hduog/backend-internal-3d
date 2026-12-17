// Dùng chung cho trang web và script tạo giọng đọc (không phụ thuộc trình duyệt)

// Băm FNV-1a 32 bit: biết lời thuyết minh đã đổi so với file âm thanh hay chưa
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// Tách lời thành từng câu để làm phụ đề
export function sentences(text) {
  const out = [];
  const re = /[^.!?…]+(?:[.!?…]+|$)/g;
  let m;
  while ((m = re.exec(text))) {
    const s = m[0].trim();
    if (!s) continue;
    // không tách ở dấu chấm nằm giữa tên cấu hình hay số (min.insync.replicas, 8.0.13)
    if (out.length && /[A-Za-z0-9_]$/.test(out[out.length - 1].replace(/[.]$/, '')) && /^[a-z0-9_]/.test(s) && !/\s$/.test(text[m.index - 1] || ' ')) {
      out[out.length - 1] += s;
    } else out.push(s);
  }
  return out.length ? out : [text];
}

// Lời đọc cho giọng máy: đọc tên cấu hình có dấu chấm cho tự nhiên
export function spoken(text) {
  return text.replace(/([A-Za-z])\.([A-Za-z])/g, '$1 $2').replace(/([A-Za-z])\.([A-Za-z])/g, '$1 $2');
}
