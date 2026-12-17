import * as THREE from 'three';

// Bảng màu theo phong cách "bản đồ khảo sát"
export const COL = {
  paper: '#fbfbf2',
  sand: '#e8d39c',
  brown: '#a8551b',
  mag: '#d6127e',
  ink: '#13242e',
  teal: '#1d8a87',
  blue: '#2f6fa8',
  red: '#d23c3c',
  gray: '#8d9aa0',
};

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 40);
const BALL = new THREE.SphereGeometry(0.5, 24, 16);
const BOXE = new THREE.EdgesGeometry(BOX);
const CYLE = new THREE.EdgesGeometry(CYL, 30);

const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const color = (c) => new THREE.Color(COL[c] || c || COL.paper);
const clone = (s) => ({ p: [...s.p], d: [...s.d], c: s.c.clone(), o: s.o });

const A0 = 0.62; // góc xoay mặc định
const E0 = 0.66; // góc nhìn xuống mặc định

export class Engine {
  constructor(host, opt = {}) {
    this.host = host;
    this.opt = opt;
    this.R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.R.shadowMap.enabled = true;
    this.R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cv = this.R.domElement;
    this.cv.className = 'gl';
    host.prepend(this.cv);
    this.layer = document.createElement('div');
    this.layer.className = 'labs';
    host.appendChild(this.layer);

    this.cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
    this.tgt = new THREE.Vector3(0, 0.9, 0);
    this.az = A0;
    this.el = E0;
    this.zm = 1;
    this.ext = [16, 9];
    this.objs = {};
    this.packets = [];
    this.lineMats = [];
    this.t0 = 0;
    this.TW = reduce ? 150 : 750;
    this.mq = matchMedia('(prefers-color-scheme: dark)');

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(host);
    this.mo = new MutationObserver(() => this.theme());
    this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.mqf = () => this.theme();
    this.mq.addEventListener('change', this.mqf);

    this.bindInput();
    this.place();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  dark() {
    const t = document.documentElement.dataset.theme;
    return t ? t === 'dark' : this.mq.matches;
  }

  theme() {
    const d = this.dark();
    if (this.plate) this.plate.material.color.set(d ? '#173543' : '#fbfbf2');
    this.lineMats.forEach((m) => m.color.set(d ? '#a9d3df' : '#13242e'));
  }

  // ----- dựng cảnh -----
  load(def) {
    this.clearPk();
    this.layer.innerHTML = '';
    this.objs = {};
    this.lineMats = [];
    this.route = null;
    this.def = def;
    this.ext = def.ext || [16, 9];
    const s = (this.scene = new THREE.Scene());
    s.add(new THREE.HemisphereLight(0xffffff, 0x93aab3, 0.85));
    const dl = new THREE.DirectionalLight(0xffffff, 0.75);
    dl.position.set(-7, 15, 10);
    dl.castShadow = true;
    dl.shadow.mapSize.set(1024, 1024);
    Object.assign(dl.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
    dl.shadow.camera.updateProjectionMatrix();
    dl.shadow.bias = -0.0005;
    s.add(dl);
    this.plate = null;
    if (def.plate !== false) {
      const m = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: 0xffffff }));
      m.scale.set(this.ext[0] + 1, 0.3, this.ext[1] + 1);
      m.position.y = -0.15;
      m.receiveShadow = true;
      s.add(m);
      this.plate = m;
      const lm = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35 });
      this.lineMats.push(lm);
      m.add(new THREE.LineSegments(BOXE, lm));
    }
    (def.objs || []).forEach((o) => this.add(o));
    this.theme();
    this.fit();
  }

  add(o) {
    const geo = o.s === 'cyl' ? CYL : o.s === 'ball' ? BALL : BOX;
    const mat = new THREE.MeshLambertMaterial({ color: color(o.c), transparent: true, opacity: o.o ?? 1 });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    let lm = null;
    if (o.s !== 'ball') {
      lm = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.5 });
      this.lineMats.push(lm);
      m.add(new THREE.LineSegments(o.s === 'cyl' ? CYLE : BOXE, lm));
    }
    this.scene.add(m);
    let lab = null;
    if (o.t !== undefined) {
      lab = document.createElement(o.href ? 'a' : 'div');
      lab.className = 'lab' + (o.href ? ' link' : '');
      if (o.href) lab.href = o.href;
      this.layer.appendChild(lab);
    }
    const st = { p: [...o.p], d: [...o.d], c: color(o.c), o: o.o ?? 1 };
    const ob = { m, mat, lm, lab, cur: st, from: clone(st), to: clone(st), t: '', pick: o.href };
    m.userData.ob = ob;
    this.objs[o.id] = ob;
    this.setLabel(o.id, o.t || '', o.html);
    this.sync(ob);
  }

  setLabel(id, t, html) {
    const ob = this.objs[id];
    if (!ob || !ob.lab) return;
    ob.t = t;
    if (html) ob.lab.innerHTML = html;
    else ob.lab.textContent = t;
  }

  // state: { id: {p,d,c,o,t} }
  apply(state, instant) {
    for (const id in state) {
      const ob = this.objs[id];
      if (!ob) continue;
      const s = state[id];
      ob.from = clone(ob.cur);
      ob.to = { p: [...s.p], d: [...s.d], c: color(s.c), o: s.o };
      if (ob.t !== s.t) this.setLabel(id, s.t || '');
    }
    this.t0 = performance.now() - (instant ? 1e7 : 0);
  }

  sync(ob) {
    const c = ob.cur;
    const m = ob.m;
    m.position.set(c.p[0], c.p[1] + c.d[1] / 2, c.p[2]);
    m.scale.set(c.d[0], Math.max(c.d[1], 0.001), c.d[2]);
    ob.mat.color.copy(c.c);
    ob.mat.opacity = c.o;
    m.visible = c.o > 0.02;
    m.castShadow = c.o > 0.6;
    if (ob.lm) ob.lm.opacity = 0.5 * c.o;
  }

  tween(now) {
    const k = ease(Math.min(1, (now - this.t0) / this.TW));
    for (const id in this.objs) {
      const ob = this.objs[id];
      const a = ob.from, b = ob.to, c = ob.cur;
      for (let i = 0; i < 3; i++) {
        c.p[i] = a.p[i] + (b.p[i] - a.p[i]) * k;
        c.d[i] = a.d[i] + (b.d[i] - a.d[i]) * k;
      }
      c.c.copy(a.c).lerp(b.c, k);
      c.o = a.o + (b.o - a.o) * k;
      this.sync(ob);
    }
  }

  // ----- gói tin bay giữa các khối -----
  top(x) {
    if (Array.isArray(x)) return new THREE.Vector3(...x);
    const ob = this.objs[x];
    if (!ob) return new THREE.Vector3();
    const s = ob.to;
    return new THREE.Vector3(s.p[0], s.p[1] + s.d[1] + 0.3, s.p[2]);
  }

  spawn(list, onStart) {
    if (!this.scene) return;
    const now = performance.now();
    (list || []).forEach((g, i) => {
      const [a, b, c = 'mag', t = ''] = g;
      const A = this.top(a), B = this.top(b);
      const m = new THREE.Mesh(BALL, new THREE.MeshLambertMaterial({ color: color(c) }));
      m.scale.setScalar(0.45);
      m.visible = false;
      m.castShadow = true;
      this.scene.add(m);
      let lab = null;
      if (t) {
        lab = document.createElement('div');
        lab.className = 'pk';
        lab.textContent = t;
        lab.style.display = 'none';
        this.layer.appendChild(lab);
      }
      const dist = A.distanceTo(B);
      this.packets.push({ m, lab, A, B, t0: now + i * 560, dur: reduce ? 500 : 850 + dist * 45, h: 0.8 + dist * 0.12, started: false, onStart });
    });
  }

  movePk(now, w, h) {
    const v = new THREE.Vector3();
    this.packets = this.packets.filter((p) => {
      const u = (now - p.t0) / p.dur;
      if (u < 0) return true;
      if (!p.started) {
        p.started = true;
        if (p.onStart) p.onStart();
      }
      if (u >= 1) {
        this.scene.remove(p.m);
        p.m.material.dispose();
        if (p.lab) p.lab.remove();
        return false;
      }
      const uu = reduce ? (u < 0.5 ? 0 : 1) : ease(u);
      p.m.position.lerpVectors(p.A, p.B, uu);
      p.m.position.y += Math.sin(Math.PI * uu) * p.h;
      p.m.visible = true;
      if (p.lab) {
        v.copy(p.m.position).project(this.cam);
        p.lab.style.display = '';
        p.lab.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-150%)`;
      }
      return true;
    });
  }

  clearPk() {
    this.packets.forEach((p) => {
      if (this.scene) this.scene.remove(p.m);
      p.m.material.dispose();
      if (p.lab) p.lab.remove();
    });
    this.packets = [];
  }

  // ----- tuyến đường trên bản đồ lộ trình -----
  setRoute(pts) {
    if (this.route) {
      this.scene.remove(this.route.tube, this.route.ball);
      this.route.tube.geometry.dispose();
    }
    this.route = null;
    if (!pts || pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0.5, p[1])));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 24, 0.1, 8, false), new THREE.MeshLambertMaterial({ color: color('mag') }));
    const ball = new THREE.Mesh(BALL, new THREE.MeshLambertMaterial({ color: color('mag') }));
    ball.scale.setScalar(0.5);
    ball.castShadow = true;
    ball.visible = !reduce;
    this.scene.add(tube, ball);
    this.route = { curve, tube, ball, len: pts.length };
  }

  travel(now) {
    const r = this.route;
    if (!r || reduce) return;
    const u = (now / (r.len * 1300)) % 1;
    const p = r.curve.getPointAt(u);
    r.ball.position.set(p.x, p.y + 0.35 + Math.abs(Math.sin(now / 160)) * 0.25, p.z);
  }

  // ----- camera -----
  place() {
    const r = 60;
    this.cam.position.set(
      this.tgt.x + r * Math.cos(this.el) * Math.sin(this.az),
      this.tgt.y + r * Math.sin(this.el),
      this.tgt.z + r * Math.cos(this.el) * Math.cos(this.az)
    );
    this.cam.lookAt(this.tgt);
  }

  fit() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.R.setSize(w, h, false);
    const a = w / h;
    const [W, H] = this.ext;
    const sw = W * Math.cos(A0) + H * Math.sin(A0);
    const sh = (W * Math.sin(A0) + H * Math.cos(A0)) * Math.sin(E0) + 3.2 * Math.cos(E0);
    // Trang chủ: dịch bản đồ sang phải để chừa chỗ cho bảng chú giải
    const shift = this.def && this.def.shift && w > 760 ? this.def.shift : 0;
    const half = (Math.max(sh / 2, sw / 2 / (a * (1 - shift))) * 1.02) / this.zm;
    const off = shift * half * a;
    Object.assign(this.cam, { left: -half * a - off, right: half * a - off, top: half, bottom: -half });
    this.cam.updateProjectionMatrix();
  }

  zoomBy(f) {
    this.zm = Math.min(2.6, Math.max(0.6, this.zm * f));
    this.fit();
  }

  resetView() {
    this.az = A0;
    this.el = E0;
    this.zm = 1;
    this.place();
    this.fit();
  }

  bindInput() {
    const cv = this.cv;
    cv.style.touchAction = 'pan-y';
    this.pd = (e) => {
      this.drag = { x: e.clientX, y: e.clientY, az: this.az, el: this.el, mv: 0, mouse: e.pointerType === 'mouse' };
    };
    this.pm = (e) => {
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.mv = Math.max(d.mv, Math.abs(dx) + Math.abs(dy));
      this.az = d.az - dx * 0.008;
      if (d.mouse) this.el = Math.min(1.35, Math.max(0.22, d.el + dy * 0.006));
      this.place();
    };
    this.pu = (e) => {
      const d = this.drag;
      this.drag = null;
      if (d && d.mv < 6 && this.opt.onPick) this.pick(e);
    };
    this.pc = () => (this.drag = null);
    cv.addEventListener('pointerdown', this.pd);
    window.addEventListener('pointermove', this.pm);
    window.addEventListener('pointerup', this.pu);
    window.addEventListener('pointercancel', this.pc);
  }

  pick(e) {
    const r = this.cv.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(v, this.cam);
    const meshes = Object.values(this.objs).map((o) => o.m);
    const hit = rc.intersectObjects(meshes, false).find((x) => x.object.userData.ob && x.object.userData.ob.pick);
    if (hit) this.opt.onPick(hit.object.userData.ob.pick);
  }

  labels(w, h) {
    const v = new THREE.Vector3();
    for (const id in this.objs) {
      const ob = this.objs[id];
      if (!ob.lab) continue;
      const c = ob.cur;
      if (c.o < 0.15 || !ob.t) {
        ob.lab.style.display = 'none';
        continue;
      }
      v.set(c.p[0], c.p[1] + c.d[1] + 0.12, c.p[2]).project(this.cam);
      ob.lab.style.display = '';
      ob.lab.style.opacity = Math.min(1, c.o);
      ob.lab.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-100%)`;
    }
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.scene) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.tween(now);
    this.movePk(now, w, h);
    this.travel(now);
    this.R.render(this.scene, this.cam);
    this.labels(w, h);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.mo.disconnect();
    this.mq.removeEventListener('change', this.mqf);
    this.cv.removeEventListener('pointerdown', this.pd);
    window.removeEventListener('pointermove', this.pm);
    window.removeEventListener('pointerup', this.pu);
    window.removeEventListener('pointercancel', this.pc);
    this.clearPk();
    this.R.dispose();
    this.cv.remove();
    this.layer.remove();
    this.scene = null;
  }
}
