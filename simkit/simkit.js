/*! VZ simkit 1.0. Shared Canvas 2D kit for the Vizible Zone simulations.
    No dependencies, no network, works from file://. See README.md for the visual rules. */
(function () {
  'use strict';

  /* tokens */
  const C = {
    paper: '#FFFFFF', surface: '#F6F6F4', ink: '#000000', muted: '#4D4D4D', line: '#E3E3E0',
    asphalt: '#1B2024', lane: '#E9ECEE', zone: '#FFC400', alert: '#C8321F',
    pave: '#252B30', off: '#6B767D'
  };
  const RGB = { zone: '255,196,0', lane: '233,236,238', alert: '200,50,31', dark: '5,8,10' };
  const FONT = 'Overpass, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const TAU = Math.PI * 2, STEP = 1 / 120, DWELL = 1.8, FADE = 0.45, LAG = 0.5, BEAT = 2.1;
  const rgba = (k, a) => 'rgba(' + RGB[k] + ',' + Math.max(0, a).toFixed(3) + ')';
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    out: (t) => 1 - Math.pow(1 - clamp(t), 3),
    inOut: (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    smooth: (t) => { t = clamp(t); return t * t * (3 - 2 * t); }
  };
  // Seeded random (mulberry32) and a stateless hash.
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(i, j) {
    let h = Math.imul((i | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((j | 0) + 0x632BE5AB, 0xC2B2AE35);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; return (h >>> 0) / 4294967296;
  }
  function route(wp, radius = 0) {
    const pts = [wp[0]];
    for (let i = 1; i < wp.length - 1; i++) {
      const [ax, ay] = wp[i - 1], [px, py] = wp[i], [bx, by] = wp[i + 1];
      const l1 = Math.hypot(px - ax, py - ay), l2 = Math.hypot(bx - px, by - py), r = Math.min(radius, l1 / 2, l2 / 2);
      const sx = px - ((px - ax) / l1) * r, sy = py - ((py - ay) / l1) * r, ex = px + ((bx - px) / l2) * r, ey = py + ((by - py) / l2) * r;
      for (let k = 0; k <= 10; k++) { const u = k / 10, v = 1 - u; pts.push([v * v * sx + 2 * v * u * px + u * u * ex, v * v * sy + 2 * v * u * py + u * u * ey]); }
    }
    pts.push(wp[wp.length - 1]);
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1];
    function at(s) {
      s = clamp(s, 0, total);
      let lo = 0, hi = len.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
      const [x1, y1] = pts[lo], [x2, y2] = pts[hi], u = (s - len[lo]) / (len[hi] - len[lo] || 1);
      return { x: x1 + (x2 - x1) * u, y: y1 + (y2 - y1) * u, a: Math.atan2(y2 - y1, x2 - x1) };
    }
    function find(test) { let lo = 0, hi = total; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (test(at(m))) hi = m; else lo = m; } return hi; }
    return { pts, total, at, find };
  }
  function arcPts(cx, cy, r, a0, a1, n = 10) { const out = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; }

  /* zone timing */
  // Rings leave the phone every `period` s and slow as they grow.
  const RING_K = 1.7, ringR = (p) => 1 - Math.pow(1 - p, RING_K);
  function zoneArrive(d, z) { return d > z.rmax ? null : (1 - Math.pow(1 - d / z.rmax, 1 / RING_K)) * z.period * (z.rings || 3); }
  function zoneCrossed(t0, t1, d, z) {
    const a = zoneArrive(d, z); if (a == null) return false;
    const ph = z.phase || 0, e = Math.floor((t1 - a - ph) / z.period) * z.period + ph;
    return e + a > t0 && !(e < z.start - 1e-9);
  }
  function zoneSince(t, d, z) {
    const a = zoneArrive(d, z); if (a == null) return Infinity;
    const ph = z.phase || 0, e = Math.floor((t - a - ph) / z.period) * z.period + ph; return e < z.start - 1e-9 ? Infinity : t - (e + a);
  }

  /* painter */
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function Painter(ctx, cam) { this.ctx = ctx; this.cam = cam; this.emit = []; this.box = []; this.t = 0; this.reduced = false; this.hold = -1; } // box: what is on screen, for the tests
  const P = Painter.prototype;
  Object.defineProperty(P, 'px', { get() { return 1 / this.cam.scale; } }); // one screen pixel in world units
  // Label size follows the stage (14.5 to 20 px).
  Object.defineProperty(P, 'fs', { get() { return clamp(9.6 + this.cam.w / 140, 14.5, 20) * (this.cam.ui || 1); } });
  Object.defineProperty(P, 'portrait', { get() { return this.cam.rot !== 0; } });
  P.world = function () { const c = this.cam, x = this.ctx; x.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); x.translate(c.w / 2, c.h / 2); x.rotate(c.rot); x.scale(c.scale, c.scale); x.translate(-c.cx, -c.cy); return this; };
  P.screen = function () { const c = this.cam; this.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); return this; };
  // An object in the tests' boxes: kind 'o' a person or vehicle, 'd' a phone dot; half sizes a, b turned by r.
  P.obj = function (x, y, a, b, r, n, q = 'o') { const [u, v] = this.toScreen(x, y), A = (r || 0) + this.cam.rot, C = Math.abs(Math.cos(A)), S = Math.abs(Math.sin(A)), k = this.cam.scale, X = (C * a + S * b) * k, Y = (S * a + C * b) * k; this.box.push([u - X, v - Y, u + X, v + Y, n, q]); };
  P.toScreen = function (x, y) { const c = this.cam, dx = (x - c.cx) * c.scale, dy = (y - c.cy) * c.scale, cs = Math.cos(c.rot), sn = Math.sin(c.rot); return [c.w / 2 + dx * cs - dy * sn, c.h / 2 + dx * sn + dy * cs]; };
  // A screen offset (px) as a world vector: shadows fall to the lower right.
  P.shade = function (dx, dy) { const c = this.cam, cs = Math.cos(-c.rot), sn = Math.sin(-c.rot); return [(dx * cs - dy * sn) / c.scale, (dx * sn + dy * cs) / c.scale]; };
  P.path = function (pts, close = true) { const c = this.ctx; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); return c; };
  /* ground */
  P.pavement = function (pts, o = {}) {
    const c = this.ctx, grid = o.grid ?? 40;
    this.path(pts); c.fillStyle = o.fill || C.pave; c.fill();
    if (!grid) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    c.save(); this.path(pts); c.clip(); c.beginPath();
    for (let x = Math.ceil(x0 / grid) * grid; x < x1; x += grid) { c.moveTo(x, y0); c.lineTo(x, y1); }
    for (let y = Math.ceil(y0 / grid) * grid; y < y1; y += grid) { c.moveTo(x0, y); c.lineTo(x1, y); }
    c.strokeStyle = rgba('lane', 0.035); c.lineWidth = this.px; c.stroke(); c.restore();
  };
  P.tree = function (x, y, r) {
    const c = this.ctx, q = rng((x * 13 + y * 7) | 0), [sx, sy] = this.shade(8, 10), lobes = [];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + q(); lobes.push([x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * (0.5 + q() * 0.16)]); }
    const blob = (dx, dy) => { c.beginPath(); for (const [lx, ly, lr] of lobes) { c.moveTo(lx + dx + lr, ly + dy); c.arc(lx + dx, ly + dy, lr, 0, TAU); } };
    blob(sx, sy); c.fillStyle = 'rgba(3,5,7,.34)'; c.fill();
    blob(0, 0); c.fillStyle = '#2B3236'; c.fill();
  };
  /* people */
  P.person = function (p, o = {}) {
    const al = o.alpha ?? 1; if (al <= 0.01) return;
    const c = this.ctx, r = o.r || 11, px = this.px; if (al > 0.3 && !o.ghost) this.obj(p.x, p.y, r, r, 0, 'a person');
    c.save(); c.globalAlpha = al;
    if (!o.ghost) { const [sx, sy] = this.shade(2.5, 3.5); c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(p.x + sx, p.y + sy, r, 0, TAU); c.fill(); }
    c.translate(p.x, p.y); c.rotate(p.a || 0);
    c.beginPath(); c.arc(0, 0, r, 0, TAU);
    if (o.ghost) { c.setLineDash([2.5 * px, 2.5 * px]); c.strokeStyle = rgba('lane', 0.75); c.lineWidth = px; c.stroke(); c.setLineDash([]); }
    else { c.strokeStyle = rgba('dark', 0.85); c.lineWidth = 3 * px; c.stroke(); c.fillStyle = '#F7F8F8'; c.fill(); } // dark halo keeps people clear of white markings
    // heading tick: a short wedge just ahead of the body
    c.beginPath(); c.moveTo(r + r * 0.62, 0); c.lineTo(r + 1.2 * px, -r * 0.36); c.lineTo(r + 1.2 * px, r * 0.36); c.closePath();
    if (o.ghost) { c.strokeStyle = rgba('lane', 0.6); c.lineWidth = px; c.stroke(); } else { c.fillStyle = '#F7F8F8'; c.fill(); }
    if (o.phone) { c.fillStyle = o.phone === 'zone' ? C.zone : C.off; c.beginPath(); c.arc(0, 0, r * 0.36, 0, TAU); c.fill(); }
    c.restore();
  };
  // A phone running VZ: an amber dot with a halo, drawn after atmosphere().
  P.device = function (x, y, o = {}) {
    const c = this.ctx, px = this.px, r = (o.r || 3.4) * px, g = c.createRadialGradient(x, y, 0, x, y, r * 4.5);
    g.addColorStop(0, rgba('zone', 0.42)); g.addColorStop(1, rgba('zone', 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4.5, 0, TAU); c.fill();
    c.fillStyle = C.zone; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); this.obj(x, y, r, r, 0, 'a phone', 'd');
  };

  P.catchFx = function (x, y, age, o = {}) {
    if (!(age >= 0 && age < 0.7)) return;
    const c = this.ctx, px = this.px, p = age / 0.7;
    c.strokeStyle = rgba('zone', (o.strength ?? 1) * Math.pow(1 - p, 1.3)); c.lineWidth = (1.75 - p) * px;
    c.beginPath(); c.arc(x, y, (5 + 18 * ease.out(p)) * px, 0, TAU); c.stroke();
  };
  // The actor's outline flashing: three calm pulses (one under reduced motion).
  P.flash = function (v, age, o = {}) {
    const dur = 1.2; if (!(age >= 0 && age < dur)) return;
    const c = this.ctx, px = this.px, l = o.l || 22, w = o.w || 22, n = this.reduced ? 1 : 3, ph = ((age / dur) * n) % 1;
    const grow = (3 + 12 * ease.out(ph)) * px, a = (1 - ph) * (0.35 + 0.65 * (1 - age / dur));
    c.save(); c.translate(v.x, v.y); c.rotate(v.a || 0); c.strokeStyle = rgba(o.tone === 'alert' ? 'alert' : 'zone', a); c.lineWidth = 1.5 * px;
    c.beginPath(); rr(c, -l / 2 - grow, -w / 2 - grow, l + 2 * grow, w + 2 * grow, Math.min(l, w) / 2 + grow); c.stroke(); c.restore();
  };
  P.beat = function () { const B = this.hold, f = clamp(Math.min(B, BEAT - B) / 0.3); return B < 0 ? 0 : this.reduced ? +(f > 0.5) : f; };
  P.chip = function (x, y, text, o = {}) {
    const k = clamp(o.k ?? 1) * (1 - this.beat()); if (k <= 0) return; // none beside the phone at its beat (Fable, sixth review)
    const c = this.ctx, cam = this.cam, [sx, sy] = this.toScreen(x, y), side = o.side || 'up', gap = o.gap ?? 22;
    const fs = this.fs, pad = Math.round(fs * 0.62), ar = Math.round(fs * 0.36);
    this.screen(); c.save(); c.font = '800 ' + fs + 'px ' + FONT;
    const h = Math.round(fs * 1.9), w = Math.round(c.measureText(text).width + 2 * pad);
    let bx = side === 'left' ? sx - gap - w : side === 'right' ? sx + gap : sx - w / 2;
    let by = side === 'up' ? sy - gap - h : side === 'down' ? sy + gap : sy - h / 2;
    bx = clamp(bx, 8, cam.w - w - 8); by = clamp(by, 8, cam.h - h - 8); if (k > 0.5) this.box.push([bx, by, bx + w, by + h, text]);
    const e = ease.out(k), mx = bx + w / 2, my = by + h / 2;
    c.globalAlpha = e; c.translate(mx, my); c.scale(0.94 + 0.06 * e, 0.94 + 0.06 * e); c.translate(-mx, -my);
    c.shadowColor = 'rgba(0,0,0,.32)'; c.shadowBlur = 12 * cam.dpr; c.shadowOffsetY = 2 * cam.dpr;
    c.fillStyle = o.tone === 'alert' ? C.alert : C.zone; c.beginPath(); rr(c, bx, by, w, h, Math.round(fs * 0.3));
    const tx = clamp(sx, bx + pad, bx + w - pad), ty = clamp(sy, by + ar + 3, by + h - ar - 3);
    if (sy > by + h) { c.moveTo(tx - ar, by + h); c.lineTo(tx, by + h + ar); c.lineTo(tx + ar, by + h); }
    else if (sy < by) { c.moveTo(tx + ar, by); c.lineTo(tx, by - ar); c.lineTo(tx - ar, by); }
    else if (sx < bx) { c.moveTo(bx, ty - ar); c.lineTo(bx - ar, ty); c.lineTo(bx, ty + ar); }
    else { c.moveTo(bx + w, ty + ar); c.lineTo(bx + w + ar, ty); c.lineTo(bx + w, ty - ar); }
    c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = o.tone === 'alert' ? '#FFFFFF' : C.ink; c.textBaseline = 'middle'; c.fillText(text, bx + pad, my + fs * 0.06);
    c.restore(); this.world();
  };
  /* mount */
  const ICON = {
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.8v10.4L13 8z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 3h2.6v10H4.2zM9.2 3h2.6v10H9.2z" fill="currentColor"/></svg>',
    replay: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6A4.9 4.9 0 1 0 4.7 4.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4.4 1.6v3.1h3.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const parseBool = (v) => (v === true || v === 'true' || v === '1' || v === 1 || v === 'with' ? true : v === false || v === 'false' || v === '0' || v === 0 || v === 'without' ? false : null);
  let uid = 0;
  let noiseTile = null;
  function noise() { // fixed asphalt grain, generated once from a seed
    if (noiseTile) return noiseTile;
    const n = document.createElement('canvas'); n.width = n.height = 128;
    const x = n.getContext('2d'), img = x.createImageData(128, 128), r = rng(4242);
    for (let i = 0; i < img.data.length; i += 4) { const v = r() < 0.5 ? 0 : 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = (r() * 9) | 0; }
    x.putImageData(img, 0, 0); return (noiseTile = n);
  }

  function mount(cfg) {
    const el = typeof cfg.el === 'string' ? document.querySelector(cfg.el) : cfg.el, id = ++uid;
    const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)'), q = new URLSearchParams(location.search), micro = q.get('micro') === '1';
    if (q.get('embed') === '1') document.documentElement.classList.add('vzs-embed');
    if (micro) document.documentElement.classList.add('vzs-micro'); // a demo under a row: the row carries name and status
    const act = !micro && cfg.act, once = micro || !!act; // act: a tap on the stage plays the run once
    const choices = cfg.choices || [], fn = (v, o) => (typeof v === 'function' ? v(o) : v);
    // An option's value as setOption takes it, else undefined.
    function pick(name, value) {
      if (name === 'vz' || name === 'compare') return parseBool(value) ?? undefined;
      const ch = choices.find((c) => c.name === name), b = parseBool(value); if (!ch) return;
      return ch.values.find((x) => String(x).toLowerCase() === String(value).toLowerCase()) ?? (ch.values.length === 2 && b != null ? ch.values[b ? 0 : 1] : undefined);
    }
    // Options from the query, validated as setOption does.
    const opts = Object.assign({ vz: true, compare: !!cfg.compare && !micro, micro }, cfg.options); // o.micro: a scene may trim a run for a row
    for (const n of ['vz'].concat(choices.map((c) => c.name))) { const v = q.has(n) ? pick(n, q.get(n)) : undefined; if (v !== undefined) { opts[n] = v; if (n === 'vz') opts.compare = false; } }
    const group = (name, label, vals, show) => `<div class="vzs-group" role="radiogroup" aria-label="${esc(label)}">${show ? `<span class="vzs-glabel" aria-hidden="true">${esc(label)}</span>` : ''}<span class="vzs-seg">${vals.map(([v, t]) => `<label><input type="radio" name="vzs${id}-${name}" value="${esc(v)}"><span>${esc(t)}</span></label>`).join('')}</span></div>`;
    el.classList.add('vzs');
    // Status rows stay in the bar under ?embed=1.
    const MARK = { today: 'today', dev: '', vision: 'vision' };
    const NAME = { today: 'Today', dev: 'In&nbsp;development', vision: 'Vision' };
    const levels = ['today', 'dev', 'vision'].filter((l) => (cfg.statuses || []).some(([lvl]) => lvl === l));
    const key = levels.map((l) => `<span><i class="${MARK[l]}"></i>${NAME[l]}</span>`).join('');
    const statuses = (cfg.statuses || []).map(([lvl, text]) => `<li><i class="${MARK[lvl] ?? ''}" aria-hidden="true"></i>${esc(text).replace(/In development/g, 'In&nbsp;development')}</li>`).join(''); // the label never splits
    el.innerHTML = `<div class="vzs-stage"><canvas role="img" aria-label="${esc(fn(cfg.label, opts) || '')}"></canvas><span class="vzs-illus" aria-hidden="true">Illustration</span>${act ? `<button type="button" class="vzs-act ${cfg.actPos || ''}"></button>${cfg.actAt ? '<button type="button" class="vzs-spot" tabindex="-1"></button>' : ''}` : ''}</div>`
      + '<div class="vzs-controls" role="group" aria-label="Simulation controls">'
      + group('vz', 'View', [['1', 'With VZ'], ['0', 'Without VZ']], false)
      + '<span class="vzs-pair"><button type="button" class="vzs-btn" data-act="play"></button>'
      + `<button type="button" class="vzs-btn" data-act="replay">${ICON.replay}<span>Replay</span></button></span>`
      + choices.filter((ch) => !ch.hidden && !micro).map((ch) => group(ch.name, ch.label, ch.values.map((v) => [v, v]), true)).join('') + '</div>'
      + '<div class="vzs-bar"><p class="vzs-caption" aria-live="polite" aria-atomic="true"></p><p class="vzs-note">Illustration. Not a recording.'
      + (cfg.notes || []).map((n) => '<br>' + esc(n)).join('') + '</p>'
      + (statuses && !micro ? `<ul class="vzs-statuses" aria-label="Status">${statuses}</ul><p class="vzs-key" aria-hidden="true">${key}</p>` : '') + '</div>';
    const stage = el.querySelector('.vzs-stage'), canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d');
    const capEl = el.querySelector('.vzs-caption'), playBtn = el.querySelector('[data-act=play]'), actBtn = act && el.querySelector('.vzs-act'), spot = act && cfg.actAt && el.querySelector('.vzs-spot');
    const cam = { w: 0, h: 0, dpr: 1, scale: 1, rot: 0, cx: 0, cy: 0, view: null };
    const g = new Painter(ctx, cam), bg = document.createElement('canvas'), bgP = new Painter(bg.getContext('2d'), cam);
    let cur, s, phase = 'run', phaseT = 0, acc = 0, last = null, raf = 0, clock = 0, bgKey = '', ended = false, begin = 0, snap = null;
    let playing = !reducedMQ.matches && !act, onScreen = true, capIdx = -1, capAt = -1e9;

    function startRun(vz) {
      cur = Object.assign({}, opts, { vz }); fit(); canvas.setAttribute('aria-label', fn(cfg.label, cur) || ''); // focus and label may follow the options
      s = cfg.init(cur, rng(cfg.seed || 1)); s.t = 0; acc = 0; capIdx = -1; g.hold = -1; g.done = false; snap = null;
      const t0 = cfg.start ? cfg.start(cur) : 0; while (s.t + STEP / 2 < t0) step(); begin = s.t; // a repeat run may skip its set-up
      sync();
    }
    const firstVz = () => (opts.compare ? true : opts.vz); // compare: With VZ first, then Without
    const step = () => { cfg.update(s, STEP, cur); s.t += STEP; }; // update sees s.t at the start of the step
    function seekTo(t, vz) { startRun(vz); phase = 'run'; while (s.t + STEP / 2 < t) step(); caption(true); render(); }
    const stillVz = () => (opts.compare ? true : opts.vz);
    function toStill() { const vz = stillVz(); startRun(vz); const t = cfg.still && !act ? cfg.still(vz, cur) : 0; phase = 'run'; while (s.t + STEP / 2 < t) step(); caption(true); render(); ended = true; sync(); }

    function caption(force) {
      const lines = cfg.lines(cur), want = Math.min(cfg.beat(s, cur), lines.length - 1);
      if (want === capIdx && !force) return true;
      if (force) capIdx = want; else if (capIdx < 0) capIdx = 0; else if (clock - capAt >= DWELL) capIdx = Math.min(capIdx + 1, want); else return false;
      capAt = clock; if (capEl.textContent !== lines[capIdx]) capEl.textContent = lines[capIdx];
      return capIdx === want;
    }
    function fit() {
      const r = stage.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const o = cur || opts, tall = h > w, portrait = cfg.rotate !== false && tall, f = (tall && fn(cfg.portraitFocus, o)) || fn(cfg.focus, o); // rotate: false keeps the plan upright but still uses portraitFocus
      const key = [w, h, dpr, f.x, f.y, f.w, f.h].join(); if (key === cam.key) return false; cam.key = key;
      canvas.width = bg.width = Math.round(w * dpr); canvas.height = bg.height = Math.round(h * dpr);
      const scale = portrait ? Math.min(w / f.h, h / f.w) : Math.min(w / f.w, h / f.h);
      Object.assign(cam, { w, h, dpr, scale, rot: portrait ? -Math.PI / 2 : 0, cx: f.x + f.w / 2, cy: f.y + f.h / 2 });
      const hw = w / 2 / scale, hh = h / 2 / scale, ex = portrait ? hh : hw, ey = portrait ? hw : hh;
      cam.view = { x0: cam.cx - ex, x1: cam.cx + ex, y0: cam.cy - ey, y1: cam.cy + ey };
      bgKey = ''; return true;
    }
    function ground() {
      const key = choices.map((ch) => (ch.live ? '' : cur[ch.name])).join() + '|' + canvas.width + 'x' + canvas.height;
      if (key === bgKey) return; bgKey = key;
      const b = bgP.ctx; bgP.emit.length = 0; bgP.box = []; b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = C.asphalt; b.fillRect(0, 0, bg.width, bg.height);
      bgP.world(); if (cfg.ground) cfg.ground(bgP, cur);
      b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = b.createPattern(noise(), 'repeat'); b.fillRect(0, 0, bg.width, bg.height);
    }
    function render() {
      if (!cam.w) fit();
      ground();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
      g.t = s.t; g.reduced = reducedMQ.matches; g.emit.length = 0; g.box = bgP.box.slice(); g.world();
      cfg.draw(g, s, cur);
      if (spot) { const p = cfg.actAt(cur, s), [x, y] = g.toScreen(p.x, p.y); spot.hidden = x < 0 || y < 0 || x > cam.w || y > cam.h; spot.style.left = clamp(x, 30, cam.w - 30) + 'px'; spot.style.top = clamp(y, 30, cam.h - 30) + 'px'; } // the act, in the scene; no ring once its target is off stage
      const f = phase === 'out' ? phaseT / FADE : phase === 'in' ? 1 - phaseT / FADE : 0;
      if (f > 0) { g.screen(); ctx.fillStyle = 'rgba(27,32,36,' + ease.smooth(f).toFixed(3) + ')'; ctx.fillRect(0, 0, cam.w, cam.h); }
      if (snap) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - ease.smooth(clamp((phaseT - DWELL) / FADE)); ctx.drawImage(snap, 0, 0); ctx.restore(); }
    }
    function frame(now) {
      raf = 0; if (!active()) return;
      const dt = last == null ? 0 : Math.min((now - last) / 1000, 0.1); last = now; clock += dt;
      // A phone view's beat (cfg.moment: its event; phone.js draws it): LAG after the event the scene holds still for BEAT.
      if (g.hold >= 0) { if ((g.hold += dt) >= BEAT) { g.hold = -1; g.done = true; } }
      else if (phase === 'run' || phase === 'out') {
        acc += dt;
        while (acc >= STEP) { step(); acc -= STEP; const m = phase === 'run' && !g.done && cfg.moment && cfg.moment(s, cur); if (typeof m == 'number' && s.t >= m + LAG) { g.hold = acc = 0; break; } }
      }
      if (phase === 'run' && s.over) { phase = once ? 'rest' : reducedMQ.matches ? 'swap' : 'out'; phaseT = 0; }
      else if (phase !== 'run') phaseT += dt;
      if ((phase === 'out' && phaseT >= FADE) || phase === 'swap') { startRun(opts.compare ? !cur.vz : cur.vz); phase = reducedMQ.matches ? 'run' : 'in'; phaseT = 0; }
      else if (phase === 'in' && phaseT >= FADE) phase = 'run';
      // The outcome, then its last frame fades over the opening (Fable, sixth review: never a blank stage between).
      if (phase === 'back' && phaseT >= DWELL && !snap && !reducedMQ.matches) { const p = shot(); startRun(stillVz()); snap = p; }
      const told = caption(false); render();
      if (phase === 'rest' && told) { if (!act) return rest(); phase = 'back'; phaseT = 0; } // once: played, every line read
      if (phase === 'back' && phaseT >= DWELL + (reducedMQ.matches ? 0 : FADE)) return rest(); // the outcome, then the opening again
      raf = requestAnimationFrame(frame);
    }
    const active = () => playing && onScreen && !document.hidden;
    function schedule() { if (active() && !raf) { last = null; raf = requestAnimationFrame(frame); } }
    function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; last = null; }
    // The run is over: a scene with an act rests on its opening again (its button and ring ready); a plate on its end.
    function rest() { playing = false; if (act) toStill(); else { ended = true; sync(); } }
    function shot() { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; }
    function sync() {
      playBtn.innerHTML = (playing ? ICON.pause : ICON.play) + `<span>${playing ? 'Pause' : 'Play'}</span>`;
      el.querySelectorAll('input[type=radio]').forEach((inp) => {
        const name = inp.name.split('-')[1], val = name === 'vz' ? (cur ? cur.vz : opts.vz) ? '1' : '0' : (cur || opts)[name];
        inp.checked = inp.value === String(val);
      });
      el.dataset.vz = cur && cur.vz ? 'with' : 'without';
      el.dataset.state = playing ? 'play' : ended ? 'rest' : 'pause';
      if (actBtn) actBtn.innerHTML = ICON.play + `<span class="vzs-sr">Play: </span>${esc(fn(act, cur || opts))}`;
      if (spot) spot.ariaLabel = 'Play: ' + fn(act, cur || opts);
    }
    // go: play from the start (Replay, the act, Play after the end).
    function restart(go) {
      phase = 'run'; phaseT = 0; ended = false; if (go) playing = true;
      if (reducedMQ.matches && !playing) toStill(); else { startRun(firstVz()); caption(true); render(); }
      sync(); schedule();
    }
    const api = {
      play() { if (ended) restart(true); else { playing = true; sync(); schedule(); } },
      pause() { playing = false; halt(); sync(); },
      reset() { restart(true); },
      setOption(name, value) {
        const v = pick(name, value); if (v === undefined) return false;
        if (name === 'vz') {
          if (opts.compare && phase === 'run' && cur.vz === v) { opts.compare = cur.compare = false; opts.vz = v; sync(); return true; }
          opts.compare = false; opts.vz = v;
        } else if (name === 'compare') opts.compare = v && !micro;
        else {
          opts[name] = v;
          if (choices.find((c) => c.name === name).live) { cur[name] = v; sync(); render(); return true; } // a view option: the run goes on
        }
        restart(once && !reducedMQ.matches); return true;
      },
      // Testing helpers, not part of the embedding contract (scan: the bounding boxes throughout a run).
      seek(t, vz = stillVz()) { seekTo(t, !!vz); },
      scan(vz, fn) { startRun(vz); for (let t = 0; t < 99; t += 0.5) { while (s.t + STEP / 2 < t) step(); render(); fn(t, g.box, !!s.over); if (s.over) break; } },
      info() { return Object.assign({ t: s.t, vz: cur.vz, compare: opts.compare, playing, phase, caption: capEl.textContent, boxes: g.box, hold: g.hold, start: begin, moment: cfg.moment ? cfg.moment(s, cur) : undefined }, cfg.debug ? cfg.debug(s, cur) : {}); }
    };
    playBtn.addEventListener('click', () => (playing ? api.pause() : api.play()));
    el.querySelector('[data-act=replay]').addEventListener('click', api.reset);
    for (const b of [actBtn, spot]) if (b) b.addEventListener('click', () => { api.reset(); playBtn.focus({ preventScroll: true }); }); // focus stays on a control
    el.querySelectorAll('input[type=radio]').forEach((inp) => {
      const name = inp.name.split('-')[1];
      inp.addEventListener(name === 'vz' ? 'click' : 'change', () => api.setOption(name, name === 'vz' ? inp.value === '1' : inp.value));
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? halt() : schedule()));
    new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) schedule(); else halt(); }).observe(stage);
    new ResizeObserver(() => { if (fit() && s) render(); }).observe(stage);
    reducedMQ.addEventListener('change', () => { if (reducedMQ.matches) { api.pause(); toStill(); } });
    fit();
    if (playing) { startRun(firstVz()); caption(true); render(); } else toStill();
    sync(); schedule();
    if (!window.VZSim) window.VZSim = api;
    return api;
  }

  window.VZKit = { C, RGB, FONT, rgba, clamp, lerp, ease, rng, hash, route, arcPts, zoneCrossed, zoneSince, mount, Painter, rr, LAG, BEAT };
})();
