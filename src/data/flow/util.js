// Gọn cách viết: ẩn hoặc hiện nhiều thứ trong một cảnh
export const hide = (...ids) => Object.fromEntries(ids.map((id) => [id, { o: 0 }]));
export const show = (...ids) => Object.fromEntries(ids.map((id) => [id, { o: 1 }]));
