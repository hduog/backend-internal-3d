// Bộ vẽ sơ đồ luồng 2D bằng SVG: mỗi thứ có hình riêng dễ nhận ra (trình duyệt, máy chủ,
// database, message, log của partition…), mũi tên có màu theo loại, gói tin chạy dọc đường nối.
// Cùng giao diện với Engine: load, apply, spawn, clearPk, zoomBy, resetView, dispose.

const NS = 'http://www.w3.org/2000/svg';
const W = 960;
const H = 540;
const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

// Loại đường truyền: màu, tên trong chú thích, hình trên gói tin
export const KINDS = {
  req: { c: '#2f6fd0', n: 'Request đi', g: 'arrow' },
  res: { c: '#1e9b67', n: 'Phản hồi về', g: 'check' },
  msg: { c: '#e08a12', n: 'Message (sự kiện)', g: 'mail' },
  data: { c: '#7c55c9', n: 'Dữ liệu được chép', g: 'rows' },
  err: { c: '#d8453f', n: 'Lỗi, gửi lại', g: 'x' },
  read: { c: '#0e8f9e', n: 'Bên nhận tự kéo về', g: 'arrow' },
};
const TONE = { on: '#0e7c6b', ok: '#1e9b67', bad: '#d8453f', warn: '#d98a12', info: '#2f6fd0' };
const TAGS = {
  'Vấn đề': '#d8453f',
  'Ví von': '#7c55c9',
  'Cơ chế': '#0e7c6b',
  'Lỗi hay gặp': '#d98a12',
  'Cách phát hiện': '#2f6fd0',
  'Cách sửa': '#1e9b67',
  'Tóm lại': '#1e9b67',
};

const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const txt = (parent, x, y, s, cls, attrs = {}) => {
  const t = el('text', { x, y, class: cls, ...attrs }, parent);
  t.textContent = s;
  return t;
};
// Ngắt dòng theo số ký tự ước lượng
export function wrap(s, max) {
  const out = [];
  let line = '';
  String(s || '')
    .split(/\s+/)
    .forEach((w) => {
      if (!w) return;
      if (line && (line + ' ' + w).length > max) {
        out.push(line);
        line = w;
      } else line = line ? line + ' ' + w : w;
    });
  if (line) out.push(line);
  return out;
}
const lines = (parent, x, y, arr, lh, cls, anchor = 'middle') =>
  arr.forEach((s, i) => txt(parent, x, y + i * lh, s, cls, { 'text-anchor': anchor }));

