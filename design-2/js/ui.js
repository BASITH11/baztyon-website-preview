/* BAZTYON · Design 2 — page UI that works without WebGL (data, tables, builder, drawings) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var D = '—';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- catalogue data (pages 7–10) — "—" = not stated ---------- */
  var SIZES = { '2 ft': [27, 22, 22], '2.5 ft': [31, 26, 25], '3 ft': [36, 27, 26], '3.5 ft': [42, 28, 28], '4 ft': [48, 28, 27], '5 ft': [61, 31, 30], '6 ft': [71, 35, 31] };
  function r(w, b, t, c, k, l, a) { return { w: w, b: b, t: t, c: c, k: k, l: l, a: a || D }; }
  var SPEC = {
    '2 ft':   { std: r(130, 3, '6 mm', D, '4 inch single-lock iron key', D), pre: r(200, 5, '8 mm', D, '4 inch SS key', D), def: r(350, 6, '10 mm', '3 layer', '5 inch SS key (4 keys supplied)', D) },
    '2.5 ft': { std: r(140, 3, '6 mm', D, '4 inch', D), pre: r(230, 5, D, D, '4 inch', 'Double lock'), def: r(480, 6, '10 mm', '3 layer', '6 inch', 'Double lock') },
    '3 ft':   { std: r(155, 3, '6 mm', D, D, D), pre: r(250, 5, '8 mm', D, '4 inch SS key', 'Double lock'), def: r(600, 6, D, '3 layer', '6 inch', 'Double lock / 4 SS key') },
    '3.5 ft': { std: r(165, 3, '6 mm', D, D, D), pre: r(265, 4, '8 mm', D, '6 inch', 'Double lock'), def: r(720, 8, '10 mm', '3 layer', '6 inch', '4 double lock / 8 key') },
    '4 ft':   { std: r(175, 4, '6 mm', D, D, D), pre: r(275, 4, '8 mm', D, '6 inch', 'Double lock'), def: r(900, 8, '10 mm', '3 layer', '6 inch SS key', D) },
    '5 ft':   { std: r(185, 4, '10 mm', D, D, D), pre: r(310, 5, '10 mm', D, '6 inch key', 'Double lock'), def: r(1200, 8, '10 mm', '3 layer', '7 inch SS key', 'Double lock, 2 side') },
    '6 ft':   { std: r(200, 5, D, D, D, D), pre: r(360, 5, '8 mm', D, D, '6 inch double lock'), def: r(1450, 10, '12 mm', '3 layer', '6 inch', '4 double lock / 8 SS key', '2 side shooting bolt') }
  };
  var NAMES = { std: 'Standard', pre: 'Premium', def: 'Defender' };
  var FIN = { std: 'standard', pre: 'premium', def: 'defender' };
  var DEFAULT_PLATE = { std: 6, pre: 8, def: 10 };
  var cur = { s: 'def', z: '6 ft' };

  function specFor(s, z) {
    var x = SPEC[z][s], dims = SIZES[z], mm = parseInt(x.t, 10);
    return { series: s, finish: FIN[s], size: z, H: dims[0], W: dims[1], D: dims[2], bolts: x.b, plate: isNaN(mm) ? DEFAULT_PLATE[s] : mm, plateText: x.t, side: x.a !== D ? 1 : 0, weight: x.w };
  }
  window.BAZ = { SPEC: SPEC, SIZES: SIZES, current: function () { return specFor(cur.s, cur.z); } };

  /* ---------- nav ---------- */
  var nav = $('#nav'), burger = $('#burger');
  if (burger) burger.addEventListener('click', function () { var o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  $$('.nav-links a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }); });

  /* ---------- count-up helper ---------- */
  function countTo(el, to, dur) {
    if (reduce || !el) { if (el) el.textContent = String(to); return; }
    var from = parseInt(el.textContent, 10) || 0, t0 = performance.now();
    (function step(t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = String(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(step); })(t0);
  }

  /* ---------- spec explorer ---------- */
  var segS = $('#segSeries'), segZ = $('#segSize'), tbody = $('#specTable tbody');
  Object.keys(SIZES).forEach(function (z) { var b = document.createElement('button'); b.setAttribute('role', 'radio'); b.dataset.z = z; b.textContent = z.toUpperCase(); segZ.appendChild(b); });
  function renderTable() {
    var row = SPEC[cur.z], rows = [['Weight', 'w', ' kg'], ['Shooting bolts', 'b', ''], ['Thickness', 't', ''], ['Construction', 'c', ''], ['Key', 'k', ''], ['Lock', 'l', ''], ['Additional', 'a', '']];
    var html = rows.map(function (rw) {
      return '<tr><td>' + rw[0] + '</td>' + ['std', 'pre', 'def'].map(function (s) {
        var v = row[s][rw[1]], txt = v === D ? D : v + rw[2];
        return '<td class="' + (v === D ? 'na ' : '') + (s === cur.s ? 'sel' : '') + '">' + txt + '</td>';
      }).join('') + '</tr>';
    }).join('');
    tbody.innerHTML = html;
    $$('#specTable thead th[data-c]').forEach(function (th) { th.classList.toggle('sel', th.dataset.c === cur.s); });
  }
  function update(fire) {
    var sp = specFor(cur.s, cur.z);
    $$('button', segS).forEach(function (b) { var on = b.dataset.s === cur.s; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $$('button', segZ).forEach(function (b) { var on = b.dataset.z === cur.z; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    countTo($('#rdW'), sp.weight, 900);
    $('#rdB').textContent = sp.bolts + (sp.side ? ' + 2-SIDE' : '');
    $('#rdP').innerHTML = sp.plateText === D ? D : parseInt(sp.plateText, 10) + '<small>MM</small>';
    $('#rdD').textContent = sp.H + '×' + sp.W + '×' + sp.D;
    $('#dimH').textContent = 'H ' + sp.H + ' IN'; $('#dimW').textContent = 'W ' + sp.W + ' IN'; $('#dimD').textContent = 'D ' + sp.D + ' IN';
    $('#expLabel').textContent = NAMES[cur.s].toUpperCase() + ' · ' + cur.z.toUpperCase();
    renderTable();
    if (fire) document.dispatchEvent(new CustomEvent('baz:spec', { detail: sp }));
  }
  segS.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; cur.s = b.dataset.s; update(true); });
  segZ.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; cur.z = b.dataset.z; update(true); });
  $$('.js-series').forEach(function (b) { b.addEventListener('click', function () { cur.s = b.dataset.series; update(true); $('#explore').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }); });
  update(false);

  /* ---------- hero ring + manual dial ticks ---------- */
  function ticks(g, cx, r1, n, big, l1, l2) {
    var s = '';
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, b = i % big === 0, L = b ? l1 : l2; s += '<line x1="' + (cx + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (cx - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (cx + (r1 - L) * Math.sin(a)).toFixed(1) + '" y2="' + (cx - (r1 - L) * Math.cos(a)).toFixed(1) + '" stroke-width="' + (b ? 1.6 : .7) + '"/>'; }
    g.innerHTML = s;
  }
  var rt = $('.ring .ticks'); if (rt) ticks(rt, 200, 182, 120, 10, 16, 6);
  var md = $('.mdial .dt'); if (md) ticks(md, 50, 44, 40, 5, 9, 4);

  /* ---------- strong room drawing: 12 bolt marks ---------- */
  var db = $('.d-bolts');
  if (db) {
    var s = '', i;
    for (i = 0; i < 6; i++) s += '<rect x="266" y="' + (78 + i * 46) + '" width="18" height="5"/>';
    for (i = 0; i < 3; i++) s += '<rect x="' + (140 + i * 40) + '" y="36" width="5" height="18"/><rect x="' + (140 + i * 40) + '" y="356" width="5" height="18"/>';
    db.innerHTML = s;
  }

  /* ---------- three compact lifestyle sizes, to scale (oblique projection) ---------- */
  var cs = $('#compactSvg');
  if (cs) {
    var k = 8.2, ob = .5, x0 = 90, base = 170, out = '';
    [[9, 12, 9], [10, 13, 11], [12, 15, 12]].forEach(function (d, n) {
      var h = d[0] * k, w = d[1] * k, dp = d[2] * k * ob, x = x0 + n * 280, y = base - h;
      out += '<path class="bx2" d="M' + x + ' ' + y + 'l' + dp + ' ' + (-dp * .6) + 'h' + w + 'l' + (-dp) + ' ' + (dp * .6) + 'z"/>';
      out += '<path class="bx2" d="M' + (x + w) + ' ' + y + 'l' + dp + ' ' + (-dp * .6) + 'v' + h + 'l' + (-dp) + ' ' + (dp * .6) + 'z"/>';
      out += '<rect class="bx" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"/>';
      out += '<rect class="dl" fill="none" x="' + (x + 8) + '" y="' + (y + 8) + '" width="' + (w - 16) + '" height="' + (h - 16) + '"/>';
      out += '<circle cx="' + (x + w * .62) + '" cy="' + (y + h * .5) + '" r="' + (h * .09) + '" fill="none" class="dl"/><rect x="' + (x + w * .33) + '" y="' + (y + h * .38) + '" width="3" height="' + (h * .24) + '" fill="#C9A24B"/>';
      out += '<line class="dl" x1="' + (x - 14) + '" y1="' + y + '" x2="' + (x - 14) + '" y2="' + base + '"/><text class="g" x="' + (x - 20) + '" y="' + (y + h / 2) + '" text-anchor="end">' + d[0] + '</text>';
      out += '<line class="dl" x1="' + x + '" y1="' + (base + 12) + '" x2="' + (x + w) + '" y2="' + (base + 12) + '"/><text class="g" x="' + (x + w / 2) + '" y="' + (base + 26) + '" text-anchor="middle">' + d[1] + '</text>';
      out += '<text x="' + (x + w / 2) + '" y="' + (base + 48) + '" text-anchor="middle">' + d.join(' × ') + ' IN</text>';
    });
    cs.innerHTML = out;
  }

  /* ---------- build your safe → WhatsApp ---------- */
  var OPT = {
    bSize: ['Lifestyle 9×12×9 in', 'Lifestyle 10×13×11 in', 'Lifestyle 12×15×12 in', '2 ft', '2.5 ft', '3 ft', '3.5 ft', '4 ft', '5 ft', '6 ft', 'Strong room door 7 ft', 'Custom size'],
    bFinish: [['Cream-white (Standard)', 'var(--std)'], ['Antique bronze (Premium)', 'var(--pre)'], ['Matte charcoal (Defender)', 'var(--def)']],
    bLock: ['Iron key', 'SS key', 'Double lock', 'Triple lock', 'Digital number lock', 'Manual number lock']
  };
  var pick = { bSize: '6 ft', bFinish: 'Matte charcoal (Defender)', bLock: 'Double lock' };
  Object.keys(OPT).forEach(function (id) {
    var box = $('#' + id);
    box.innerHTML = OPT[id].map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, sw = Array.isArray(o) ? '<i style="background:' + o[1] + '"></i>' : '';
      return '<label>' + '<input type="radio" name="' + id + '" value="' + v + '"' + (v === pick[id] ? ' checked' : '') + '>' + sw + v + '</label>';
    }).join('');
    box.addEventListener('change', function (e) { pick[id] = e.target.value; summary(); });
  });
  function summary() {
    var msg = 'Hello Baztyon, I would like a quote.\nSize: ' + pick.bSize + '\nFinish: ' + pick.bFinish + '\nLock: ' + pick.bLock;
    $('#bSummary').innerHTML = 'SIZE: ' + pick.bSize + '<br>FINISH: ' + pick.bFinish + '<br>LOCK: ' + pick.bLock;
    $('#bSend').href = 'https://wa.me/919744250501?text=' + encodeURIComponent(msg);
  }
  $('#builder').addEventListener('submit', function (e) { e.preventDefault(); });
  summary();

  /* ---------- hero stat count-up ---------- */
  if (!reduce) $$('.hero-stats [data-count]').forEach(function (el) {
    var to = +el.dataset.count; el.textContent = el.hasAttribute('data-plain') ? '1900' : '0';
    setTimeout(function () { countTo(el, to, 1600); }, 500);
  });
})();
