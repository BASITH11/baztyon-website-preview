/* =========================================================================
   BAZTYON · Design 2 — procedural 3D safe + multi-stage renderer
   One WebGL context draws every "stage" element on the page using
   viewport/scissor, so the page stays light even with four 3D scenes.
   ========================================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from '../../assets/vendor/three/RoomEnvironment.js';

export const U = 0.04;                       // 1 inch = 0.04 scene units
const BOX = new THREE.BoxGeometry(1, 1, 1);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const FINISH = {
  standard: { color: '#E9E4D8', metalness: .12, roughness: .44, clearcoat: .35, arm: 0 },
  premium:  { color: '#7A5A3A', metalness: .72, roughness: .36, clearcoat: .55, arm: 0 },
  defender: { color: '#26262A', metalness: .38, roughness: .76, clearcoat: .04, arm: 1 }
};

/* ---------- shared procedural textures ---------- */
let TEX = null;
function textures() {
  if (TEX) return TEX;
  const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  // brushed / powder-coat roughness variation
  const brushed = new THREE.CanvasTexture(cv(256, 256, (g, w, h) => {
    g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { const v = 150 + Math.random() * 105 | 0; g.fillStyle = `rgba(${v},${v},${v},.30)`; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 180, 1); }
    for (let i = 0; i < 2500; i++) { const v = 120 + Math.random() * 135 | 0; g.fillStyle = `rgba(${v},${v},${v},.25)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
  }));
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping; brushed.repeat.set(2, 2);
  // combination dial face
  const dial = new THREE.CanvasTexture(cv(512, 512, (g, w) => {
    const c = w / 2; g.fillStyle = '#111113'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
    const rg = g.createRadialGradient(c * .8, c * .7, 10, c, c, c); rg.addColorStop(0, 'rgba(255,255,255,.10)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fill();
    g.strokeStyle = '#C9A24B'; g.fillStyle = '#C9A24B'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 34px monospace';
    for (let i = 0; i < 100; i++) {
      const a = i / 100 * Math.PI * 2 - Math.PI / 2, big = i % 10 === 0, mid = i % 5 === 0, r1 = c - 8, r2 = r1 - (big ? 44 : mid ? 28 : 16);
      g.lineWidth = big ? 5 : 2.5; g.beginPath(); g.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); g.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2); g.stroke();
      if (big) g.fillText(String(i), c + Math.cos(a) * (r2 - 34), c + Math.sin(a) * (r2 - 34));
    }
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * .42, 0, 7); g.stroke();
  }));
  dial.colorSpace = THREE.SRGBColorSpace; dial.anisotropy = 4;
  // soft contact shadow
  const blob = new THREE.CanvasTexture(cv(256, 256, (g, w) => {
    const rg = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2);
    rg.addColorStop(0, 'rgba(0,0,0,.85)'); rg.addColorStop(.45, 'rgba(0,0,0,.45)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, w);
  }));
  const logo = new THREE.TextureLoader().load('../assets/design-2/img/logo-gold.webp');
  logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 4;
  return (TEX = { brushed, dial, blob, logo });
}

/* =========================================================================
   SAFE — every part is its own mesh, laid out each frame from params+state
   ========================================================================= */
export class Safe {
  constructor(opt = {}) {
    const t = textures();
    this.low = !!opt.low;
    const seg = this.low ? 14 : 32;
    // animatable parameters (inches, mm, counts)
    this.p = { H: 71, W: 35, D: 31, plate: 12, bolts: 10, side: 1, arm: 1, ...opt.p };
    // animatable state
    this.state = { open: 0, bolts: 1, handle: 0, dial: 0, explode: 0, drawer: 0, light: 0 };
    this.root = new THREE.Group();

    /* materials */
    this.paint = new THREE.MeshPhysicalMaterial({ color: '#26262A', metalness: .38, roughness: .76, roughnessMap: t.brushed, clearcoat: .04, clearcoatRoughness: .4, envMapIntensity: 1 });
    this.armour = new THREE.MeshStandardMaterial({ color: '#4b4c52', metalness: .9, roughness: .42, roughnessMap: t.brushed, envMapIntensity: 1 });
    this.innerM = new THREE.MeshStandardMaterial({ color: '#3a3733', metalness: .05, roughness: .95, emissive: '#5a3c14', emissiveIntensity: 0 });
    this.shelfM = new THREE.MeshStandardMaterial({ color: '#5b5953', metalness: .4, roughness: .55, roughnessMap: t.brushed });
    this.chrome = new THREE.MeshStandardMaterial({ color: '#e4e4e8', metalness: 1, roughness: .16, envMapIntensity: 1.2 });
    this.gold = new THREE.MeshStandardMaterial({ color: '#C9A24B', metalness: 1, roughness: .26, envMapIntensity: 1.3 });
    this.dark = new THREE.MeshStandardMaterial({ color: '#0c0c0d', metalness: .2, roughness: .6 });
    this.steelBack = new THREE.MeshStandardMaterial({ color: '#55565c', metalness: .8, roughness: .42, roughnessMap: t.brushed });

    const mk = (mat, geo = BOX, parent = this.root) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

    /* three nested shells: outer plate · armour · inner plate (5 panels each) */
    this.layers = [this.paint, this.armour, this.innerM].map(mat => ['top', 'bottom', 'left', 'right', 'back'].map(k => { const m = mk(mat); m.userData.side = k; return m; }));
    this.face = ['top', 'bottom', 'left', 'right'].map(k => { const m = mk(this.paint); m.userData.side = k; return m; });

    /* base */
    this.plinth = mk(this.dark);
    const footG = new THREE.CylinderGeometry(.045, .05, .05, seg);
    this.feet = [0, 1, 2, 3].map(() => mk(this.dark, footG));

    /* interior */
    this.shelves = [mk(this.shelfM), mk(this.shelfM)];
    this.drawer = new THREE.Group(); this.root.add(this.drawer);
    this.drawerFront = mk(this.paint, BOX, this.drawer);
    this.drawerTray = mk(this.innerM, BOX, this.drawer);
    this.drawerPull = mk(this.gold, BOX, this.drawer);
    this.lamp = new THREE.PointLight('#ffd49a', 0, 3, 1.6); this.root.add(this.lamp);

    /* hinge barrels */
    const hingeG = new THREE.CylinderGeometry(.032, .032, .19, seg);
    this.hinges = [0, 1, 2].map(() => mk(this.chrome, hingeG));

    /* door on its pivot */
    this.pivot = new THREE.Group(); this.root.add(this.pivot);
    this.doorSlab = mk(this.paint, BOX, this.pivot);
    this.doorPanel = mk(this.paint, BOX, this.pivot);
    this.doorBack = mk(this.steelBack, BOX, this.pivot);
    this.hw = new THREE.Group(); this.pivot.add(this.hw);

    // logo plate
    this.logo = new THREE.Mesh(new THREE.PlaneGeometry(.30, .164), new THREE.MeshStandardMaterial({ map: t.logo, transparent: true, metalness: .85, roughness: .3, envMapIntensity: 1.4 }));
    this.hw.add(this.logo);
    // dial
    this.dialG = new THREE.Group(); this.hw.add(this.dialG);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.104, .012, 12, seg * 2), this.gold); this.dialG.add(ring);
    this.dialSpin = new THREE.Group(); this.dialG.add(this.dialSpin);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(.094, .094, .03, seg * 2), [this.chrome, new THREE.MeshStandardMaterial({ map: t.dial, metalness: .6, roughness: .35 }), this.chrome]);
    face.rotation.x = Math.PI / 2; face.position.z = .015; this.dialSpin.add(face);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(.034, .04, .045, seg), this.gold); knob.rotation.x = Math.PI / 2; knob.position.z = .05; this.dialSpin.add(knob);
    const index = new THREE.Mesh(new THREE.ConeGeometry(.012, .026, 3), this.gold); index.rotation.z = Math.PI; index.position.set(0, .132, .006); this.dialG.add(index);
    // 3-spoke handle
    this.handleG = new THREE.Group(); this.hw.add(this.handleG);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.04, .046, .07, seg), this.chrome); hub.rotation.x = Math.PI / 2; hub.position.z = .035; this.handleG.add(hub);
    const spokeG = new THREE.CylinderGeometry(.012, .014, .13, 12), ballG = new THREE.SphereGeometry(.026, seg, seg / 2);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3, s = new THREE.Mesh(spokeG, this.chrome), b = new THREE.Mesh(ballG, this.chrome);
      s.rotation.z = a; s.position.set(-Math.sin(a) * .07, Math.cos(a) * .07, .06); b.position.set(-Math.sin(a) * .135, Math.cos(a) * .135, .06);
      s.castShadow = b.castShadow = true; this.handleG.add(s, b);
    }
    // key lock plate
    this.keyG = new THREE.Group(); this.hw.add(this.keyG);
    const kp = new THREE.Mesh(new THREE.BoxGeometry(.075, .115, .014), this.chrome); kp.position.z = .007; this.keyG.add(kp);
    const ks = new THREE.Mesh(new THREE.BoxGeometry(.012, .045, .006), this.dark); ks.position.set(0, -.008, .015); this.keyG.add(ks);
    const kh = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .006, 16), this.dark); kh.rotation.x = Math.PI / 2; kh.position.set(0, .016, .015); this.keyG.add(kh);

    // shooting bolts (max 10 on the free edge) + 2-side bolts (2 top, 2 bottom)
    const boltG = new THREE.CylinderGeometry(.026, .026, .22, seg);
    this.bolts = Array.from({ length: 10 }, () => { const m = mk(this.chrome, boltG, this.pivot); m.rotation.z = Math.PI / 2; return m; });
    this.sideBolts = Array.from({ length: 4 }, () => mk(this.chrome, boltG, this.pivot));

    /* contact shadow */
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t.blob, transparent: true, depthWrite: false, opacity: .75 }));
    this.blob.rotation.x = -Math.PI / 2; this.root.add(this.blob);

    this.tmp = new THREE.Vector3();
    this.apply();
  }

  /* dimensions in scene units */
  dims() {
    const p = this.p, w = p.W * U, h = p.H * U, d = p.D * U;
    const T = .075 + (p.plate - 6) * .007;           // visual wall thickness grows with plate
    return { w, h, d, T, dt: .085 + p.plate * .0035 };
  }

  setFinish(name, dur = 1.1) {
    const f = FINISH[name], c = new THREE.Color(f.color), g = window.gsap;
    if (!g || dur === 0) { this.paint.color.copy(c); Object.assign(this.paint, { metalness: f.metalness, roughness: f.roughness, clearcoat: f.clearcoat }); this.p.arm = f.arm; return; }
    g.to(this.paint.color, { r: c.r, g: c.g, b: c.b, duration: dur, ease: 'power2.inOut' });
    g.to(this.paint, { metalness: f.metalness, roughness: f.roughness, clearcoat: f.clearcoat, duration: dur, ease: 'power2.inOut' });
    g.to(this.p, { arm: f.arm, duration: dur, ease: 'power2.inOut' });
  }

  /* lay out every part from params + state (called each rendered frame) */
  apply() {
    const { w, h, d, T, dt } = this.dims(), p = this.p, s = this.state;
    const E = s.explode * (0.55 + Math.max(w, h) * .32);   // explode distance scales with size
    const set = (m, sx, sy, sz, x, y, z) => { m.scale.set(sx, sy, sz); m.position.set(x, y, z); };
    const dirs = { top: [0, 1, 0], bottom: [0, -1, 0], left: [-1, 0, 0], right: [1, 0, 0], back: [0, 0, -1] };
    const ex = (m, k, mag) => { const v = dirs[m.userData.side]; m.position.x += v[0] * E * mag; m.position.y += v[1] * E * mag; m.position.z += v[2] * E * mag * k; };

    this.root.position.y = h / 2 + .1;               // floor at y = 0

    // shell thicknesses: outer / armour / inner
    const a = p.arm, th = [T * (.7 - .28 * a), T * .3 * a, T * .3];
    let o = 0;
    this.layers.forEach((panels, L) => {
      const t = Math.max(th[L], .0005), lw = w - 2 * o, lh = h - 2 * o, ld = d - o, zc = o / 2, mag = [1, .62, .3][L];
      const [top, bot, left, right, back] = panels;
      set(top, lw, t, ld, 0, lh / 2 - t / 2, zc); set(bot, lw, t, ld, 0, -lh / 2 + t / 2, zc);
      set(left, t, lh - 2 * t, ld, -lw / 2 + t / 2, 0, zc); set(right, t, lh - 2 * t, ld, lw / 2 - t / 2, 0, zc);
      set(back, lw - 2 * t, lh - 2 * t, t, 0, 0, -d / 2 + o + t / 2);
      panels.forEach(m => { ex(m, 1, mag); m.visible = th[L] > .001; });
      o += th[L];
    });
    // painted face frame covering the layered front edges
    const fz = d / 2 + .004, fd = .012;
    const [ft, fb, fl, fr] = this.face;
    set(ft, w, T, fd, 0, h / 2 - T / 2, fz); set(fb, w, T, fd, 0, -h / 2 + T / 2, fz);
    set(fl, T, h - 2 * T, fd, -w / 2 + T / 2, 0, fz); set(fr, T, h - 2 * T, fd, w / 2 - T / 2, 0, fz);
    this.face.forEach(m => ex(m, 1, 1));

    // base
    set(this.plinth, w - .05, .05, d - .05, 0, -h / 2 - .025 - E * .32, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j], k) => this.feet[k].position.set(i * (w / 2 - .1), -h / 2 - .075 - E * .5, j * (d / 2 - .1)));
    this.blob.scale.set(w * 1.9 + .4, d * 1.9 + .4, 1); this.blob.position.set(0, -h / 2 - .098, 0);

    // door geometry
    const dw = w - 2 * T - .01, dh = h - 2 * T - .01;
    const px = w / 2 - T + .014, pz = d / 2 + .034;
    this.pivot.position.set(px + E * .15, 0, pz + E * .95);
    this.pivot.rotation.y = s.open * (110 * Math.PI / 180);
    const cx = -.014 - dw / 2, front = -.026, cz = front - dt / 2;
    set(this.doorSlab, dw, dh, dt, cx, 0, cz);
    set(this.doorPanel, dw - .11, dh - .11, .012, cx, 0, front + .006);
    set(this.doorBack, dw - .09, dh - .09, .014, cx, 0, front - dt - .007 - E * .12);
    // door hardware (fixed real-world size, repositioned)
    this.hw.position.set(cx, 0, front + .012);
    const lgY = dh / 2 - .14, diY = Math.min(dh * .18, lgY - .2), haY = Math.min(-dh * .09, diY - .27), keY = Math.max(haY - .24, -dh / 2 + .09);
    this.logo.position.set(0, lgY, .004 + E * .2);
    this.dialG.position.set(0, diY, E * .38);
    this.dialSpin.rotation.z = s.dial;
    this.handleG.position.set(0, haY, E * .55);
    this.handleG.rotation.z = s.handle;
    this.keyG.position.set(0, keY, E * .3);

    // shooting bolts: retract one after another
    const n = Math.round(p.bolts), edge = -.014 - dw, k = .45, spanT = 1 + (n - 1) * k;
    this.bolts.forEach((b, i) => {
      const vis = clamp(p.bolts - i, 0, 1);
      b.visible = vis > .02;
      const e = clamp(s.bolts * spanT - (n - 1 - i) * k, 0, 1);         // 0 = retracted, 1 = shot
      const y = n > 1 ? -dh / 2 + .14 + (dh - .28) * (i / (n - 1)) : 0;
      b.position.set(edge + .115 - e * .17 - E * .38, y, cz);
      b.scale.setScalar(vis);
    });
    this.sideBolts.forEach((b, i) => {
      const up = i < 2 ? 1 : -1, xi = i % 2 ? .3 : .7, e = clamp(s.bolts * 1.3 - .3, 0, 1);
      b.visible = p.side > .02; b.scale.setScalar(p.side);
      b.position.set(-.014 - dw * xi, up * (dh / 2 - .115 + e * .16 + E * .35), cz);
    });

    // hinges on the body
    const hn = p.H >= 48 ? 3 : 2;
    this.hinges.forEach((m, i) => { m.visible = i < hn; const y = hn === 3 ? [-.36, 0, .36][i] * dh : [-.32, .32][i] * dh || 0; m.position.set(px + E * .55, y, pz); });

    // interior
    const iz0 = -d / 2 + T, iz1 = d / 2 - dt - .02, idp = Math.max(.05, iz1 - iz0), iw = w - 2 * T - .02;
    const iy0 = -h / 2 + T, iy1 = h / 2 - T, ih = iy1 - iy0, izc = (iz0 + iz1) / 2;
    const s1 = iy0 + ih * .64, s2 = iy0 + ih * .36;
    set(this.shelves[0], iw, .018, idp, 0, s1, izc + E * .6);
    set(this.shelves[1], iw, .018, idp, 0, s2, izc + E * .7);
    const dhh = Math.min(.2, (s2 - iy0) * .45), dwid = iw * .9, ddp = idp * .9;
    this.drawer.position.set(0, s2 - .009 - dhh / 2 - .006, izc + s.drawer * idp * .55 + E * .85);
    set(this.drawerFront, dwid, dhh, .022, 0, 0, ddp / 2);
    set(this.drawerTray, dwid - .02, dhh * .85, ddp - .02, 0, -dhh * .05, 0);
    set(this.drawerPull, .14, .02, .022, 0, 0, ddp / 2 + .022);
    this.lamp.position.set(0, iy1 - .06, izc + idp * .2);
    this.lamp.intensity = s.light * 2.2; this.lamp.distance = Math.max(h, 1.5);
    this.innerM.emissiveIntensity = s.light * .55;
  }

  /* world-space anchor of a named part (for labels / leader lines) */
  anchor(name) {
    const v = this.tmp.set(0, 0, 0), L = this.layers;
    const pick = { outer: L[0][2], armour: L[1][3], inner: L[2][0], back: L[0][4], door: this.doorPanel, bolts: this.bolts[Math.max(0, Math.round(this.p.bolts) - 1)], side: this.sideBolts[0],
      hinge: this.hinges[0], dial: this.dialG, handle: this.handleG, key: this.keyG, shelf: this.shelves[0], drawer: this.drawerFront, base: this.plinth, logo: this.logo }[name];
    return pick ? pick.getWorldPosition(v.clone()) : v.clone();
  }
}

/* =========================================================================
   RENDERER + STAGES
   ========================================================================= */
export function createRenderer(canvas, { mobile }) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = !mobile; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.setClearColor(0x000000, 0); r.autoClear = false;
  const pm = new THREE.PMREMGenerator(r);
  const env = pm.fromScene(new RoomEnvironment(r), .04).texture;
  return { renderer: r, env };
}

export class Stage {
  constructor(el, env, opt = {}) {
    this.el = el; this.opt = opt;
    this.scene = new THREE.Scene(); this.scene.environment = env;
    this.camera = new THREE.PerspectiveCamera(opt.fov || 28, 1, .1, 60);
    this.safe = new Safe({ low: opt.mobile, p: opt.p });
    this.scene.add(this.safe.root);
    this.orbit = { az: -24, el: 10, dist: 9, ty: 1.45, tx: 0, ...opt.orbit };
    this.fx = { shake: 0, sway: 0, px: 0, py: 0, drag: 0 };
    // lights: warm key, cool rim, soft fill
    this.scene.add(new THREE.HemisphereLight('#fff6e8', '#1a1a1f', .55));
    const key = new THREE.DirectionalLight('#ffe2b8', 3.2); key.position.set(-3.5, 6, 5);
    const rim = new THREE.DirectionalLight('#9ec0ff', 2.4); rim.position.set(4.5, 3.5, -4.5);
    const fill = new THREE.DirectionalLight('#ffffff', .5); fill.position.set(4, 1.5, 6);
    this.scene.add(key, rim, fill);
    if (!opt.mobile) {
      key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
      const sc = key.shadow.camera; sc.left = -3; sc.right = 3; sc.top = 4; sc.bottom = -2; sc.near = .5; sc.far = 20;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: .38 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    }
    this.v = new THREE.Vector3();
  }
  updateCamera(time) {
    const o = this.orbit, f = this.fx;
    const az = (o.az + f.sway * Math.sin(time * .00035) * 6 + f.px * 10 + f.drag) * Math.PI / 180;
    const el = (o.el + f.py * 5) * Math.PI / 180;
    const sh = f.shake ? (Math.random() - .5) * .03 * f.shake : 0;
    this.camera.position.set(o.tx + o.dist * Math.cos(el) * Math.sin(az) + sh, o.ty + o.dist * Math.sin(el) + sh, o.dist * Math.cos(el) * Math.cos(az));
    this.camera.lookAt(o.tx, o.ty, 0);
  }
  project(v3, rect) {
    const v = this.v.copy(v3).project(this.camera);
    return { x: (v.x + 1) / 2 * rect.width, y: (1 - v.y) / 2 * rect.height, z: v.z };
  }
}

export function startLoop(renderer, stages, onFrame) {
  const canvas = renderer.domElement;
  let W = 0, H = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const cw = document.documentElement.clientWidth, ch = window.innerHeight;
    if (cw !== W || ch !== H) { W = cw; H = ch; renderer.setSize(W, H); }
    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
    for (const st of stages) {
      const r = st.el.getBoundingClientRect();
      st.visible = r.bottom > 0 && r.top < H && r.width > 2 && r.height > 2;
      if (!st.visible) continue;
      st.safe.apply(); st.updateCamera(t);
      st.camera.aspect = r.width / r.height; st.camera.updateProjectionMatrix();
      const y = H - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height);
      renderer.clearDepth();
      renderer.render(st.scene, st.camera);
      st.after && st.after(r, t);
    }
    onFrame && onFrame(t);
  }
  requestAnimationFrame(frame);
  canvas.dataset.ready = '1';
}
export { THREE, smooth, clamp };
