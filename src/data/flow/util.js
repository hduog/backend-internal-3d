// Gọn cách viết: ẩn hoặc hiện nhiều thứ trong một cảnh
export const hide = (...ids) => Object.fromEntries(ids.map((id) => [id, { o: 0 }]));
export const show = (...ids) => Object.fromEntries(ids.map((id) => [id, { o: 1 }]));
// Gộp nhiều nhóm thay đổi; cùng một id thì gộp thuộc tính chứ không ghi đè cả mục
export function merge(...parts) {
  const out = {};
  for (const p of parts) for (const id in p) out[id] = { ...(out[id] || {}), ...p[id] };
  return out;
}
