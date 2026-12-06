/* Group push-to-talk on the wooded hillside. */
(function () {
  'use strict';
  const K = VZKit, { clamp, rgba } = K, { sin, cos, min, hypot, pow, PI } = Math, TAU = 2 * PI, rt = K.route;
  const R_P = 11, Z = { rmax: 1000, period: 0.7, rings: 3 }, LIFE = 2.1;
  const dist = (p, q) => hypot(p.x - q.x, p.y - q.y);
  const since = (T, t, d) => (t == null ? 0 : clamp((T - t) / d));
  const fade = (T, a, b) => (a == null ? 0 : clamp((T - a) / 0.22) * (b == null ? 1 : 1 - clamp((T - b) / 0.3)));
  const all = (a, n) => a.filter((h) => h != null).length === n;
  const zFrom = (t0) => Object.assign({}, Z, { phase: t0, start: t0 });
  // The first ring of a call begun at t0 reaches a phone d away between s0 and s1 (each phone is marked once).
  const hears = (s0, s1, d, t0) => d <= Z.rmax * 0.95 && K.zoneCrossed(s0, s1, d, zFrom(t0));
  const TURNED = { up: 'left', down: 'right', left: 'down', right: 'up' }; // the same side once the plan turns on a portrait stage
  const say = (g, p, text, k, side = 'up', tone) => g.chip(p.x, p.y, text, { k, tone, side: g.portrait ? TURNED[side] : side, gap: 16 });
  const F = (x, y, w, h) => ({ x: x - w / 2, y: y - h / 2, w, h }); // a frame by its centre

  /* ------------------------------------------------------------------ the hillside */
  const TRACK = rt([[-700, 1010], [-200, 930], [200, 830], [520, 730], [760, 590], [900, 420], [1150, 320], [1460, 250], [1760, 110], [2300, -150]], 180);
  const on = (s) => TRACK.at(s), FORK = 1760, F0 = on(FORK), BRIDGE = on(1870);
  const SIDE = rt([[F0.x, F0.y], [830, 280], [770, 100], [800, -150], [900, -520]], 140); // the other path
  const STREAM = rt([[930, -700], [990, -100], [1010, 200], [1050, 400], [1100, 580], [1170, 780], [1180, 1020], [1120, 1400], [1160, 2000]], 140);
  const HEAD = { x: 40, y: 1010, r: 200 }, REST = { x: 440, y: 865, r: 120 }; // the trailhead clearing; the rest stop
  function off(r, x, y) { // distance from a point to a route
    let m = 1e9; const P = r.pts;
    for (let i = 1; i < P.length; i++) {
      const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
      m = min(m, hypot(ax + dx * u - x, ay + dy * u - y));
    }
    return m;
  }
  const TREES = (() => {
    const r = K.rng(11), out = [], clear = [[HEAD, HEAD.r], [REST, REST.r]];
    for (let i = 0; i < 2600 && out.length < 460; i++) {
      const x = -1100 + r() * 4000, y = -800 + r() * 2700, t = 24 + r() * 22;
      if (off(TRACK, x, y) < 50 + t || off(SIDE, x, y) < 36 + t || off(STREAM, x, y) < 34 + t) continue;
      if (clear.some(([p, d]) => hypot(p.x - x, p.y - y) < d + t) || out.some(([a, b, c]) => hypot(a - x, b - y) < (c + t) * 0.8)) continue;
      out.push([x, y, t]);
    }
    return out;
  })();
  function ground(g) {
    const c = g.ctx, px = g.px, line = (r, w, col) => { c.lineJoin = c.lineCap = 'round'; g.path(r.pts, false); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    const plank = (x, y, a, l, w, col) => { const [sx, sy] = g.shade(5, 6); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(3,5,7,.4)'; c.fillRect(-l / 2 + sx, -w / 2 + sy, l, w); c.fillStyle = col; c.fillRect(-l / 2, -w / 2, l, w); c.strokeStyle = rgba('lane', 0.11); c.lineWidth = px; c.strokeRect(-l / 2 + 4, -w / 2 + 4, l - 8, w - 8); c.restore(); };
    const blob = (p, r) => { const q = K.rng(p.x * 7 + p.y); g.path(K.arcPts(p.x, p.y, r, 0, TAU, 18).map(([x, y]) => { const k = 0.9 + q() * 0.16; return [p.x + (x - p.x) * k, p.y + (y - p.y) * k]; })); c.fillStyle = '#283035'; c.fill(); };
    g.pavement([[-2400, -1800], [4200, -1800], [4200, 3000], [-2400, 3000]], { fill: '#20272B', grid: 0 }); // forest floor
    c.strokeStyle = rgba('lane', 0.045); c.lineWidth = px; // the slope, as faint contours
    for (let i = -9; i < 11; i++) { c.beginPath(); for (let x = -1800; x <= 3600; x += 60) c.lineTo(x, 1.1 * x + i * 290 - 900 + 46 * sin(x / 250 + i * 1.3)); c.stroke(); }
    blob(HEAD, HEAD.r); blob(REST, REST.r);
    line(STREAM, 56, '#1A2024'); line(STREAM, 30, '#12171A'); line(STREAM, 2, rgba('lane', 0.06));
    line(SIDE, 46, '#2A3136'); line(SIDE, 24, '#30373C');
    line(TRACK, 64, '#2C3338'); line(TRACK, 38, '#333A3F');
    plank(BRIDGE.x - 3, BRIDGE.y - 3, BRIDGE.a, 96, 72, '#4A5257'); // a plank bridge over the stream
    for (const [x, y, t] of TREES) g.tree(x, y, t);
    plank(REST.x + 10, REST.y + 12, 0.25, 130, 24, '#4F585E'); // a log to sit on

  }

  /* -------------------------------------------------------------- shared actors */
  const W = (route, s, v, a) => ({ rt: route, s, v, a }); // someone on a route: arc length, speed, a fixed heading if standing
  const go = (m, dt) => { if (m.v) m.s = clamp(m.s + m.v * dt, 0, m.rt.total); };
  const pose = (m) => { const p = m.rt.at(m.s); return { x: p.x, y: p.y, a: m.a != null ? m.a : m.v < 0 ? p.a + PI : p.a }; };
  const body = (g, p, vz) => g.person(p, { r: R_P, phone: vz ? null : 'off' });
  // A phone's zone while it sends, t0 to t1 (the kit's ring law); st < 1 is a quieter phone.
  function talk(g, p, T, t0, t1, st = 1) {
    if (T < t0) return;
    const c = g.ctx, px = g.px, f = since(T, t0, 0.3) * (1 - since(T, t1, 0.7));
    if (f > 0 && st === 1) { const R = Z.rmax / 2, gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); gr.addColorStop(0, rgba('zone', 0.26 * f)); gr.addColorStop(0.2, rgba('zone', 0.1 * f)); gr.addColorStop(1, rgba('zone', 0)); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, R, 0, TAU); c.fill(); }
    for (let e = t0; e <= min(T, t1) + 1e-6; e += Z.period) {
      const q = (T - e) / LIFE; if (q <= 0 || q >= 1) continue;
      const a = st * pow(1 - q, 1.1) * min(1, q / 0.04);
      c.beginPath(); c.arc(p.x, p.y, Z.rmax * (1 - pow(1 - q, 1.7)), 0, TAU);
      for (const [k, w] of [[0.1, 7], [0.16, 3.5], [1, 1.6]]) { c.strokeStyle = rgba('zone', a * k); c.lineWidth = w * px; c.stroke(); }
    }
  }
  const press = (g, p, T, t0, vz) => g.flash(p, T - t0, { l: 2 * R_P, w: 2 * R_P, tone: vz ? null : 'alert' }); // the outline pulses
  const nowhere = (g, p, T, t0, side) => { press(g, p, T, t0, false); say(g, p, 'No network', fade(T, t0), side, 'alert'); }; // Without VZ

  const T0 = 1, T1 = 9;
  K.mount({
    el: '#sim', ground,
    focus: F(900, 480, 1180, 664), portraitFocus: F(900, 480, 1000, 860),
    label: 'A responder speaks on VZ PTT. Nearby teammates hear the call on their phones.',
    lines: (o) => o.vz
      ? ['A team is spread out on a hillside. There is no network here.', 'A team member presses to talk on VZ PTT.', 'One responder talks. The team hears the message on compatible phones.']
      : ['The same hillside, with no network.', 'The group cannot hear the call.'],
    still: (vz) => (vz ? 3.3 : 2.2),
    init: () => ({ L: W(TRACK, 1650, 0, 2.5), team: [W(TRACK, 1170, 16), W(TRACK, 1400, 20), W(TRACK, 2000, -14), W(TRACK, 2260, 12)], walker: W(TRACK, 2330, -40), heard: [] }),
    update(s, dt, o) {
      const T = s.t + dt, L = pose(s.L);
      for (const m of s.team.concat(s.walker)) go(m, dt);
      if (o.vz) s.team.forEach((m, i) => { if (s.heard[i] == null && hears(s.t, T, dist(L, pose(m)), T0)) s.heard[i] = T; });
      s.over = T > (o.vz ? 6.7 : 5);
    },
    beat: (s, o) => (o.vz && all(s.heard, 4) ? 2 : s.t > T0 ? 1 : 0),
    draw(g, s, o) {
      const T = s.t, L = pose(s.L), P = s.team.map(pose);
      for (const p of P.concat(L)) body(g, p, o.vz);
      body(g, pose(s.walker), false); // not in the group: his phone stays grey
      if (!o.vz) return nowhere(g, L, T, T0);
      talk(g, L, T, T0, T1);
      for (const p of P.concat(L)) g.device(p.x, p.y);
      s.heard.forEach((h, i) => g.catchFx(P[i].x, P[i].y, T - h));
      press(g, L, T, T0, true);
      say(g, L, 'Talking', fade(T, T0, T1 + 0.4));
      say(g, P[0], 'Hears her', fade(T, s.heard[0]), 'down'); say(g, P[3], 'Hears her', fade(T, s.heard[3]), 'down');
    }
  });
})();
