// Bộ vẽ cảnh isometric bằng SVG: không cần WebGL, chạy được trên mọi trình duyệt.
// Toạ độ thế giới: x sang phải, z hướng về người xem, y hướng lên.
// Mỗi vật: p = [x, y đáy, z] là tâm đáy, d = [rộng, cao, sâu].

export const COL = {
  paper: '#fbf8f1',
  sand: '#ecd5a0',
  brown: '#c0773f',
  mag: '#d9467f',
  ink: '#3a3633',
  teal: '#1f9a8a',
  blue: '#3f7fc4',
  red: '#df5148',
  gray: '#9aa3a8',
  olive: '#7d8f2e',
  orange: '#d9822b',
};

const NS = 'http://www.w3.org/2000/svg';
const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const A0 = 0.62; // góc xoay mặc định
const E0 = 0.62; // góc nhìn xuống mặc định

// ----- màu -----
const hex = (c) => COL[c] || c || COL.paper;
function rgb(h) {
  const s = hex(h).replace('#', '');
  const n = parseInt(s.length === 3 ? s.replace(/./g, '$&$&') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const css = (a) => `rgb(${a.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')})`;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const shade = (a, k) => (k > 0 ? mix(a, [255, 255, 255], k) : mix(a, [20, 16, 14], -k));
const lum = (a) => (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) / 255;

const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const pts = (arr) => arr.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
const cl = (s) => ({ p: [...s.p], d: [...s.d], c: [...s.c], o: s.o });

export class Engine {
  constructor(host, opt = {}) {
    this.host = host;
    this.opt = opt;
    this.svg = el('svg', { class: 'iso', 'aria-hidden': 'true' });
    host.prepend(this.svg);
    const defs = el('defs', {}, this.svg);
    const f = el('filter', { id: 'isoBlur', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    el('feGaussianBlur', { stdDeviation: '4' }, f);
    this.defs = defs;
    this.gFloor = el('g', {}, this.svg);
    this.gShadow = el('g', { filter: 'url(#isoBlur)' }, this.svg);
    this.gRoute = el('g', {}, this.svg);
    this.gObj = el('g', {}, this.svg);
    this.gPk = el('g', {}, this.svg);
    this.layer = document.createElement('div');
    this.layer.className = 'labs';
    host.appendChild(this.layer);

    this.az = A0;
    this.el = E0;
    this.zm = 1;
    this.S = 40;
    this.cx = 0;
    this.cy = 0;
    this.ext = [16, 9];
    this.objs = {};
    this.packets = [];
    this.t0 = 0;
    this.TW = reduce ? 150 : 750;
    this.dirty = true;

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(host);
    this.bindInput();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ----- chiếu toạ độ -----
  proj(x, y, z) {
    const ca = Math.cos(this.az), sa = Math.sin(this.az);
    const xr = x * ca - z * sa;
    const zr = x * sa + z * ca;
    return [this.cx + xr * this.S, this.cy + (zr * Math.sin(this.el) - (y - 0.9) * Math.cos(this.el)) * this.S];
  }
  depth(x, y, z) {
    const zr = x * Math.sin(this.az) + z * Math.cos(this.az);
    return zr * Math.cos(this.el) + y * Math.sin(this.el);
  }

  // ----- dựng cảnh -----
  load(def) {
    this.clearPk();
    this.layer.innerHTML = '';
    this.gObj.innerHTML = '';
    this.gShadow.innerHTML = '';
    this.gFloor.innerHTML = '';
    this.gRoute.innerHTML = '';
    this.objs = {};
    this.route = null;
    this.def = def;
    this.ext = def.ext || [16, 9];
    this.floor = def.plate !== false;
    if (this.floor) {
      this.fl = el('polygon', { class: 'iso-floor' }, this.gFloor);
      this.grid = el('path', { class: 'iso-grid' }, this.gFloor);
    }
    (def.objs || []).forEach((o) => this.add(o));
    this.fit();
  }

  add(o) {
    const g = el('g', { class: 'iso-o' + (o.href ? ' link' : '') }, this.gObj);
    const sh = el('polygon', {}, this.gShadow);
    const parts = {};
    if (o.s === 'cyl') {
      parts.body = el('path', {}, g);
      parts.top = el('ellipse', {}, g);
    } else if (o.s === 'ball') {
      parts.ball = el('circle', {}, g);
      parts.hi = el('circle', { fill: 'rgba(255,255,255,.55)' }, g);
    } else {
      parts.l = el('polygon', {}, g);
      parts.r = el('polygon', {}, g);
      parts.top = el('polygon', {}, g);
    }
    parts.ring = el('polygon', { class: 'iso-ring', fill: 'none' }, g);
    if (o.href) {
      g.addEventListener('click', () => !this.wasDrag && this.opt.onPick && this.opt.onPick(o.href));
    }
    let lab = null;
    if (o.t !== undefined) {
      lab = document.createElement(o.href ? 'a' : 'div');
      lab.className = 'lab' + (o.href ? ' link' : '');
      if (o.href) lab.href = o.href;
      this.layer.appendChild(lab);
    }
    const st = { p: [...o.p], d: [...o.d], c: rgb(o.c), o: o.o ?? 1 };
    const ob = { s: o.s || 'box', g, sh, parts, lab, cur: st, from: cl(st), to: cl(st), t: '', pulse: -1e9 };
    this.objs[o.id] = ob;
    this.setLabel(o.id, o.t || '', o.html);
  }

  setLabel(id, t, html) {
    const ob = this.objs[id];
    if (!ob || !ob.lab) return;
    ob.t = t;
    if (html) ob.lab.innerHTML = html;
    else ob.lab.textContent = t;
    this.dirty = true;
  }

  // state: { id: {p,d,c,o,t} }
  apply(state, instant) {
    const now = performance.now();
    for (const id in state) {
      const ob = this.objs[id];
      if (!ob) continue;
      const s = state[id];
      const to = { p: [...s.p], d: [...s.d], c: rgb(s.c), o: s.o };
      const changed = ob.to.c.join() !== to.c.join() || ob.to.d.join() !== to.d.join() || ob.to.p.join() !== to.p.join() || (ob.t !== (s.t || '') && s.o > 0.1) || (ob.to.o < 0.1 && s.o > 0.1);
      ob.from = cl(ob.cur);
      ob.to = to;
      if (changed && !instant && s.o > 0.1) ob.pulse = now;
      if (ob.t !== s.t) this.setLabel(id, s.t || '');
    }
    this.t0 = now - (instant ? 1e7 : 0);
    this.dirty = true;
  }

  tween(now) {
    const raw = (now - this.t0) / this.TW;
    if (raw > 1.05 && !this.moving) return false;
    this.moving = raw <= 1;
    const k = ease(Math.min(1, raw));
    for (const id in this.objs) {
      const ob = this.objs[id];
      const a = ob.from, b = ob.to, c = ob.cur;
      for (let i = 0; i < 3; i++) {
        c.p[i] = a.p[i] + (b.p[i] - a.p[i]) * k;
        c.d[i] = a.d[i] + (b.d[i] - a.d[i]) * k;
        c.c[i] = a.c[i] + (b.c[i] - a.c[i]) * k;
      }
      c.o = a.o + (b.o - a.o) * k;
    }
    return true;
  }

  // ----- vẽ -----
  drawFloor() {
    if (!this.floor) return;
    const [W, H] = this.ext;
    const w = W / 2 + 0.6, h = H / 2 + 0.6;
    this.fl.setAttribute('points', pts([this.proj(-w, 0, -h), this.proj(w, 0, -h), this.proj(w, 0, h), this.proj(-w, 0, h)]));
    let d = '';
    for (let x = Math.ceil(-w); x <= w; x++) {
      const a = this.proj(x, 0, -h), b = this.proj(x, 0, h);
      d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    for (let z = Math.ceil(-h); z <= h; z++) {
      const a = this.proj(-w, 0, z), b = this.proj(w, 0, z);
      d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    this.grid.setAttribute('d', d);
  }

  drawObj(ob, now) {
    const c = ob.cur;
    const vis = c.o > 0.02;
    ob.g.style.display = vis ? '' : 'none';
    ob.sh.style.display = vis ? '' : 'none';
    if (!vis) return;
    ob.g.setAttribute('opacity', Math.min(1, c.o).toFixed(3));
    const [x, y, z] = c.p;
    const [w, h, d] = c.d;
    const hw = w / 2, hd = d / 2;
    const col = c.c;
    const dark = lum(col) < 0.35;
    const P = this.proj.bind(this);
    const stroke = css(shade(col, dark ? -0.6 : -0.42));
    // bóng đổ trên nền
    const lift = y > 0.05 ? Math.min(1, y / 3) : 0;
    const sx = 0.18 + lift * 0.3, sz = 0.22 + lift * 0.4;
    ob.sh.setAttribute('points', pts([P(x - hw + sx, 0, z - hd + sz), P(x + hw + sx, 0, z - hd + sz), P(x + hw + sx, 0, z + hd + sz), P(x - hw + sx, 0, z + hd + sz)]));
    ob.sh.setAttribute('fill', `rgba(60,40,25,${((0.24 - lift * 0.14) * Math.min(1, c.o)).toFixed(3)})`);

    const pr = ob.parts;
    if (ob.s === 'box') {
      const t = [P(x - hw, y + h, z - hd), P(x + hw, y + h, z - hd), P(x + hw, y + h, z + hd), P(x - hw, y + h, z + hd)];
      const sa = Math.sin(this.az), ca = Math.cos(this.az);
      // hai mặt bên nhìn thấy: theo trục x và trục z
      const fx = sa >= 0 ? x + hw : x - hw;
      const fz = ca >= 0 ? z + hd : z - hd;
      const faceX = [P(fx, y, z - hd), P(fx, y, z + hd), P(fx, y + h, z + hd), P(fx, y + h, z - hd)];
      const faceZ = [P(x - hw, y, fz), P(x + hw, y, fz), P(x + hw, y + h, fz), P(x - hw, y + h, fz)];
      // mặt nào nằm bên trái màn hình thì sáng hơn
      const xLeft = (sa >= 0 ? ca : -ca) < 0;
      const L = xLeft ? faceX : faceZ, R = xLeft ? faceZ : faceX;
      pr.top.setAttribute('points', pts(t));
      pr.top.setAttribute('fill', css(shade(col, dark ? 0.16 : 0.1)));
      pr.l.setAttribute('points', pts(L));
      pr.l.setAttribute('fill', css(shade(col, dark ? -0.05 : -0.1)));
      pr.r.setAttribute('points', pts(R));
      pr.r.setAttribute('fill', css(shade(col, dark ? -0.25 : -0.26)));
      for (const k of ['top', 'l', 'r']) {
        pr[k].setAttribute('stroke', stroke);
        pr[k].setAttribute('stroke-width', '1');
        pr[k].setAttribute('stroke-linejoin', 'round');
      }
    } else if (ob.s === 'cyl') {
      const r = ((w + d) / 4) * this.S;
      const ry = r * Math.sin(this.el);
      const b = P(x, y, z), tp = P(x, y + h, z);
      pr.body.setAttribute('d', `M${tp[0] - r} ${tp[1]}L${b[0] - r} ${b[1]}A${r} ${ry} 0 0 0 ${b[0] + r} ${b[1]}L${tp[0] + r} ${tp[1]}Z`);
      pr.body.setAttribute('fill', `url(#${this.grad(col)})`);
      pr.body.setAttribute('stroke', stroke);
      pr.top.setAttribute('cx', tp[0]);
      pr.top.setAttribute('cy', tp[1]);
      pr.top.setAttribute('rx', r);
      pr.top.setAttribute('ry', ry);
      pr.top.setAttribute('fill', css(shade(col, 0.14)));
      pr.top.setAttribute('stroke', stroke);
    } else {
      const r = (w / 2) * this.S;
      const q = P(x, y + h / 2, z);
      pr.ball.setAttribute('cx', q[0]);
      pr.ball.setAttribute('cy', q[1]);
      pr.ball.setAttribute('r', r);
      pr.ball.setAttribute('fill', css(col));
      pr.ball.setAttribute('stroke', stroke);
      pr.hi.setAttribute('cx', q[0] - r * 0.35);
      pr.hi.setAttribute('cy', q[1] - r * 0.35);
      pr.hi.setAttribute('r', r * 0.3);
    }
    // vòng sáng quanh vật vừa đổi trong cảnh này
    const u = (now - ob.pulse) / 1600;
    if (u >= 0 && u < 1 && !reduce) {
      const e = 0.15 + u * 0.55;
      pr.ring.style.display = '';
      pr.ring.setAttribute('points', pts([P(x - hw - e, y, z - hd - e), P(x + hw + e, y, z - hd - e), P(x + hw + e, y, z + hd + e), P(x - hw - e, y, z + hd + e)]));
      pr.ring.setAttribute('stroke-opacity', (1 - u).toFixed(2));
      this.dirty = true;
    } else pr.ring.style.display = 'none';
  }

  grad(col) {
    const id = 'g' + col.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    if (!this.defs.querySelector('#' + id)) {
      const g = el('linearGradient', { id, x1: '0', x2: '1', y1: '0', y2: '0' }, this.defs);
      el('stop', { offset: '0', 'stop-color': css(shade(col, 0.06)) }, g);
      el('stop', { offset: '0.55', 'stop-color': css(shade(col, -0.08)) }, g);
      el('stop', { offset: '1', 'stop-color': css(shade(col, -0.3)) }, g);
    }
    return id;
  }

  order() {
    const list = Object.values(this.objs)
      .filter((o) => o.cur.o > 0.02)
      .map((o) => {
        const c = o.cur;
        return { o, k: this.depth(c.p[0], c.p[1] + c.d[1] * 0.5, c.p[2]) + (c.d[1] < 0.25 && c.p[1] < 0.05 ? -100 : 0) };
      })
      .sort((a, b) => a.k - b.k);
    const sig = list.map((x) => x.o.g.dataset.i || (x.o.g.dataset.i = Math.random().toString(36).slice(2, 7))).join();
    if (sig !== this.sig) {
      this.sig = sig;
      list.forEach((x) => this.gObj.appendChild(x.o.g));
    }
  }

  labels() {
    for (const id in this.objs) {
      const ob = this.objs[id];
      if (!ob.lab) continue;
      const c = ob.cur;
      if (c.o < 0.15 || !ob.t) {
        ob.lab.style.display = 'none';
        continue;
      }
      const q = this.proj(c.p[0], c.p[1] + c.d[1], c.p[2]);
      ob.lab.style.display = '';
      ob.lab.style.opacity = Math.min(1, c.o);
      ob.lab.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] - 6).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  // ----- gói tin bay giữa các khối -----
  top(x) {
    if (Array.isArray(x)) return x;
    const ob = this.objs[x];
    if (!ob) return [0, 0, 0];
    const s = ob.to;
    return [s.p[0], s.p[1] + s.d[1] + 0.3, s.p[2]];
  }

  spawn(list, onStart) {
    const now = performance.now();
    (list || []).forEach((g, i) => {
      const [a, b, c = 'mag', t = ''] = g;
      const A = this.top(a), B = this.top(b);
      const col = rgb(c);
      const grp = el('g', { class: 'iso-pk' }, this.gPk);
      const shd = el('ellipse', { fill: 'rgba(60,40,25,.18)' }, grp);
      const trail = el('path', { fill: 'none', stroke: css(col), 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-opacity': '.35' }, grp);
      const ball = el('circle', { fill: css(col), stroke: css(shade(col, -0.45)) }, grp);
      const hi = el('circle', { fill: 'rgba(255,255,255,.6)' }, grp);
      grp.style.display = 'none';
      let lab = null;
      if (t) {
        lab = document.createElement('div');
        lab.className = 'pk';
        lab.textContent = t;
        lab.style.display = 'none';
        lab.style.setProperty('--c', css(col));
        this.layer.appendChild(lab);
      }
      const dist = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
      this.packets.push({ grp, shd, trail, ball, hi, lab, A, B, t0: now + i * 560, dur: reduce ? 500 : 900 + dist * 50, h: 0.9 + dist * 0.12, started: false, onStart, hist: [] });
    });
    this.dirty = true;
  }

  pkPos(p, uu) {
    return [p.A[0] + (p.B[0] - p.A[0]) * uu, p.A[1] + (p.B[1] - p.A[1]) * uu + Math.sin(Math.PI * uu) * p.h, p.A[2] + (p.B[2] - p.A[2]) * uu];
  }

  movePk(now) {
    if (!this.packets.length) return;
    this.dirty = true;
    this.packets = this.packets.filter((p) => {
      const u = (now - p.t0) / p.dur;
      if (u < 0) return true;
      if (!p.started) {
        p.started = true;
        if (p.onStart) p.onStart();
      }
      if (u >= 1) {
        p.grp.remove();
        if (p.lab) p.lab.remove();
        return false;
      }
      const uu = reduce ? (u < 0.5 ? 0 : 1) : ease(u);
      const w = this.pkPos(p, uu);
      const q = this.proj(...w);
      const g = this.proj(w[0], 0, w[2]);
      const r = 0.24 * this.S;
      p.grp.style.display = '';
      p.ball.setAttribute('cx', q[0]);
      p.ball.setAttribute('cy', q[1]);
      p.ball.setAttribute('r', r);
      p.hi.setAttribute('cx', q[0] - r * 0.35);
      p.hi.setAttribute('cy', q[1] - r * 0.35);
      p.hi.setAttribute('r', r * 0.3);
      p.shd.setAttribute('cx', g[0]);
      p.shd.setAttribute('cy', g[1]);
      p.shd.setAttribute('rx', r);
      p.shd.setAttribute('ry', r * 0.5);
      const tail = [];
      for (let k = 0; k <= 6; k++) tail.push(this.proj(...this.pkPos(p, Math.max(0, uu - k * 0.025))));
      p.trail.setAttribute('d', 'M' + tail.map((v) => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L'));
      if (p.lab) {
        p.lab.style.display = '';
        p.lab.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] - r - 4).toFixed(1)}px) translate(-50%,-100%)`;
      }
      return true;
    });
  }

  clearPk() {
    this.packets.forEach((p) => {
      p.grp.remove();
      if (p.lab) p.lab.remove();
    });
    this.packets = [];
  }

  // ----- tuyến đường trên bản đồ lộ trình -----
  setRoute(pts2) {
    this.gRoute.innerHTML = '';
    this.route = null;
    if (!pts2 || pts2.length < 2) return;
    const path = el('path', { class: 'iso-route' }, this.gRoute);
    const dash = el('path', { class: 'iso-route-dash' }, this.gRoute);
    const ball = el('circle', { class: 'iso-route-ball' }, this.gRoute);
    this.route = { pts: pts2, path, dash, ball };
    this.dirty = true;
  }

  drawRoute(now) {
    const r = this.route;
    if (!r) return;
    const P = r.pts.map((p) => this.proj(p[0], 0.05, p[1]));
    // đường cong mềm qua các điểm (Catmull-Rom sang Bezier)
    let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    r.path.setAttribute('d', d);
    r.dash.setAttribute('d', d);
    if (reduce) {
      r.ball.style.display = 'none';
      return;
    }
    const len = r.path.getTotalLength ? r.path.getTotalLength() : 0;
    if (!len) return;
    const u = (now / (r.pts.length * 1300)) % 1;
    const q = r.path.getPointAtLength(u * len);
    r.ball.setAttribute('cx', q.x);
    r.ball.setAttribute('cy', q.y - 6 - Math.abs(Math.sin(now / 160)) * 6);
    r.ball.setAttribute('r', 0.22 * this.S);
    r.dash.style.strokeDashoffset = String(-(now / 30) % 1000);
    this.dirty = true;
  }

  // ----- khung nhìn -----
  fit() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.svg.setAttribute('width', w);
    this.svg.setAttribute('height', h);
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const [W, H] = this.ext;
    const sw = W * Math.cos(A0) + H * Math.sin(A0);
    const sh = (W * Math.sin(A0) + H * Math.cos(A0)) * Math.sin(E0) + 3.6 * Math.cos(E0);
    // Trang chủ: dịch bản đồ sang phải để chừa chỗ cho bảng bên trái
    const shift = this.def && this.def.shift && w > 760 ? this.def.shift : 0;
    const usable = w * (1 - shift);
    const pad = this.def && this.def.pad != null ? this.def.pad : 0.92;
    this.S = Math.min((usable * pad) / sw, (h * pad) / sh) * this.zm;
    this.cx = w * shift + usable / 2;
    this.cy = h / 2 + (this.def && this.def.lift ? this.def.lift * h : 0);
    this.dirty = true;
  }

  zoomBy(f) {
    this.zm = Math.min(2.6, Math.max(0.6, this.zm * f));
    this.fit();
  }

  resetView() {
    this.az = A0;
    this.el = E0;
    this.zm = 1;
    this.fit();
  }

  bindInput() {
    const sv = this.svg;
    sv.style.touchAction = 'pan-y';
    this.pd = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.drag = { x: e.clientX, y: e.clientY, az: this.az, el: this.el, mv: 0, mouse: e.pointerType === 'mouse' };
    };
    this.pm = (e) => {
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.mv = Math.max(d.mv, Math.abs(dx) + Math.abs(dy));
      if (d.mv < 4) return;
      this.az = d.az - dx * 0.008;
      if (d.mouse) this.el = Math.min(1.25, Math.max(0.3, d.el + dy * 0.005));
      this.dirty = true;
      this.host.classList.add('dragging');
    };
    this.pu = () => {
      this.wasDrag = !!(this.drag && this.drag.mv >= 4);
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
    const tw = this.tween(now);
    if (tw) this.dirty = true;
    const was = this.dirty || this.packets.length || this.route;
    if (!was) return;
    this.dirty = false;
    this.drawFloor();
    for (const id in this.objs) this.drawObj(this.objs[id], now);
    this.order();
    this.movePk(now);
    this.drawRoute(now);
    this.labels();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.svg.removeEventListener('pointerdown', this.pd);
    window.removeEventListener('pointermove', this.pm);
    window.removeEventListener('pointerup', this.pu);
    window.removeEventListener('pointercancel', this.pu);
    this.clearPk();
    this.svg.remove();
    this.layer.remove();
  }
}