// ----- biểu tượng nhỏ dùng trong hộp và gói tin -----
function glyph(g, kind, x, y, s, col) {
  const k = { stroke: col, fill: 'none', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  const h = s / 2;
  switch (kind) {
    case 'mail':
      el('rect', { x: x - h, y: y - h * 0.7, width: s, height: s * 0.7, rx: 2, ...k }, g);
      el('path', { d: `M${x - h} ${y - h * 0.7}L${x} ${y + h * 0.05}L${x + h} ${y - h * 0.7}`, ...k }, g);
      break;
    case 'arrow':
      el('path', { d: `M${x - h} ${y}H${x + h}M${x + h * 0.3} ${y - h * 0.6}L${x + h} ${y}L${x + h * 0.3} ${y + h * 0.6}`, ...k }, g);
      break;
    case 'check':
      el('path', { d: `M${x - h} ${y}L${x - h * 0.25} ${y + h * 0.7}L${x + h} ${y - h * 0.7}`, ...k }, g);
      break;
    case 'x':
      el('path', { d: `M${x - h * 0.7} ${y - h * 0.7}L${x + h * 0.7} ${y + h * 0.7}M${x + h * 0.7} ${y - h * 0.7}L${x - h * 0.7} ${y + h * 0.7}`, ...k }, g);
      break;
    case 'rows':
      for (let i = -1; i <= 1; i++) el('path', { d: `M${x - h} ${y + i * h * 0.6}H${x + h}`, ...k }, g);
      break;
    case 'code':
      el('path', { d: `M${x - h * 0.35} ${y - h * 0.7}L${x - h} ${y}L${x - h * 0.35} ${y + h * 0.7}M${x + h * 0.35} ${y - h * 0.7}L${x + h} ${y}L${x + h * 0.35} ${y + h * 0.7}`, ...k }, g);
      break;
    case 'bytes':
      txt(g, x, y + s * 0.18, '0101', 'fl-gl', { fill: col, 'font-size': s * 0.55, 'text-anchor': 'middle' });
      break;
    case 'hash':
      el('path', { d: `M${x - h * 0.3} ${y - h}L${x - h * 0.5} ${y + h}M${x + h * 0.5} ${y - h}L${x + h * 0.3} ${y + h}M${x - h} ${y - h * 0.35}H${x + h}M${x - h} ${y + h * 0.35}H${x + h}`, ...k }, g);
      break;
    case 'gear': {
      el('circle', { cx: x, cy: y, r: h * 0.45, ...k }, g);
      let d = '';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        d += `M${x + Math.cos(a) * h * 0.62} ${y + Math.sin(a) * h * 0.62}L${x + Math.cos(a) * h} ${y + Math.sin(a) * h}`;
      }
      el('path', { d, ...k }, g);
      break;
    }
    case 'send':
      el('path', { d: `M${x - h} ${y - h * 0.1}L${x + h} ${y - h * 0.8}L${x + h * 0.3} ${y + h}L${x - h * 0.05} ${y + h * 0.15}Z`, ...k }, g);
      break;
    case 'clock':
      el('circle', { cx: x, cy: y, r: h, ...k }, g);
      el('path', { d: `M${x} ${y - h * 0.6}V${y}L${x + h * 0.45} ${y + h * 0.3}`, ...k }, g);
      break;
    case 'box':
      el('path', { d: `M${x - h} ${y - h * 0.4}L${x} ${y - h}L${x + h} ${y - h * 0.4}V${y + h * 0.5}L${x} ${y + h}L${x - h} ${y + h * 0.5}Z M${x - h} ${y - h * 0.4}L${x} ${y + h * 0.1}L${x + h} ${y - h * 0.4} M${x} ${y + h * 0.1}V${y + h}`, ...k }, g);
      break;
    case 'shield':
      el('path', { d: `M${x} ${y - h}L${x + h} ${y - h * 0.55}V${y + h * 0.05}C${x + h} ${y + h * 0.6} ${x + h * 0.4} ${y + h * 0.9} ${x} ${y + h}C${x - h * 0.4} ${y + h * 0.9} ${x - h} ${y + h * 0.6} ${x - h} ${y + h * 0.05}V${y - h * 0.55}Z`, ...k }, g);
      break;
    case 'eye':
      el('path', { d: `M${x - h} ${y}C${x - h * 0.5} ${y - h * 0.7} ${x + h * 0.5} ${y - h * 0.7} ${x + h} ${y}C${x + h * 0.5} ${y + h * 0.7} ${x - h * 0.5} ${y + h * 0.7} ${x - h} ${y}Z`, ...k }, g);
      el('circle', { cx: x, cy: y, r: h * 0.28, ...k }, g);
      break;
    case 'db':
      el('ellipse', { cx: x, cy: y - h * 0.6, rx: h * 0.8, ry: h * 0.3, ...k }, g);
      el('path', { d: `M${x - h * 0.8} ${y - h * 0.6}V${y + h * 0.6}C${x - h * 0.8} ${y + h} ${x + h * 0.8} ${y + h} ${x + h * 0.8} ${y + h * 0.6}V${y - h * 0.6}`, ...k }, g);
      break;
    case 'log':
      el('path', { d: `M${x - h} ${y - h * 0.5}H${x + h}V${y + h * 0.5}H${x - h}Z M${x - h * 0.33} ${y - h * 0.5}V${y + h * 0.5} M${x + h * 0.33} ${y - h * 0.5}V${y + h * 0.5}`, ...k }, g);
      break;
    default:
      el('circle', { cx: x, cy: y, r: h * 0.6, ...k }, g);
  }
}

