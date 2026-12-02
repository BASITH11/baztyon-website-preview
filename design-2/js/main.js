/* BAZTYON · Design 2 — 3D stages + GSAP/ScrollTrigger choreography */
import { createRenderer, Stage, startLoop, THREE, smooth, clamp } from './safe.js';

const gsap = window.gsap, ST = window.ScrollTrigger;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || !gsap || !ST;
const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const PI = Math.PI;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

if (webglOK()) init();

function init() {
  let R;
  try { R = createRenderer($('#gl'), { mobile }); } catch (e) { console.warn('WebGL unavailable, showing photos', e); return; }
  const { renderer, env } = R;
  document.documentElement.classList.add('webgl');
  if (gsap && ST) gsap.registerPlugin(ST);

  const DEF6 = { H: 71, W: 35, D: 31, plate: 12, bolts: 10, side: 1, arm: 1 };
  const cur = window.BAZ ? window.BAZ.current() : { H: 71, W: 35, D: 31, plate: 12, bolts: 10, side: 1, finish: 'defender' };

  const hero = new Stage($('#stage-hero'), env, { mobile, p: DEF6, orbit: { az: 62, el: 14, dist: 13.5, ty: 1.5 } });
  const unl  = new Stage($('#stage-unlock'), env, { mobile, p: DEF6, orbit: { az: 22, el: 9, dist: mobile ? 11.6 : 9.4, ty: 1.48 } });
  const exp  = new Stage($('#stage-explode'), env, { mobile, p: DEF6, orbit: { az: -18, el: 10, dist: 10.5, ty: 1.5 } });
  const ex   = new Stage($('#stage-explore'), env, { mobile, p: { H: cur.H, W: cur.W, D: cur.D, plate: cur.plate, bolts: cur.bolts, side: cur.side, arm: 1 }, orbit: { az: -30, el: 12, dist: 10.6, ty: 1.48 } });
  [hero, unl, exp].forEach(s => s.safe.setFinish('defender', 0));
  ex.safe.setFinish(cur.finish, 0);
  const stages = [hero, unl, exp, ex];

  /* ================= HERO: intro (orbit in, dial combination, click) ================= */
  const hs = hero.safe.state, ho = hero.orbit;
  if (reduce) { Object.assign(ho, { az: -20, el: 8, dist: 9 }); }
  else {
    gsap.timeline({ delay: .25 })
      .to(ho, { az: -20, el: 8, dist: 9, duration: 2.7, ease: 'power3.out' }, 0)
      .to(hs, { dial: PI * 1.55, duration: .75, ease: 'power2.inOut' }, .45)
      .to(hs, { dial: PI * .35, duration: .6, ease: 'power2.inOut' })
      .to(hs, { dial: PI * 1.05, duration: .5, ease: 'power2.inOut' })
      .to(hero.fx, { shake: 1, duration: .05 })
      .to(hero.fx, { shake: 0, duration: .45, ease: 'power2.out' })
      .to(hs, { handle: -.16, duration: .14, yoyo: true, repeat: 1, ease: 'power1.inOut' }, '<')
      .add(() => { hero.fx.sway = 1; $('#heroStatus').textContent = '● LOCKED · READY'; });
    const qx = gsap.quickTo(hero.fx, 'px', { duration: .9, ease: 'power3' }), qy = gsap.quickTo(hero.fx, 'py', { duration: .9, ease: 'power3' });
    addEventListener('pointermove', e => { if (!hero.visible) return; qx(e.clientX / innerWidth - .5); qy(e.clientY / innerHeight - .5); }, { passive: true });
  }

  /* ================= UNLOCK SEQUENCE (pinned, scrubbed) ================= */
  const us = unl.safe.state, uo = unl.orbit;
  const steps = $$('#steps li'), stepAt = [0, .08, .24, .44, .66, .80, .92];
  const setStep = p => { let k = 0; stepAt.forEach((t, i) => { if (p >= t) k = i; }); steps.forEach((li, i) => { li.classList.toggle('on', i === k); li.classList.toggle('done', i < k); }); $('#roBar').style.width = (p * 100).toFixed(1) + '%'; };
  if (reduce) { Object.assign(us, { handle: -PI / 2, bolts: 0, open: 1, light: 1, drawer: .6 }); setStep(.5); }
  else {
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#unlock', start: 'top top', end: 'bottom bottom', scrub: .9, onUpdate: s => setStep(s.progress) } })
      .to(us, { handle: -PI / 2, duration: 8, ease: 'power2.inOut' }, 0)
      .to(us, { bolts: 0, duration: 16, ease: 'power1.inOut' }, 8)
      .to(us, { open: 1.06, duration: 15, ease: 'power2.inOut' }, 24)
      .to(us, { open: 1, duration: 5, ease: 'power1.out' }, 39)
      .to(us, { light: 1, duration: 12 }, 30)
      .to(us, { drawer: 1, duration: 9, ease: 'power2.out' }, 46)
      .to(us, { drawer: 0, duration: 7, ease: 'power2.in' }, 58)
      .to(uo, { az: -28, el: 14, dist: mobile ? 11 : 8.8, duration: 56, ease: 'sine.inOut' }, 0)
      .to(us, { open: 0, duration: 14, ease: 'power2.in' }, 66)
      .to(us, { light: 0, duration: 8 }, 70)
      .to(unl.fx, { shake: 1, duration: 1 }, 79.5).to(unl.fx, { shake: 0, duration: 3 }, 80.5)
      .to(us, { bolts: 1, duration: 9, ease: 'power1.inOut' }, 81)
      .to(us, { handle: 0, duration: 4, ease: 'power2.inOut' }, 89)
      .to(us, { dial: PI * 2, duration: 7, ease: 'power2.inOut' }, 93)
      .to(uo, { az: 20, el: 9, dist: mobile ? 11.6 : 9.4, duration: 44, ease: 'sine.inOut' }, 56);
  }
  const ro = { st: $('#roStatus'), h: $('#roHandle'), b: $('#roBolts'), d: $('#roDoor'), l: $('#roLight'), dr: $('#roDrawer'), box: $('.ro-status') };
  function readouts() {
    const n = Math.round(unl.safe.p.bolts), out = Math.round(clamp(us.bolts) * n), open = us.open > .01 || us.bolts < .98;
    ro.st.textContent = us.open > .5 ? 'OPEN' : open ? 'UNLOCKED' : 'LOCKED'; ro.box.classList.toggle('open', open);
    ro.h.textContent = Math.round(-us.handle * 180 / PI) + '°';
    ro.b.textContent = out + ' / ' + n + ' OUT';
    ro.d.textContent = Math.round(us.open * 110) + '°';
    ro.l.textContent = us.light > .5 ? 'ON' : 'OFF';
    ro.dr.textContent = us.drawer > .5 ? 'OUT' : 'IN';
  }

  /* ================= EXPLODED VIEW (pinned, scrubbed) ================= */
  const es = exp.safe.state, eo = exp.orbit;
  const LABELS = [
    ['outer', 'OUTER PLATE', '12 MM PLATE'], ['armour', '3-LAYER ARMOUR', 'MIDDLE LAYER'], ['inner', 'INNER PLATE', 'LINED'], ['back', 'BACK PLATE', ''],
    ['door', 'DOOR', 'FULL THICKNESS'], ['bolts', 'SHOOTING BOLTS × 10', 'DOOR EDGE'], ['side', '2-SIDE BOLTS', '6 FT'], ['hinge', 'HINGE', 'BARRELS'],
    ['dial', 'NUMBER LOCK DIAL', 'UPGRADE OPTION'], ['handle', '3-SPOKE HANDLE', ''], ['key', 'KEY LOCK', ''], ['shelf', 'SHELVES', ''], ['drawer', 'LOCKER DRAWER', ''], ['base', 'BASE', '']
  ].slice(0, mobile ? 8 : 14);
  const labBox = $('#labels'), svg = $('#leaders');
  const labs = LABELS.map(([k, t, s]) => {
    const el = document.createElement('div'); el.className = 'lab'; el.innerHTML = t + (s ? '<small>' + s + '</small>' : ''); labBox.appendChild(el);
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'), dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', 3); svg.append(ln, dot);
    return { k, el, ln, dot, w: 0, h: 0 };
  });
  const parts = $$('#partlist li'), expState = $('#expState');
  let lastE = 0;
  exp.after = rect => {
    const e = es.explode, a = smooth(.45, .85, e);
    const c = exp.project(new THREE.Vector3(0, eo.ty, 0), rect);
    labs.forEach(L => { L.el.style.opacity = a; L.ln.style.opacity = a; L.dot.style.opacity = a; });
    if (a > 0) {
      // 1) ideal spots: pushed outward from the safe's centre
      const reach = mobile ? 30 : 70;
      labs.forEach(L => {
        if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
        L.p = exp.project(exp.safe.anchor(L.k), rect);
        const dx = L.p.x - c.x; L.left = dx < 0;
        const dy = L.p.y - c.y, m = Math.hypot(dx, dy) || 1;
        L.ly = L.p.y + dy / m * reach * .5;
        L.bx = L.left ? Math.min(L.p.x, c.x - 40) - reach - L.w : Math.max(L.p.x, c.x + 40) + reach;
      });
      // 2) per side: sort by height and push apart so labels never overlap
      [true, false].forEach(side => {
        const col = labs.filter(L => L.left === side).sort((p, q) => p.ly - q.ly), gap = 6, top = 34, bot = rect.height - 8;
        let y = top;
        col.forEach(L => { L.ly = Math.max(L.ly, y + L.h / 2); y = L.ly + L.h / 2 + gap; });
        let over = y - gap - bot;                       // overflowed the bottom: shift the column up
        for (let i = col.length - 1; i >= 0 && over > 0; i--) { const L = col[i], lim = i ? col[i - 1].ly + col[i - 1].h / 2 + gap + L.h / 2 : top + L.h / 2; const mv = Math.min(over, L.ly - lim); L.ly -= mv; over -= mv; if (i) { /* keep following labels packed */ } }
        col.forEach(L => {
          const bx = Math.max(8, Math.min(rect.width - L.w - 8, L.bx)), ey = L.ly, ex2 = L.left ? bx + L.w : bx;
          L.el.style.transform = `translate(${bx.toFixed(1)}px,${(ey - L.h / 2).toFixed(1)}px)`;
          L.ln.setAttribute('x1', L.p.x.toFixed(1)); L.ln.setAttribute('y1', L.p.y.toFixed(1)); L.ln.setAttribute('x2', ex2.toFixed(1)); L.ln.setAttribute('y2', ey.toFixed(1));
          L.dot.setAttribute('cx', L.p.x.toFixed(1)); L.dot.setAttribute('cy', L.p.y.toFixed(1));
        });
      });
    }
    parts.forEach((li, i) => li.classList.toggle('on', e > .15 + i * .07));
    expState.textContent = e < .02 ? 'ASSEMBLED' : e > .98 ? 'EXPLODED · ' + labs.length + ' PARTS LABELLED' : e > lastE ? 'SEPARATING…' : 'REJOINING…';
    lastE = e;
  };
  if (reduce) { es.explode = 1; Object.assign(eo, { az: 34, el: 20, dist: 15, ty: 1.4 }); }
  else {
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#exploded', start: 'top top', end: 'bottom bottom', scrub: 1 } })
      .to(es, { explode: 1, duration: 40, ease: 'power2.inOut' }, 2)
      .to(eo, { az: 34, el: 20, dist: 15, ty: 1.4, duration: 40, ease: 'power2.inOut' }, 2)
      .to(eo, { az: 46, duration: 18 }, 42)
      .to(es, { explode: 0, duration: 30, ease: 'power3.in' }, 60)
      .to(eo, { az: -18, el: 10, dist: 10.5, ty: 1.5, duration: 30, ease: 'power2.inOut' }, 60)
      .to(exp.fx, { shake: 1, duration: 1 }, 90).to(exp.fx, { shake: 0, duration: 4 }, 91)
      .to({}, { duration: 5 }, 95);
  }

  /* ================= SPEC EXPLORER (series / size / drag) ================= */
  ex.fx.sway = reduce ? 0 : 1;
  document.addEventListener('baz:spec', ev => {
    const d = ev.detail, sp = ex.safe.p;
    if (reduce) { Object.assign(sp, { H: d.H, W: d.W, D: d.D, plate: d.plate, bolts: d.bolts, side: d.side }); ex.safe.setFinish(d.finish, 0); return; }
    gsap.to(sp, { H: d.H, W: d.W, D: d.D, plate: d.plate, duration: 1.3, ease: 'power3.inOut' });
    gsap.to(sp, { bolts: d.bolts, side: d.side, duration: .9, ease: 'power2.inOut', delay: .2 });
    ex.safe.setFinish(d.finish, 1.1);
    gsap.fromTo(ex.safe.state, { handle: 0 }, { handle: -.35, duration: .3, yoyo: true, repeat: 1, ease: 'power2.inOut' });
  });
  // drag to rotate
  const exEl = $('#stage-explore'); let drag = null;
  exEl.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, d: ex.fx.drag }; exEl.setPointerCapture(e.pointerId); });
  exEl.addEventListener('pointermove', e => { if (!drag) return; ex.fx.drag = drag.d + (e.clientX - drag.x) * .35; });
  const endDrag = () => { drag = null; };
  exEl.addEventListener('pointerup', endDrag); exEl.addEventListener('pointercancel', endDrag);
  // dimension lines
  const dimGeo = new THREE.BufferGeometry(), dimPos = new Float32Array(3 * 2 * 18);
  dimGeo.setAttribute('position', new THREE.BufferAttribute(dimPos, 3));
  const dimLines = new THREE.LineSegments(dimGeo, new THREE.LineBasicMaterial({ color: '#C9A24B', transparent: true, opacity: .95 }));
  dimLines.frustumCulled = false; ex.scene.add(dimLines);
  const dl = { H: $('#dimH'), W: $('#dimW'), D: $('#dimD') }, V = new THREE.Vector3();
  ex.after = rect => {
    const { w, h, d } = ex.safe.dims(), top = h + .1, o = .24, t = .045;
    const S = [];
    const seg = (a, b) => S.push(a, b);
    // H (left front edge)
    const hx = -w / 2 - o, hz = d / 2;
    seg([hx, 0, hz], [hx, top, hz]); seg([-w / 2, top, hz], [hx - .06, top, hz]); seg([-w / 2, 0, hz], [hx - .06, 0, hz]);
    seg([hx - t, top - t, hz], [hx + t, top + t, hz]); seg([hx - t, -t, hz], [hx + t, t, hz]);
    // W (front, on the floor)
    const wz = d / 2 + o, y = .005;
    seg([-w / 2, y, wz], [w / 2, y, wz]); seg([-w / 2, y, d / 2], [-w / 2, y, wz + .06]); seg([w / 2, y, d / 2], [w / 2, y, wz + .06]);
    seg([-w / 2 - t, y, wz + t], [-w / 2 + t, y, wz - t]); seg([w / 2 - t, y, wz + t], [w / 2 + t, y, wz - t]);
    // D (right side, on the floor)
    const dx = w / 2 + o;
    seg([dx, y, -d / 2], [dx, y, d / 2]); seg([w / 2, y, -d / 2], [dx + .06, y, -d / 2]); seg([w / 2, y, d / 2], [dx + .06, y, d / 2]);
    seg([dx - t, y, -d / 2 - t], [dx + t, y, -d / 2 + t]); seg([dx - t, y, d / 2 - t], [dx + t, y, d / 2 + t]);
    S.forEach((v, i) => { dimPos[i * 3] = v[0]; dimPos[i * 3 + 1] = v[1]; dimPos[i * 3 + 2] = v[2]; });
    dimGeo.attributes.position.needsUpdate = true; dimGeo.setDrawRange(0, S.length);
    const put = (el, x, yy, z, ox, oy) => { const p = ex.project(V.set(x, yy, z), rect); el.style.transform = `translate(${(p.x + ox).toFixed(1)}px,${(p.y + oy).toFixed(1)}px)`; };
    put(dl.H, hx, top / 2, hz, -78, -10); put(dl.W, 0, y, wz, -34, 8); put(dl.D, dx, y, 0, 10, 6);
  };

  /* ================= LOOP ================= */
  startLoop(renderer, stages, () => { if (unl.visible) readouts(); });
  if (ST) addEventListener('load', () => ST.refresh());
}