// ----- vẽ từng loại nút; trả về kích thước để tính điểm nối -----
const DRAW = {
  client(g, n) {
    const w = 126, h = 86;
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 9, class: 'fl-body' }, g);
    el('path', { d: `M${-w / 2} ${-h / 2 + 20}H${w / 2}`, class: 'fl-edge' }, g);
    ['#e0625a', '#e8b13c', '#4cb36e'].forEach((c, i) => el('circle', { cx: -w / 2 + 13 + i * 11, cy: -h / 2 + 10, r: 3.6, fill: c }, g));
    el('rect', { x: -w / 2 + 48, y: -h / 2 + 5, width: w - 58, height: 10, rx: 5, class: 'fl-fill2' }, g);
    for (let i = 0; i < 3; i++) el('rect', { x: -w / 2 + 14, y: -h / 2 + 32 + i * 14, width: (i === 2 ? 0.5 : 0.85) * (w - 28), height: 7, rx: 3.5, class: 'fl-fill2' }, g);
    return { w, h, lab: 'below' };
  },
  user(g) {
    el('circle', { cx: 0, cy: -20, r: 15, class: 'fl-body' }, g);
    el('path', { d: 'M-28 30C-28 6 -14 -2 0 -2C14 -2 28 6 28 30Z', class: 'fl-body' }, g);
    return { w: 60, h: 80, lab: 'below' };
  },
  server(g, n) {
    const w = 104, h = 98;
    const tint = n.tint ? { fill: n.tint, 'fill-opacity': 0.14 } : {};
    for (let i = 0; i < 3; i++) {
      const y = -h / 2 + i * (h / 3);
      el('rect', { x: -w / 2, y, width: w, height: h / 3 - 4, rx: 7, class: 'fl-body' }, g);
      if (n.tint) el('rect', { x: -w / 2, y, width: w, height: h / 3 - 4, rx: 7, ...tint }, g);
      el('circle', { cx: -w / 2 + 13, cy: y + h / 6 - 2, r: 4, fill: i === 0 && n.st === 'bad' ? '#d8453f' : '#4cb36e' }, g);
      for (let k = 0; k < 4; k++) el('path', { d: `M${w / 2 - 44 + k * 9} ${y + 8}V${y + h / 3 - 12}`, class: 'fl-edge' }, g);
    }
    return { w, h, lab: 'below' };
  },
  db(g, n) {
    const w = 96, h = 106, ry = 14;
    const top = -h / 2 + ry;
    const bot = h / 2 - ry;
    el('path', { d: `M${-w / 2} ${top}V${bot}A${w / 2} ${ry} 0 0 0 ${w / 2} ${bot}V${top}`, class: 'fl-body' }, g);
    el('path', { d: `M${-w / 2} ${top}V${bot}A${w / 2} ${ry} 0 0 0 ${w / 2} ${bot}V${top}`, fill: n.tint || '#c0773f', 'fill-opacity': 0.16 }, g);
    el('path', { d: `M${-w / 2} ${top + 30}A${w / 2} ${ry} 0 0 0 ${w / 2} ${top + 30}M${-w / 2} ${top + 60}A${w / 2} ${ry} 0 0 0 ${w / 2} ${top + 60}`, class: 'fl-edge', fill: 'none' }, g);
    el('ellipse', { cx: 0, cy: top, rx: w / 2, ry, class: 'fl-body' }, g);
    el('ellipse', { cx: 0, cy: top, rx: w / 2, ry, fill: n.tint || '#c0773f', 'fill-opacity': 0.32 }, g);
    return { w, h, lab: 'below' };
  },
  cache(g, n) {
    const w = 100, h = 70;
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 12, class: 'fl-body' }, g);
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 12, fill: '#d8453f', 'fill-opacity': 0.12 }, g);
    el('path', { d: 'M6 -24L-12 4H2L-6 24L14 -6H0Z', fill: '#d8453f' }, g);
    return { w, h, lab: 'below' };
  },
  page(g, n) {
    const w = 74, h = 92, f = 16;
    el('path', { d: `M${-w / 2} ${-h / 2}H${w / 2 - f}L${w / 2} ${-h / 2 + f}V${h / 2}H${-w / 2}Z`, class: 'fl-body' }, g);
    el('path', { d: `M${w / 2 - f} ${-h / 2}V${-h / 2 + f}H${w / 2}`, class: 'fl-edge', fill: 'none' }, g);
    for (let i = 0; i < 4; i++) el('rect', { x: -w / 2 + 11, y: -h / 2 + 26 + i * 14, width: (i === 3 ? 0.5 : 1) * (w - 22), height: 6, rx: 3, class: 'fl-fill2' }, g);
    if (n.tag) txt(g, 0, h / 2 - 8, n.tag, 'fl-mono', { 'text-anchor': 'middle', 'font-size': 12 });
    return { w, h, lab: 'below' };
  },
  disk(g) {
    const w = 96, h = 66;
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 9, class: 'fl-body' }, g);
    el('circle', { cx: -12, cy: 0, r: 22, class: 'fl-edge', fill: 'none' }, g);
    el('circle', { cx: -12, cy: 0, r: 4, class: 'fl-ink' }, g);
    el('path', { d: 'M30 -20L8 6', class: 'fl-edge' }, g);
    return { w, h, lab: 'below' };
  },
  lock(g, n) {
    el('path', { d: 'M-16 -4V-16C-16 -36 16 -36 16 -16V-4', class: 'fl-edge', fill: 'none', 'stroke-width': 5 }, g);
    el('rect', { x: -26, y: -6, width: 52, height: 40, rx: 7, class: 'fl-body' }, g);
    el('circle', { cx: 0, cy: 12, r: 5, class: 'fl-ink' }, g);
    return { w: 56, h: 72, lab: 'below' };
  },
  clock(g) {
    el('circle', { cx: 0, cy: 0, r: 30, class: 'fl-body' }, g);
    el('path', { d: 'M0 -18V0L13 9', class: 'fl-edge', fill: 'none', 'stroke-width': 3 }, g);
    return { w: 64, h: 64, lab: 'below' };
  },
  // hộp xử lý: biểu tượng bên trái, chữ bên trong
  box(g, n) {
    const w = n.w || 156, h = n.h || 60;
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 11, class: 'fl-body' }, g);
    if (n.tint) el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 11, fill: n.tint, 'fill-opacity': 0.13 }, g);
    const gx = -w / 2 + 22;
    if (n.g) glyph(g, n.g, gx, 0, 20, n.tint || 'var(--soft)');
    const x0 = n.g ? -w / 2 + 42 : 0;
    const anchor = n.g ? 'start' : 'middle';
    const max = Math.floor((w - (n.g ? 52 : 18)) / 8);
    const t = wrap(n.t, max);
    const s = n.s ? wrap(n.s, Math.floor(max * 1.12)) : [];
    const total = t.length * 18 + s.length * 15;
    let y = -total / 2 + 13;
    t.forEach((v) => {
      txt(g, x0, y, v, 'fl-t', { 'text-anchor': anchor });
      y += 18;
    });
    s.forEach((v) => {
      txt(g, x0, y, v, 'fl-s', { 'text-anchor': anchor });
      y += 15;
    });
    return { w, h, lab: 'none' };
  },
  // log của một partition: dãy ô đánh số offset, ô đã ghi có màu
  log(g, n) {
    const cap = n.cap || 6, cw = 34, ch = 34, lw = n.t ? 36 : 0;
    const w = lw + cap * cw, h = ch;
    const x0 = -w / 2 + lw;
    if (n.t) txt(g, -w / 2 + lw / 2 - 2, 5, n.t, 'fl-t', { 'text-anchor': 'middle' });
    const items = n.items || [];
    for (let i = 0; i < cap; i++) {
      const it = items[i];
      const x = x0 + i * cw;
      const v = it && typeof it === 'object' ? it : it ? { v: it } : null;
      const col = v ? TONE[v.tone] || KINDS[v.k || 'msg'].c : null;
      el('rect', { x: x + 2, y: -h / 2, width: cw - 4, height: h, rx: 5, class: v ? '' : 'fl-slot', fill: col || undefined, 'fill-opacity': v ? 0.9 : undefined }, g);
      if (v) txt(g, x + cw / 2, 5, String(v.v).slice(0, 4), 'fl-cell', { 'text-anchor': 'middle' });
      if (n.offs !== false) txt(g, x + cw / 2, h / 2 + 13, String(i), 'fl-off', { 'text-anchor': 'middle' });
    }
    if (n.arrow !== false) el('path', { d: `M${x0 + cap * cw + 4} 0h10m-5 -5l5 5l-5 5`, class: 'fl-edge', fill: 'none' }, g);
    return { w: w + 14, h: h + 14, lab: n.s ? 'below' : 'none', labY: h / 2 + 30 };
  },
  // hộp gom lô: thanh đầy dần với các phong bì nhỏ
  batch(g, n) {
    const cap = n.cap || 4, cw = 26, pad = 8, lw = 50;
    const w = lw + cap * cw + pad * 2, h = 40;
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 9, class: 'fl-body' }, g);
    txt(g, -w / 2 + lw / 2 + 4, 5, n.t || '', 'fl-t', { 'text-anchor': 'middle' });
    const x0 = -w / 2 + lw + pad;
    el('rect', { x: x0 - 3, y: -h / 2 + 6, width: cap * cw + 6, height: h - 12, rx: 6, class: 'fl-slot' }, g);
    const k = Math.min(cap, n.n || 0);
    for (let i = 0; i < k; i++) glyph(g, 'mail', x0 + i * cw + cw / 2, 1, 17, n.full ? '#1e9b67' : KINDS.msg.c);
    return { w, h, lab: n.s ? 'below' : 'none', labY: h / 2 + 16 };
  },
  // bảng nhỏ: tiêu đề cột và vài dòng
  table(g, n) {
    const cols = n.cols || [];
    const rows = n.rows || [];
    const cw = n.cw || 70, rh = 24;
    const w = cols.length * cw, h = (rows.length + 1) * rh;
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 7, class: 'fl-body' }, g);
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: rh, rx: 7, class: 'fl-fill2' }, g);
    cols.forEach((c, i) => txt(g, -w / 2 + i * cw + cw / 2, -h / 2 + 16, c, 'fl-th', { 'text-anchor': 'middle' }));
    rows.forEach((r, j) => {
      const y = -h / 2 + (j + 1) * rh;
      const row = Array.isArray(r) ? { c: r } : r;
      if (row.tone) el('rect', { x: -w / 2 + 1, y, width: w - 2, height: rh, fill: TONE[row.tone], 'fill-opacity': 0.18 }, g);
      el('path', { d: `M${-w / 2} ${y}H${w / 2}`, class: 'fl-edge', 'stroke-width': 1 }, g);
      row.c.forEach((v, i) => txt(g, -w / 2 + i * cw + cw / 2, y + 16, String(v), 'fl-td', { 'text-anchor': 'middle' }));
    });
    return { w, h, lab: 'below' };
  },
};

function shape(n) {
  return DRAW[n.icon] ? n.icon : 'box';
}

export class Flow {
  constructor(host, opt = {}) {
    this.host = host;
    this.opt = opt;
    this.svg = el('svg', { class: 'flow', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
    host.prepend(this.svg);
    const defs = el('defs', {}, this.svg);
    for (const k in KINDS) {
      const m = el('marker', { id: 'fa-' + k, viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0 0L10 5L0 10Z', fill: KINDS[k].c }, m);
    }
    const f = el('filter', { id: 'flGlow', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
    el('feGaussianBlur', { stdDeviation: '7' }, f);
    this.root = el('g', {}, this.svg);
    this.gGroup = el('g', {}, this.root);
    this.gLink = el('g', {}, this.root);
    this.gBadge = el('g', {}, this.root);
    this.gNode = el('g', {}, this.root);
    this.gPk = el('g', {}, this.root);
    this.gNote = el('g', {}, this.root);
    this.gHud = el('g', {}, this.svg);
    this.items = {};
    this.packets = [];
    this.badges = [];
    this.active = new Set();
    this.view = { x: 0, y: 0, s: 1 };
    this.TW = reduce ? 120 : 700;
    this.t0 = -1e9;
    this.bindInput();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  load(def) {
    this.clearPk();
    this.def = def;
    this.items = {};
    [this.gGroup, this.gLink, this.gNode, this.gNote, this.gHud].forEach((g) => (g.innerHTML = ''));
    (def.groups || []).forEach((o) => this.make(o, 'group'));
    (def.links || []).forEach((o) => this.make(o, 'link'));
    (def.nodes || []).forEach((o) => this.make(o, 'node'));
    this.legend = def.legend || [];
    this.legendNames = def.legendNames || {};
    this.resetView();
  }

  make(o, type) {
    const parent = type === 'group' ? this.gGroup : type === 'link' ? this.gLink : this.gNode;
    const g = el('g', { class: 'fl-' + type }, parent);
    const it = { id: o.id, type, g, st: null, key: '', cur: { x: o.x || 0, y: o.y || 0, o: 0 }, from: null, to: null, pulse: -1e9 };
    it.from = { ...it.cur };
    it.to = { ...it.cur };
    this.items[o.id] = it;
  }

  // state: { id: thuộc tính đã cộng dồn, _s: thứ chỉ có trong cảnh này }
  apply(state, instant) {
    const now = performance.now();
    this.scene = state._s || {};
    for (const id in this.items) {
      const it = this.items[id];
      const s = state[id];
      if (!s) continue;
      const vis = s.o === undefined ? 1 : s.o;
      const key = JSON.stringify(s);
      const changed = key !== it.key;
      it.st = s;
      it.from = { ...it.cur };
      it.to = { x: s.x || 0, y: s.y || 0, o: vis };
      if (changed) {
        if (it.key && !instant && vis > 0.1 && it.cur.o > 0.1) it.pulse = now;
        it.key = key;
        it.dirty = true;
      }
    }
    if (instant) for (const id in this.items) this.items[id].cur = { ...this.items[id].to };
    this.t0 = instant ? -1e9 : now;
    this.drawAll(now, true);
    this.hud();
  }

  // ----- hình học -----
  size(id) {
    const it = this.items[id];
    return (it && it.sz) || { w: 60, h: 60 };
  }
  pos(id) {
    const it = this.items[id];
    return it ? it.cur : { x: 0, y: 0 };
  }
  edge(id, tx, ty) {
    const p = this.pos(id);
    const { w, h } = this.size(id);
    const dx = tx - p.x, dy = ty - p.y;
    if (!dx && !dy) return [p.x, p.y];
    const k = Math.min(w / 2 / Math.abs(dx || 1e-6), h / 2 / Math.abs(dy || 1e-6));
    const m = 6;
    const len = Math.hypot(dx, dy);
    return [p.x + dx * k + (dx / len) * m, p.y + dy * k + (dy / len) * m];
  }
  geom(a, b, bend = 0) {
    const A = this.pos(a), B = this.pos(b);
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const nx = -(B.y - A.y) / len, ny = (B.x - A.x) / len;
    const cx = mx + nx * bend, cy = my + ny * bend;
    const P = this.edge(a, bend ? cx : B.x, bend ? cy : B.y);
    const Q = this.edge(b, bend ? cx : A.x, bend ? cy : A.y);
    const d = bend ? `M${P[0].toFixed(1)} ${P[1].toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${Q[0].toFixed(1)} ${Q[1].toFixed(1)}` : `M${P[0].toFixed(1)} ${P[1].toFixed(1)}L${Q[0].toFixed(1)} ${Q[1].toFixed(1)}`;
    const mid = bend ? [0.25 * P[0] + 0.5 * cx + 0.25 * Q[0], 0.25 * P[1] + 0.5 * cy + 0.25 * Q[1]] : [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
    return { d, P, Q, mid, nx, ny };
  }
  findLink(a, b) {
    for (const id in this.items) {
      const it = this.items[id];
      if (it.type !== 'link' || !it.st) continue;
      if (it.st.a === a && it.st.b === b) return { it, rev: false };
      if (it.st.a === b && it.st.b === a) return { it, rev: true };
    }
    return null;
  }

  // ----- vẽ -----
  drawAll(now, force) {
    const raw = (now - this.t0) / this.TW;
    const moving = raw < 1.02;
    const k = ease(Math.min(1, Math.max(0, raw)));
    let any = false;
    for (const id in this.items) {
      const it = this.items[id];
      const c = it.cur, a = it.from, b = it.to;
      if (moving) {
        c.x = a.x + (b.x - a.x) * k;
        c.y = a.y + (b.y - a.y) * k;
        c.o = a.o + (b.o - a.o) * k;
      } else it.cur = { ...b };
    }
    const focus = this.scene && this.scene.focus ? new Set(this.scene.focus) : null;
    // nút và khung trước, đường nối sau vì cần kích thước nút
    for (const id in this.items) {
      const it = this.items[id];
      if (it.type === 'link' || !it.st) continue;
      if (it.dirty) {
        it.g.innerHTML = '';
        if (it.type === 'group') this.drawGroup(it);
        else this.drawNode(it);
        it.dirty = false;
        any = true;
      }
      const dim = focus && !focus.has(id) && it.type === 'node' ? 0.28 : 1;
      it.g.setAttribute('transform', it.type === 'group' ? '' : `translate(${it.cur.x.toFixed(1)} ${it.cur.y.toFixed(1)})`);
      it.g.style.opacity = String(it.cur.o * dim);
      it.g.style.display = it.cur.o < 0.02 ? 'none' : '';
      const pu = (now - it.pulse) / 900;
      if (it.ring) {
        it.ring.style.opacity = pu >= 0 && pu < 1 ? String(1 - pu) : '0';
        const sc = 1 + Math.max(0, Math.min(1, pu)) * 0.14;
        it.ring.setAttribute('transform', `scale(${sc.toFixed(3)})`);
      }
      if (pu < 1) any = true;
    }
    for (const id in this.items) {
      const it = this.items[id];
      if (it.type !== 'link' || !it.st) continue;
      const s = it.st;
      const A = this.items[s.a], B = this.items[s.b];
      const vis = Math.min(it.cur.o, A ? A.cur.o : 0, B ? B.cur.o : 0);
      it.g.style.display = vis < 0.02 ? 'none' : '';
      const dim = focus && !(focus.has(s.a) && focus.has(s.b)) ? 0.25 : 1;
      it.g.style.opacity = String(vis * dim);
      if (vis < 0.02 && !force) continue;
      if (moving || force || it.dirty) {
        this.drawLink(it);
        it.dirty = false;
      }
      it.g.classList.toggle('act', this.active.has(id));
    }
    return moving || any;
  }

  drawGroup(it) {
    const s = it.st;
    const g = it.g;
    el('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: 16, class: 'fl-frame' }, g);
    if (s.t) {
      const tw = s.t.length * 7.4 + 22;
      el('rect', { x: s.x + 14, y: s.y - 12, width: tw, height: 24, rx: 12, class: 'fl-gtag' }, g);
      txt(g, s.x + 25, s.y + 5, s.t, 'fl-gt');
    }
  }

  drawNode(it) {
    const s = it.st;
    const g = it.g;
    const tone = TONE[s.st];
    const sz = DRAW[shape(s)](g, s);
    it.sz = sz;
    // vòng nhấn khi trạng thái đổi
    it.ring = el('rect', { x: -sz.w / 2 - 8, y: -sz.h / 2 - 8, width: sz.w + 16, height: sz.h + 16, rx: 14, class: 'fl-ring', stroke: tone || 'var(--acc)' }, g);
    it.ring.style.transformBox = 'fill-box';
    it.ring.style.transformOrigin = 'center';
    if (tone && s.st !== 'dim') {
      el('rect', { x: -sz.w / 2 - 5, y: -sz.h / 2 - 5, width: sz.w + 10, height: sz.h + 10, rx: 13, fill: 'none', stroke: tone, 'stroke-width': 2.5, 'stroke-dasharray': s.st === 'warn' ? '6 5' : undefined }, g);
    }
    if (sz.lab !== 'none' && shape(s) !== 'box' && (s.t || s.s)) {
      const y0 = sz.labY !== undefined ? sz.labY : sz.h / 2 + 20;
      if (shape(s) !== 'log' && shape(s) !== 'batch' && s.t) lines(g, 0, y0, wrap(s.t, 20), 17, 'fl-t');
      const tl = shape(s) !== 'log' && shape(s) !== 'batch' && s.t ? wrap(s.t, 20).length : 0;
      if (s.s) lines(g, 0, y0 + tl * 17, wrap(s.s, 24), 15, 'fl-s');
    }
    if (s.b) {
      const bw = s.b.length * 7 + 16;
      let bx = sz.w / 2 - bw / 2 + 6;
      const by = -sz.h / 2 - 4;
      // nhãn dài trên hình hẹp: đẩy sang phải cho khỏi đè dấu ✓/✕ ở góc trái
      if (s.st === 'bad' || s.st === 'ok') bx = Math.max(bx, -sz.w / 2 + 16 + bw / 2);
      el('rect', { x: bx - bw / 2, y: by - 11, width: bw, height: 22, rx: 11, fill: tone || 'var(--ink)' }, g);
      txt(g, bx, by + 4, s.b, 'fl-badge', { 'text-anchor': 'middle' });
    }
    if (s.st === 'bad') {
      el('circle', { cx: -sz.w / 2 + 2, cy: -sz.h / 2 + 2, r: 11, fill: TONE.bad }, g);
      glyph(g, 'x', -sz.w / 2 + 2, -sz.h / 2 + 2, 10, '#fff');
    } else if (s.st === 'ok') {
      el('circle', { cx: -sz.w / 2 + 2, cy: -sz.h / 2 + 2, r: 11, fill: TONE.ok }, g);
      glyph(g, 'check', -sz.w / 2 + 2, -sz.h / 2 + 2, 10, '#fff');
    }
  }

  drawLink(it) {
    const s = it.st;
    const g = it.g;
    g.innerHTML = '';
    const kind = KINDS[s.k] ? s.k : 'req';
    const col = KINDS[kind].c;
    const G = this.geom(s.a, s.b, s.bend || 0);
    it.geo = G;
    el('path', { d: G.d, class: 'fl-wire' + (s.dash ? ' dash' : ''), stroke: col, 'marker-end': `url(#fa-${kind})`, 'marker-start': s.two ? `url(#fa-${kind})` : undefined }, g);
    el('path', { d: G.d, class: 'fl-flow', stroke: col }, g);
    if (s.t) {
      const t = wrap(s.t, 22);
      const tw = Math.max(...t.map((v) => v.length)) * 7 + 16;
      const th = t.length * 15 + 8;
      const off = s.lo || 0;
      const x = G.mid[0] + G.nx * off, y = G.mid[1] + G.ny * off;
      el('rect', { x: x - tw / 2, y: y - th / 2, width: tw, height: th, rx: 7, class: 'fl-lpill', stroke: col }, g);
      lines(g, x, y - th / 2 + 15, t, 15, 'fl-lt');
    }
  }

  // tiêu đề cảnh, chú thích màu và lời nhắc
  hud() {
    const g = this.gHud;
    g.innerHTML = '';
    this.gNote.innerHTML = '';
    const sc = this.scene || {};
    if (sc.tag || sc.head) {
      const tc = TAGS[sc.tag] || '#0e7c6b';
      const tagW = sc.tag ? sc.tag.length * 8.2 + 22 : 0;
      const head = sc.head || '';
      const hw = head.length * 8.6 + 26;
      const total = tagW + (sc.tag ? 8 : 0) + hw;
      // chừa chỗ cho nút trạng thái (trái) và nút phóng to (phải) nằm đè lên khung
      let x = Math.min(Math.max(W / 2 - total / 2, 236), 890 - total);
      const y = 22;
      if (sc.tag) {
        el('rect', { x, y, width: tagW, height: 30, rx: 15, fill: tc }, g);
        txt(g, x + tagW / 2, y + 20, sc.tag, 'fl-tag', { 'text-anchor': 'middle' });
        x += tagW + 8;
      }
      if (head) {
        el('rect', { x, y, width: hw, height: 30, rx: 15, class: 'fl-head-bg' }, g);
        txt(g, x + hw / 2, y + 20, head, 'fl-head', { 'text-anchor': 'middle' });
      }
    }
    if (this.legend.length) {
      // chú thích màu: một hàng ngang dưới tiêu đề
      const rows = this.legend.filter((k) => KINDS[k]);
      const name = (k) => this.legendNames[k] || KINDS[k].n;
      const ws = rows.map((k) => name(k).length * 6.9 + 44);
      const total = ws.reduce((a, b) => a + b, 0) + 16;
      let x = W / 2 - total / 2;
      const y = 62;
      el('rect', { x, y, width: total, height: 26, rx: 13, class: 'fl-legend' }, g);
      x += 8;
      rows.forEach((k, i) => {
        el('path', { d: `M${x + 6} ${y + 13}H${x + 26}`, stroke: KINDS[k].c, 'stroke-width': 3, 'marker-end': `url(#fa-${k})` }, g);
        txt(g, x + 34, y + 17.5, name(k), 'fl-leg');
        x += ws[i];
      });
    }
    (sc.note || []).forEach((n) => this.note(n));
  }

  note(n) {
    const g = this.gNote;
    const tone = TONE[n.tone] || TONE.info;
    let ax, ay;
    if (typeof n.at === 'string') {
      const it = this.items[n.at];
      if (!it) return;
      ax = it.to.x;
      ay = it.to.y;
    } else [ax, ay] = n.at;
    const x = ax + (n.dx || 0), y = ay + (n.dy === undefined ? -96 : n.dy);
    const t = wrap(n.t, n.max || 26);
    const w = Math.max(...t.map((v) => v.length)) * 7.6 + 24;
    const h = t.length * 18 + 14;
    if (typeof n.at === 'string' && n.line !== false) {
      const sz = this.size(n.at);
      const ex = ax + Math.max(-sz.w / 2, Math.min(sz.w / 2, x - ax));
      const ey = ay + Math.max(-sz.h / 2, Math.min(sz.h / 2, y - ay));
      el('path', { d: `M${x} ${y}L${ex} ${ey}`, stroke: tone, 'stroke-width': 2, 'stroke-dasharray': '4 4' }, g);
      el('circle', { cx: ex, cy: ey, r: 4, fill: tone }, g);
    }
    el('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 10, class: 'fl-note', stroke: tone }, g);
    el('rect', { x: x - w / 2, y: y - h / 2, width: 5, height: h, rx: 2.5, fill: tone }, g);
    lines(g, x + 2, y - h / 2 + 20, t, 18, 'fl-nt');
  }

  // ----- gói tin -----
  // list: [{ a, b, k, t, n, with, d }] — chạy lần lượt; with: true thì chạy cùng lúc với gói trước
  spawn(list, onStart) {
    const now = performance.now();
    let at = now + (reduce ? 0 : 380);
    let prevStart = at;
    (list || []).forEach((q) => {
      if (Array.isArray(q)) q = { a: q[0], b: q[1], t: q[3] };
      const kind = KINDS[q.k] ? q.k : 'msg';
      const L = this.findLink(q.a, q.b);
      let G;
      if (L) {
        G = L.it.geo || this.geom(L.it.st.a, L.it.st.b, L.it.st.bend || 0);
        this.active.add(L.it.id);
        L.it.g.classList.add('act');
      } else G = this.geom(q.a, q.b, q.bend || 0);
      const path = el('path', { d: G.d, fill: 'none', stroke: 'none' }, this.gPk);
      const len = path.getTotalLength ? path.getTotalLength() : 200;
      const dur = reduce ? 300 : Math.min(1900, 650 + len * 1.6) / (q.fast ? 1.6 : 1);
      const t0 = q.with ? prevStart : at + (q.d || 0);
      prevStart = t0;
      at = Math.max(at, t0 + dur * 0.85);
      const grp = el('g', { class: 'fl-pk' }, this.gPk);
      grp.style.display = 'none';
      const label = q.t || '';
      const pw = label ? label.length * 7.3 + 38 : 30;
      el('rect', { x: -pw / 2, y: -14, width: pw, height: 28, rx: 14, fill: KINDS[kind].c, class: 'fl-pkb' }, grp);
      glyph(grp, KINDS[kind].g, label ? -pw / 2 + 16 : 0, 0, 14, '#fff');
      if (label) txt(grp, -pw / 2 + 28, 4.5, label, 'fl-pkt');
      if (q.n) {
        const M = L ? L.it.geo || G : G;
        const against = (L ? L.rev : false) !== !!q.back;
        const off = q.no === undefined ? (against ? -20 : 20) : q.no;
        const bx = M.mid[0] - M.nx * off, by = M.mid[1] - M.ny * off;
        const bg = el('g', { class: 'fl-num' }, this.gBadge);
        el('circle', { cx: bx, cy: by, r: 12, fill: KINDS[kind].c }, bg);
        txt(bg, bx, by + 4.5, String(q.n), 'fl-numt', { 'text-anchor': 'middle' });
        bg.style.opacity = '0';
        this.badges.push({ g: bg, t0 });
      }
      this.packets.push({ grp, path, len, t0, dur, rev: L ? L.rev : false, onStart, started: false, to: q.back ? q.a : q.b, back: !!q.back, kind });
    });
  }

  movePk(now) {
    this.badges.forEach((b) => (b.g.style.opacity = now >= b.t0 ? '1' : '0'));
    if (!this.packets.length) return false;
    this.packets = this.packets.filter((p) => {
      const u = (now - p.t0) / p.dur;
      if (u < 0) return true;
      if (!p.started) {
        p.started = true;
        if (p.onStart) p.onStart();
      }
      if (u >= 1) {
        p.grp.remove();
        p.path.remove();
        const it = this.items[p.to];
        if (it && !reduce) it.pulse = now;
        return false;
      }
      let uu = reduce ? 1 : ease(u);
      if (p.rev !== p.back) uu = 1 - uu;
      const q = p.path.getPointAtLength(uu * p.len);
      p.grp.style.display = '';
      p.grp.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
      return true;
    });
    return true;
  }

  clearPk() {
    this.packets.forEach((p) => {
      p.grp.remove();
      p.path.remove();
    });
    this.packets = [];
    this.badges.forEach((b) => b.g.remove());
    this.badges = [];
    this.active.forEach((id) => this.items[id] && this.items[id].g.classList.remove('act'));
    this.active.clear();
  }

  setRoute() {}

  // ----- khung nhìn -----
  setView() {
    const v = this.view;
    const w = W / v.s, h = H / v.s;
    const x = Math.max(-W * 0.4, Math.min(W * 1.4 - w, W / 2 - w / 2 + v.x));
    const y = Math.max(-H * 0.4, Math.min(H * 1.4 - h, H / 2 - h / 2 + v.y));
    this.svg.setAttribute('viewBox', `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  }
  zoomBy(f) {
    this.view.s = Math.max(0.7, Math.min(2.6, this.view.s * f));
    this.setView();
  }
  resetView() {
    this.view = { x: 0, y: 0, s: 1 };
    this.setView();
  }
  bindInput() {
    const sv = this.svg;
    this.pd = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.drag = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y, mv: 0 };
    };
    this.pm = (e) => {
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.mv = Math.max(d.mv, Math.abs(dx) + Math.abs(dy));
      if (d.mv < 4 || this.view.s <= 1.01) return;
      const r = sv.getBoundingClientRect();
      const k = W / this.view.s / (r.width || W);
      this.view.x = d.vx - dx * k;
      this.view.y = d.vy - dy * k;
      this.setView();
      this.host.classList.add('dragging');
    };
    this.pu = () => {
      this.drag = null;
      this.host.classList.remove('dragging');
    };
    sv.addEventListener('pointerdown', this.pd);
    window.addEventListener('pointermove', this.pm);
    window.addEventListener('pointerup', this.pu);
    window.addEventListener('pointercancel', this.pu);
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const moving = this.drawAll(now, false);
    const pk = this.movePk(now);
    return moving || pk;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.svg.removeEventListener('pointerdown', this.pd);
    window.removeEventListener('pointermove', this.pm);
    window.removeEventListener('pointerup', this.pu);
    window.removeEventListener('pointercancel', this.pu);
    this.clearPk();
    this.svg.remove();
  }
}
