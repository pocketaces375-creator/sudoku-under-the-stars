// Sudoku Under the Stars: per-board winning endings (canvas only, no images).
// Classic Night keeps the black hole (game.js). Every other board has its own ending here.
// API: Endings.has(id) / Endings.back(id, e) (before the grid) / Endings.front(id, e) (over the grid).
// e: { ctx, W, H, cx, cy, gx, gy, gs, safeT, safeB, k (0..1 over the ~5 s ending), t (s since win), s (0..1 settled), sky, ox, oy, name, glyph, css, mono, serif }
// Everything is allocation-free per frame: sprites are drawn once at load, particles are formulas of time.
(function () {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const R = new Float32Array(512); { let s = 20261128; for (let i = 0; i < 512; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; R[i] = s / 4294967296; } }
  const rnd = i => R[i & 511];

  // ---- soft glow sprites (made once)
  function mk(col) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32), s = `${col[0]},${col[1]},${col[2]}`;
    g.addColorStop(0, `rgba(${s},1)`); g.addColorStop(0.22, `rgba(${s},0.6)`); g.addColorStop(0.55, `rgba(${s},0.16)`); g.addColorStop(1, `rgba(${s},0)`);
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); return cv;
  }
  const S = {
    white: mk([255, 255, 255]), gold: mk([255, 214, 120]), orange: mk([255, 120, 50]), red: mk([255, 40, 70]), crimson: mk([170, 20, 40]), teal: mk([60, 220, 220]),
    green: mk([100, 255, 140]), lime: mk([150, 230, 80]), violet: mk([170, 90, 255]), pink: mk([255, 130, 190]), rose: mk([255, 170, 200]), cyan: mk([79, 240, 255]),
    amber: mk([255, 170, 70]), blue: mk([70, 140, 255]), silver: mk([205, 218, 245]), mint: mk([156, 236, 196]), magenta: mk([255, 60, 170]), moss: mk([120, 190, 80])
  };
  function petalSprite(a, b) {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 20; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g;
    c.beginPath(); c.moveTo(1, 10); c.quadraticCurveTo(10, -3, 31, 10); c.quadraticCurveTo(10, 23, 1, 10); c.fill(); return cv;
  }
  const PET = [petalSprite('#ffd0e2', '#ff8fbd'), petalSprite('#fff4f0', '#ffd8e4'), petalSprite('#ff9ec4', '#e8628f')];

  const L = c => { c.globalCompositeOperation = 'lighter'; };
  const N = c => { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; };
  function blob(c, sp, x, y, r, a) { if (a <= 0.004 || r <= 0.3) return; c.globalAlpha = a > 1 ? 1 : a; c.drawImage(sp, x - r, y - r, r * 2, r * 2); }
  function glint(c, x, y, r, a) { if (a <= 0.01) return; c.globalAlpha = a > 1 ? 1 : a; c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); }
  function ring(c, x, y, r, w, col, a) { if (a <= 0.01 || r < 1) return; c.globalAlpha = a > 1 ? 1 : a; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  function flash(e, col, a) { if (a <= 0.01) return; const c = e.ctx; c.globalAlpha = a > 1 ? 1 : a; c.fillStyle = col; c.fillRect(0, 0, e.W, e.H); }
  function gridFlare(e, col, a) { if (a <= 0.01) return; const c = e.ctx; c.globalAlpha = a > 1 ? 1 : a; c.fillStyle = col; c.fillRect(e.gx, e.gy, e.gs, e.gs); }
  function embers(e, sp, n, a, spd, size) {
    const c = e.ctx, vis = sm(e.k * 3) * a;
    for (let j = 0; j < n; j++) blob(c, sp, rnd(j) * e.W + Math.sin(e.t * 0.8 + j) * 12, e.H - ((e.t * (spd * (0.4 + rnd(j + 50))) + rnd(j + 9) * e.H) % e.H), size * (0.5 + rnd(j + 3)), vis * (0.3 + 0.7 * rnd(j + 7)));
  }
  // burst of n sparks from (x,y) at progress q (0..1)
  function burst(e, sp, x, y, n, q, speed, size, seed) {
    if (q <= 0 || q >= 1) return; const c = e.ctx, a = 1 - q;
    for (let j = 0; j < n; j++) { const ang = rnd(j + seed) * TAU, d = speed * (0.25 + rnd(j + seed + 40)) * (1 - (1 - q) * (1 - q)); blob(c, sp, x + Math.cos(ang) * d, y + Math.sin(ang) * d + q * q * 50, size * (0.5 + rnd(j + seed + 80)) * (0.4 + a), a); if (j % 5 === 0) glint(c, x + Math.cos(ang) * d, y + Math.sin(ang) * d + q * q * 50, size * 2, a); }
  }

  // ---- the sign's real constellation, drawing itself star by star
  function constel(e, p, a, sp) {
    if (!e.sky || p <= 0) return;
    const c = e.ctx, ed = e.sky.edges, n = ed.length, f = p * n, full = Math.floor(f), part = f - full;
    c.save(); c.translate(e.ox, e.oy); L(c);
    for (const b of e.sky.bg) { c.globalAlpha = a * 0.5 * sm(p * 2 - 0.2); c.fillStyle = '#cfe0ff'; c.fillRect(b[0], b[1], 1.4, 1.4); }
    c.globalAlpha = a * 0.9; c.strokeStyle = e.line; c.lineWidth = 1.7; c.beginPath();
    for (let i = 0; i < full && i < n; i++) { c.moveTo(ed[i][0][0], ed[i][0][1]); c.lineTo(ed[i][1][0], ed[i][1][1]); }
    if (full < n) { const q = ed[full]; c.moveTo(q[0][0], q[0][1]); c.lineTo(lerp(q[0][0], q[1][0], part), lerp(q[0][1], q[1][1], part)); }
    c.stroke();
    const m = Math.min(n, full + 1);
    for (let i = 0; i < m; i++) {
      const q = ed[i], tw = 1 + 0.25 * Math.sin(e.t * 3 + i * 1.7), born = i === full ? part : 1;
      blob(c, sp, q[0][0], q[0][1], (9 + 3 * (1 - born)) * tw, a); blob(c, S.white, q[0][0], q[0][1], 3.6, a * 0.9);
      if (i < full || part > 0.95) { blob(c, sp, q[1][0], q[1][1], 9 * tw, a); blob(c, S.white, q[1][0], q[1][1], 3.6, a * 0.9); }
    }
    c.restore(); N(c);
  }
  // glyph + name of the sign
  function label(e, a) {
    a *= (e.lf == null ? 1 : e.lf); // BOARDSKY: the skin's sign leaves before the level's constellation facts settle
    if (a <= 0.01) return; const c = e.ctx; L(c); blob(c, e.spA, e.cx, e.safeT + 34, 90, a * 0.35); N(c);
    c.globalAlpha = a; c.fillStyle = e.css; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 30px ${e.serif}`; if ('letterSpacing' in c) c.letterSpacing = '3px';
    c.fillText(e.glyph + '  ' + e.name.toUpperCase(), e.cx, e.safeT + 34); if ('letterSpacing' in c) c.letterSpacing = '0px'; c.globalAlpha = 1;
  }
  function finale(e, a0, a1) {
    const k = e.k, settle = 1 - 0.35 * e.s;
    constel(e, sm((k - a0) / (a1 - a0)), settle, e.spA);
    label(e, sm((k - a1 + 0.12) / 0.12) * (1 - 0.25 * e.s));
  }

  // =============================== ZODIAC: FIRE ===============================
  // Aries: a ram of fire charges across the sky and the stars burst on impact.
  function ramHead(c, x, y, z, a) {
    L(c); blob(c, S.orange, x, y, z * 2.6, a * 0.8); blob(c, S.gold, x, y, z * 1.4, a); blob(c, S.white, x, y, z * 0.6, a);
    c.globalAlpha = a; c.strokeStyle = '#ffd9a0'; c.lineWidth = z * 0.2; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); for (let q = 0; q <= 1.001; q += 0.08) { const ang = q * 4.6 * s + (s > 0 ? -1.2 : 1.2), r = z * (1.0 - q * 0.68); const px = x - z * 0.15 + Math.cos(ang) * r, py = y + s * z * 0.85 + Math.sin(ang) * r * 0.8; if (q === 0) c.moveTo(px, py); else c.lineTo(px, py); } c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + z * 0.45, y - z * 0.15, z * 0.1, 0, TAU); c.fill(); N(c);
  }
  const aries = {
    back(e) { const c = e.ctx; L(c); blob(c, S.orange, e.cx, e.H * 0.95, e.W * 0.9, 0.35 * sm(e.k * 3)); embers(e, S.orange, 34, 0.9, 55, 5); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, p = cl(k / 0.4), ease = Math.pow(p, 1.4), x = lerp(-90, e.cx, ease), y = e.cy + Math.sin(p * 17) * 6 - p * 10;
      if (k < 0.4) { L(c); for (let i = 1; i < 26; i++) { const tp = p - i * 0.016; if (tp < 0) break; blob(c, i < 8 ? S.gold : S.orange, lerp(-90, e.cx, Math.pow(tp, 1.4)) - i * 2, y + Math.sin(i * 0.8 + e.t * 20) * 5, 30 - i, 0.55 * (1 - i / 26)); } N(c); ramHead(c, x, y, 20, 1); }
      const q = (k - 0.4) / 0.6; if (q > 0) {
        L(c); flash(e, 'rgb(255,170,90)', 0.55 * (1 - cl(q * 3)));
        for (let i = 0; i < 3; i++) { const rq = cl(q * 1.5 - i * 0.18); ring(c, e.cx, e.cy, rq * e.W * 0.95, 7 * (1 - rq) + 1, i ? '#ff9a4a' : '#ffe2a8', (1 - rq) * 0.9); }
        blob(c, S.gold, e.cx, e.cy, 90 * (1 - cl(q * 2)), 0.9); burst(e, S.gold, e.cx, e.cy, 70, cl(q * 1.15), e.W * 0.7, 6, 1); burst(e, S.orange, e.cx, e.cy, 40, cl(q * 1.1), e.W * 0.4, 9, 200);
        gridFlare(e, 'rgb(255,110,40)', 0.3 * (1 - cl(q * 2.2))); N(c);
      }
      finale(e, 0.52, 0.88);
    }
  };
  // Leo: a sun-mane flares open and a roar shockwave rolls out.
  const leo = {
    back(e) { const c = e.ctx, k = e.k, g = sm(k * 2.2); L(c); blob(c, S.gold, e.cx, e.cy, e.gs * 0.9, 0.3 * g); c.translate(e.cx, e.cy); c.rotate(e.t * 0.18); c.fillStyle = 'rgba(255,200,90,0.20)'; c.globalAlpha = g;
      for (let i = 0; i < 20; i++) { c.rotate(TAU / 20); const len = e.H * (i % 2 ? 0.42 : 0.62) * g; c.beginPath(); c.moveTo(-12, 0); c.lineTo(0, -len); c.lineTo(12, 0); c.fill(); }
      N(c); },
    front(e) {
      const c = e.ctx, k = e.k; L(c);
      c.save(); c.translate(e.cx, e.cy); c.rotate(-e.t * 0.35); const m = sm(k * 2.5); // flame mane
      for (let i = 0; i < 28; i++) { c.rotate(TAU / 28); const rr = e.gs * (0.5 + 0.06 * Math.sin(e.t * 5 + i * 1.3)) * m; blob(c, i % 2 ? S.orange : S.gold, 0, -rr, 20 + 10 * rnd(i), 0.55 * m); }
      c.restore(); L(c);
      const q = (k - 0.38) / 0.62; if (q > 0) {
        flash(e, 'rgb(255,226,150)', 0.7 * (1 - cl(q * 3.5)));
        for (let i = 0; i < 4; i++) { const rq = cl(q * 1.4 - i * 0.12); ring(c, e.cx, e.cy, rq * e.W * 1.05, 11 * (1 - rq) + 1, i % 2 ? '#ffb347' : '#fff0c0', (1 - rq) * 0.85); }
        burst(e, S.gold, e.cx, e.cy, 60, cl(q * 1.2), e.W * 0.75, 6, 7); gridFlare(e, 'rgb(255,190,60)', 0.35 * (1 - cl(q * 2)));
      }
      N(c); finale(e, 0.5, 0.88);
    }
  };
  // Sagittarius: the archer looses an arrow; its comet trail lights the sky and a star ignites.
  const sagittarius = {
    back(e) { const c = e.ctx, k = e.k; L(c); const r = sm((k - 0.3) / 0.4); blob(c, S.amber, e.W * 0.5, e.H * 0.45, e.W * 0.9, 0.16 * r); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, W = e.W, H = e.H, sx = W * 0.14, sy = H * 0.62, tx = W * 0.84, ty = e.safeT + 120, dx = tx - sx, dy = ty - sy, D = Math.hypot(dx, dy), ux = dx / D, uy = dy / D, ang = Math.atan2(dy, dx);
      const pull = sm(k / 0.22), rel = (k - 0.22) / 0.3, shot = cl(rel), hd = shot * shot * (3 - 2 * shot) * D;
      if (k < 0.5) { // the bow
        c.save(); c.translate(sx, sy); c.rotate(ang); L(c); c.globalAlpha = 0.95 * (1 - cl((k - 0.3) / 0.2)); c.strokeStyle = '#ffd08a'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.arc(-30, 0, 85, -1.0, 1.0); c.stroke();
        const bx = -30 + Math.cos(1.0) * 85, by = Math.sin(1.0) * 85, nock = -30 - pull * 34 + (rel > 0 ? 34 : 0); c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx, -by); c.lineTo(rel > 0 ? 32 : nock, 0); c.lineTo(bx, by); c.stroke();
        if (rel <= 0) { c.lineWidth = 3; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(nock, 0); c.lineTo(nock + 80, 0); c.stroke(); blob(c, S.gold, nock + 82, 0, 12, 0.9); }
        c.restore();
      }
      if (rel > 0) {
        L(c); const tail = Math.min(hd, 260);
        for (let i = 0; i < 34; i++) { const d = hd - i * (tail / 34); if (d < 0) break; blob(c, i < 10 ? S.gold : S.amber, sx + ux * d + Math.sin(i * 0.9 + e.t * 12) * 3, sy + uy * d + Math.cos(i * 1.3 + e.t * 12) * 3, 22 - i * 0.5, 0.5 * (1 - i / 34)); }
        c.globalAlpha = 0.55 * (1 - 0.65 * sm((k - 0.6) / 0.3)); const g = c.createLinearGradient(sx, sy, sx + ux * hd, sy + uy * hd); g.addColorStop(0, 'rgba(255,170,70,0)'); g.addColorStop(1, 'rgba(255,230,170,1)'); c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + ux * hd, sy + uy * hd); c.stroke();
        for (let j = 0; j < 16; j++) { const f = rnd(j) * Math.min(1, hd / D); blob(c, S.amber, sx + ux * f * D + (rnd(j + 9) - 0.5) * 70, sy + uy * f * D + (rnd(j + 5) - 0.5) * 70, 30 + 20 * rnd(j + 2), 0.13 * (1 - 0.5 * e.s)); glint(c, sx + ux * f * D + (rnd(j + 9) - 0.5) * 50, sy + uy * f * D + (rnd(j + 5) - 0.5) * 50, 5, 0.7 * sm(shot * 3 - rnd(j) * 2) * (0.5 + 0.5 * Math.sin(e.t * 4 + j))); }
        if (shot < 1) { blob(c, S.white, sx + ux * hd, sy + uy * hd, 12, 1); } else {
          const q = cl((k - 0.52) / 0.48); blob(c, S.gold, tx, ty, 20 + 70 * (1 - q), 0.9 * (1 - q) + 0.35); ring(c, tx, ty, q * W * 0.6, 5 * (1 - q) + 1, '#ffe2a8', (1 - q)); burst(e, S.gold, tx, ty, 50, q, W * 0.55, 6, 31); }
        N(c);
      }
      finale(e, 0.58, 0.9);
    }
  };

  // =============================== ZODIAC: EARTH ===============================
  // Taurus: an earth-gold bull rises from the horizon and flowers of light bloom.
  const taurus = {
    back(e) { const c = e.ctx; L(c); blob(c, S.gold, e.cx, e.gy + e.gs * 0.8, e.W * 0.8, 0.25 * sm(e.k * 2.5)); for (let j = 0; j < 24; j++) blob(c, S.gold, rnd(j) * e.W, e.H - ((e.t * (8 + 14 * rnd(j + 4)) + rnd(j + 8) * e.H) % e.H), 3 + 3 * rnd(j + 1), 0.4 * sm(e.k * 3) * rnd(j + 6)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, hz = e.gy + e.gs * 0.86, z = e.gs * 0.3, rise = sm(k / 0.4), by = hz + z * 0.9 - rise * z * 2.5, bx = e.cx;
      if (rise > 0) {
        c.save(); c.translate(bx, by); c.scale(z, z); c.lineJoin = 'round';
        c.fillStyle = 'rgba(70,52,22,0.78)'; c.strokeStyle = '#ffd77a'; c.lineWidth = 0.05; c.shadowColor = 'rgba(255,200,90,0.8)'; c.shadowBlur = 12;
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.5, -0.5); c.bezierCurveTo(s * 1.35, -0.2, s * 1.55, -0.9, s * 1.05, -1.5); c.bezierCurveTo(s * 1.25, -0.9, s * 0.95, -0.7, s * 0.5, -0.7); c.fill(); c.stroke(); }
        c.beginPath(); c.ellipse(0, 0, 0.62, 0.86, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, 0.64, 0.42, 0.3, 0, 0, TAU); c.fill(); c.stroke();
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.8, -0.28, 0.26, 0.12, s * 0.5, 0, TAU); c.fill(); c.stroke(); }
        c.shadowBlur = 0; c.restore(); L(c);
        blob(c, S.gold, bx + z * 0.26, by - z * 0.15, z * 0.2, rise); blob(c, S.red, bx - z * 0.26, by - z * 0.15, z * (0.24 + 0.04 * Math.sin(e.t * 4)), rise); blob(c, S.white, bx + z * 0.26, by - z * 0.15, z * 0.06, rise); blob(c, S.white, bx - z * 0.26, by - z * 0.15, z * 0.06, rise); N(c);
      }
      c.fillStyle = 'rgba(40,30,12,0.8)'; c.fillRect(0, hz, e.W, e.H - hz); L(c); blob(c, S.gold, e.cx, hz, e.W * 0.55, 0.2 * sm(k * 3)); c.globalAlpha = 0.9 * sm(k * 4); c.strokeStyle = '#ffd77a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, hz); c.lineTo(e.W, hz); c.stroke();
      for (let i = 0; i < 11; i++) { // flowers of light
        const b = sm((k - 0.3 - i * 0.025) / 0.22); if (b <= 0) continue; const fx = e.W * (i + 0.5) / 11, fh = (24 + 46 * rnd(i)) * b, fy = hz - fh, rr = (6 + 7 * rnd(i + 5)) * b, sw = Math.sin(e.t * 1.5 + i) * 3;
        c.globalAlpha = 0.8; c.strokeStyle = '#9ad47a'; c.lineWidth = 2; c.beginPath(); c.moveTo(fx, hz); c.quadraticCurveTo(fx + sw, hz - fh * 0.5, fx + sw, fy); c.stroke();
        for (let p = 0; p < 6; p++) { const a = p / 6 * TAU + e.t * 0.3; blob(c, i % 2 ? S.white : S.gold, fx + sw + Math.cos(a) * rr, fy + Math.sin(a) * rr, rr * 0.8, 0.7 * b); }
        blob(c, S.amber, fx + sw, fy, rr * 0.8, b); }
      burst(e, S.gold, e.cx, hz, 40, cl((k - 0.35) / 0.4), e.W * 0.5, 5, 61); N(c); finale(e, 0.55, 0.9);
    }
  };
  // Virgo: a sheaf of wheat grows from stars and the grains drift up.
  const virgo = {
    back(e) { const c = e.ctx; L(c); blob(c, S.gold, e.cx, e.gy + e.gs * 0.9, e.W * 0.9, 0.22 * sm(e.k * 2.5)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, bx = e.cx, by = e.gy + e.gs * 1.02; L(c);
      for (let i = 0; i < 9; i++) {
        const g = sm((k - i * 0.025) / 0.5); if (g <= 0) continue; const a = (i - 4) * 0.15, len = e.gs * (0.9 - Math.abs(i - 4) * 0.045) * g, sway = Math.sin(e.t * 1.3 + i) * 6 * g;
        const ex = bx + Math.sin(a) * len + sway, ey = by - Math.cos(a) * len, cx2 = bx + Math.sin(a) * len * 0.45 + sway * 0.2, cy2 = by - Math.cos(a) * len * 0.5;
        c.globalAlpha = 0.85; c.strokeStyle = '#d9c46a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(cx2, cy2, ex, ey); c.stroke();
        for (let j = 0; j < 7; j++) { const f = 1 - j * 0.045, px = (1 - f) * (1 - f) * bx + 2 * (1 - f) * f * cx2 + f * f * ex, py = (1 - f) * (1 - f) * by + 2 * (1 - f) * f * cy2 + f * f * ey;
          for (const s of [-1, 1]) { blob(c, S.gold, px + s * 6, py - 4, 8, 0.75 * g); } }
        blob(c, S.white, ex, ey - 6, 7, g * (0.6 + 0.4 * Math.sin(e.t * 3 + i)));
        for (let j = 0; j < 5; j++) { const u = ((e.t * (0.12 + 0.05 * rnd(i * 5 + j)) + rnd(i * 5 + j + 20)) % 1); blob(c, S.gold, ex + Math.sin(u * 9 + i + j) * 22, ey - u * e.gs * 0.7, 2 + 3 * (1 - u), g * (1 - u) * 0.9); } }
      c.globalAlpha = 0.9; c.strokeStyle = '#ffe9a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx - 22, by - e.gs * 0.18); c.quadraticCurveTo(bx, by - e.gs * 0.14, bx + 22, by - e.gs * 0.18); c.stroke(); N(c);
      finale(e, 0.55, 0.9);
    }
  };
  // Capricorn: the sea-goat climbs a mountain of stars to a summit beacon.
  const capricorn = {
    back(e) { const c = e.ctx; L(c); blob(c, S.mint, e.cx, e.H * 0.9, e.W, 0.14 * sm(e.k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, W = e.W, sx = e.cx + e.gs * 0.04, sy = e.gy + e.gs * 0.1, n = 9, bx0 = -10, by0 = e.gy + e.gs * 1.0;
      const pxs = e._px || (e._px = new Float32Array(n)), pys = e._py || (e._py = new Float32Array(n));
      for (let i = 0; i < n; i++) { const f = i / (n - 1), zig = (i % 2 ? 1 : -1) * 14 * (1 - f); pxs[i] = lerp(bx0, sx, f) + zig; pys[i] = lerp(by0, sy, Math.pow(f, 0.8)) + (i % 2 ? 6 : -6) * (1 - f); }
      const built = sm(k / 0.3); L(c);
      for (const m of [0, 1]) { c.globalAlpha = (m ? 0.35 : 0.8) * built; c.strokeStyle = m ? '#6ab0a0' : '#e8a074'; c.lineWidth = m ? 1 : 1.6; c.beginPath();
        for (let i = 0; i < n; i++) { const x = m ? W - pxs[i] * 0.9 : pxs[i], y = m ? pys[i] + 30 : pys[i]; if (i) c.lineTo(x, y); else c.moveTo(x, y); } if (!m) c.lineTo(W + 10, by0 + 10); c.stroke(); }
      for (let i = 0; i < n; i++) blob(c, S.amber, pxs[i], pys[i], 11 + 2 * Math.sin(e.t * 3 + i), built * (i / n + 0.3));
      const p = sm((k - 0.12) / 0.55) * (n - 1), i0 = Math.min(n - 2, Math.floor(p)), f = p - i0, gx = lerp(pxs[i0], pxs[i0 + 1], f), gy = lerp(pys[i0], pys[i0 + 1], f), slope = Math.atan2(pys[i0 + 1] - pys[i0], pxs[i0 + 1] - pxs[i0]);
      for (let i = 0; i <= i0; i++) blob(c, S.mint, pxs[i], pys[i] - 8, 11, 0.7 * (1 - 0.3 * e.s)); // footprints of light
      if (k > 0.1) { // the sea-goat
        c.save(); c.translate(gx, gy - 18); c.rotate(slope * 0.6); c.scale(1.9, 1.9); blob(c, S.gold, 0, 0, 30, 0.7); N(c); c.fillStyle = '#ffe3c0'; c.strokeStyle = '#ffd5a0'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(0, 0, 11, 6.5, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(11, -6, 4.5, 0, TAU); c.fill();
        c.beginPath(); c.arc(9, -12, 5, PI * 0.9, PI * 1.9); c.stroke(); c.beginPath(); c.arc(-11, 3, 8, -1.2, 2.2); c.stroke(); // horn + fish-tail curl
        c.beginPath(); c.moveTo(-4, 5); c.lineTo(-6 + Math.sin(e.t * 12) * 2, 13); c.moveTo(5, 5); c.lineTo(6 - Math.sin(e.t * 12) * 2, 13); c.stroke(); c.restore(); L(c);
      }
      const q = cl((k - 0.66) / 0.34); if (q > 0 || e.s > 0) { // summit beacon
        const bm = 1 - 0.25 * e.s; const g = c.createLinearGradient(0, sy, 0, 0); g.addColorStop(0, 'rgba(255,230,170,0.9)'); g.addColorStop(1, 'rgba(255,230,170,0)'); c.globalAlpha = bm * Math.min(1, q * 3) * (0.85 + 0.15 * Math.sin(e.t * 5)); c.fillStyle = g; c.fillRect(sx - 7, 0, 14, sy);
        blob(c, S.gold, sx, sy, 60 + 14 * Math.sin(e.t * 4), bm); blob(c, S.white, sx, sy, 16, bm); ring(c, sx, sy, q * W * 0.55, 4 * (1 - q) + 1, '#ffe6b0', (1 - q)); burst(e, S.gold, sx, sy, 30, q, W * 0.4, 5, 91); glint(c, sx, sy, 34, bm); }
      N(c); finale(e, 0.6, 0.92);
    }
  };

  // =============================== ZODIAC: AIR ===============================
  function figure(c, x, y, z, a, sp, ang) {
    L(c); blob(c, sp, x, y, z * 2.4, a * 0.8); N(c); c.globalAlpha = a; c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = z * 0.16; c.lineCap = 'round';
    c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.arc(0, -z * 1.1, z * 0.34, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(0, -z * 0.7); c.lineTo(0, z * 0.45); c.moveTo(-z * 0.7, -z * 0.15); c.lineTo(0, -z * 0.5); c.lineTo(z * 0.7, -z * 0.15); c.moveTo(0, z * 0.45); c.lineTo(-z * 0.4, z * 1.1); c.moveTo(0, z * 0.45); c.lineTo(z * 0.4, z * 1.1); c.stroke(); c.restore(); c.globalAlpha = 1;
  }
  // Gemini: two star-figures spiral toward each other and join hands.
  const gemini = {
    back(e) { const c = e.ctx; L(c); blob(c, S.silver, e.cx, e.cy, e.W * 0.8, 0.14 * sm(e.k * 2)); for (let j = 0; j < 30; j++) blob(c, S.silver, rnd(j) * e.W + Math.sin(e.t + j) * 20, ((e.t * 14 * (0.5 + rnd(j + 2)) + rnd(j + 9) * e.H) % e.H), 18 + 20 * rnd(j + 3), 0.05); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, p = cl(k / 0.5), W = e.W; let jx = 0, jy = 0;
      for (let t = 0; t < 2; t++) {
        const s = t ? 1 : -1, sp = t ? S.gold : S.cyan, pos = q => { const r = (1 - sm(q)) * W * 0.62, th = (t ? 0 : PI) + q * TAU * 1.5; return [e.cx + Math.cos(th) * r, e.cy + Math.sin(th) * r * 0.8]; };
        L(c); for (let i = 1; i < 22; i++) { const q = p - i * 0.014; if (q < 0) break; const pp = pos(q); blob(c, sp, pp[0], pp[1], 18 - i * 0.6, 0.55 * (1 - i / 22)); }
        const hp = pos(p), z = 17 + 13 * sm((k - 0.45) / 0.15); jx = hp[0]; jy = hp[1];
        const dx = e.cx + s * 15 - hp[0], dy = e.cy + e.gs * 0.34 - hp[1], m = sm((k - 0.5) / 0.2);
        figure(c, lerp(hp[0], hp[0] + dx, m), lerp(hp[1], hp[1] + dy, m), z, 1, sp, (1 - m) * Math.sin(e.t * 4 + s) * 0.5);
      }
      const q = cl((k - 0.5) / 0.3); if (q > 0) { L(c); flash(e, 'rgb(220,230,255)', 0.55 * (1 - cl(q * 3))); ring(c, e.cx, e.cy + e.gs * 0.34, q * W * 0.5, 4 * (1 - q) + 1, '#dce6ff', 1 - q); ring(c, e.cx, e.cy + e.gs * 0.34, q * W * 0.3, 2, '#ffd9a0', 1 - q); burst(e, S.silver, e.cx, e.cy + e.gs * 0.34, 36, q, W * 0.5, 5, 17); blob(c, S.white, e.cx, e.cy + e.gs * 0.34 - 12, 26 * (1 - q) + 8, 0.7); N(c); }
      finale(e, 0.56, 0.9);
    }
  };
  // Libra: scales form from stars and settle level.
  const libra = {
    back(e) { const c = e.ctx; L(c); blob(c, S.rose, e.cx, e.cy, e.W * 0.8, 0.14 * sm(e.k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, px = e.cx, py = e.gy + e.gs * 0.3, Lb = e.gs * 0.33, ch = e.gs * 0.26, built = sm(k / 0.22);
      const ang = 0.4 * Math.cos(k * TAU * 2.3) * (1 - sm((k - 0.1) / 0.62)), ca = Math.cos(ang), sa = Math.sin(ang);
      const lx = px - Lb * ca, ly = py - Lb * sa, rx = px + Lb * ca, ry = py + Lb * sa; L(c);
      c.globalAlpha = 0.9 * built; c.strokeStyle = '#f4d3e8'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(px, py + e.gs * 0.55); c.lineTo(px, py); c.moveTo(lx, ly); c.lineTo(rx, ry); c.stroke();
      c.lineWidth = 1.3; c.beginPath(); for (const [x, y] of [[lx, ly], [rx, ry]]) { c.moveTo(x, y); c.lineTo(x - 34, y + ch); c.moveTo(x, y); c.lineTo(x + 34, y + ch); c.moveTo(x, y); c.lineTo(x, y + ch); } c.stroke();
      for (const [x, y] of [[lx, ly], [rx, ry]]) { c.globalAlpha = 0.95 * built; c.strokeStyle = '#ffe3f2'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 38, y + ch); c.quadraticCurveTo(x, y + ch + 26, x + 38, y + ch); c.stroke(); blob(c, S.rose, x, y, 10, built); blob(c, S.white, x, y, 4, built); blob(c, S.pink, x - 38, y + ch, 7, built); blob(c, S.pink, x + 38, y + ch, 7, built); }
      blob(c, S.white, px, py, 8, built); blob(c, S.rose, px, py, 24, built * 0.8);
      for (let j = 0; j < 12; j++) { const f = cl((k - 0.1 - j * 0.02) / 0.22); if (f <= 0 || f >= 1) continue; blob(c, S.gold, lx + (rnd(j) - 0.5) * 30, lerp(e.safeT, ly + ch, f * f), 5, 1 - f * 0.5); }
      const q = cl((k - 0.7) / 0.3); if (q > 0 || e.s > 0) { blob(c, S.rose, px, py + ch, 70 + 20 * Math.sin(e.t * 3), 0.5 * Math.min(1, q * 2)); ring(c, px, py + ch * 0.5, q * e.W * 0.5, 4 * (1 - q) + 1, '#ffd6ee', 1 - q); burst(e, S.rose, px, py + ch * 0.5, 30, q, e.W * 0.5, 5, 77); }
      N(c); finale(e, 0.56, 0.9);
    }
  };
  // Aquarius: water of stars pours from the urn in streams.
  const aquarius = {
    back(e) { const c = e.ctx; L(c); blob(c, S.blue, e.cx, e.H * 0.5, e.W * 1.1, 0.14 * sm(e.k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, ux = e.cx, uy = e.safeT + 76, tilt = -0.75 * sm(k / 0.14), front = sm((k - 0.06) / 0.34) * e.H * 1.05;
      L(c);
      for (let st = 0; st < 3; st++) {
        const off = (st - 1) * 42, tone = st === 1 ? S.white : st ? S.cyan : S.blue;
        for (let j = 0; j < 34; j++) { const u = (e.t * 0.5 + rnd(st * 40 + j)) % 1, d = u * e.H * 1.05; if (d > front) continue; const sx = ux + 52 * Math.sin(-tilt) + off * Math.min(1, d / 160) + Math.sin(d * 0.018 + st * 2 + e.t * 3) * (10 + d * 0.03), sy = uy + 20 + d;
          blob(c, tone, sx, sy, 3 + 5 * rnd(st * 40 + j + 7), 0.8 * (1 - 0.35 * e.s)); if (j % 6 === 0) glint(c, sx, sy, 6, 0.8); } }
      const lv = e.H - e.safeB - 70 - sm((k - 0.35) / 0.4) * 36; const g = c.createLinearGradient(0, lv, 0, e.H); g.addColorStop(0, 'rgba(92,204,255,0.0)'); g.addColorStop(0.2, 'rgba(92,204,255,0.28)'); g.addColorStop(1, 'rgba(40,120,230,0.4)'); c.globalAlpha = sm((k - 0.2) / 0.3); c.fillStyle = g; c.fillRect(0, lv, e.W, e.H - lv);
      for (let r = 0; r < 4; r++) { const q = (e.t * 0.6 + r * 0.25) % 1; ring(c, ux + 60 + (r % 2) * 30 - 40 + 0, lv + 4, q * 90, 1.5, '#bff0ff', (1 - q) * 0.6 * sm((k - 0.3) / 0.2)); }
      N(c); c.save(); c.translate(ux, uy); c.rotate(tilt); c.fillStyle = 'rgba(20,70,130,0.85)'; c.strokeStyle = '#9fe2ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, -44); c.lineTo(18, -44); c.quadraticCurveTo(24, -30, 34, -6); c.quadraticCurveTo(52, 34, 20, 56); c.lineTo(-20, 56); c.quadraticCurveTo(-52, 34, -34, -6); c.quadraticCurveTo(-24, -30, -18, -44); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-36, 8); c.quadraticCurveTo(0, 22, 36, 8); c.stroke(); c.restore();
      finale(e, 0.6, 0.92);
    }
  };

  // =============================== ZODIAC: WATER ===============================
  // Cancer: the moon rises and a tide of light washes up the screen.
  const cancer = {
    back(e) { const c = e.ctx, k = e.k, mr = 46, mx = e.W * 0.78, my = lerp(e.H * 1.1, e.safeT + 118, sm(k / 0.45)); L(c); blob(c, S.silver, mx, my, 200, 0.45 * sm(k * 2)); N(c);
      c.save(); c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.clip(); c.fillStyle = '#eef6ff'; c.beginPath(); c.rect(mx - mr * 2, my - mr * 2, mr * 4, mr * 4); c.arc(mx + mr * 0.42, my - mr * 0.1, mr * 0.84, 0, TAU); c.fill('evenodd'); c.restore(); },
    front(e) {
      const c = e.ctx, k = e.k, lvl = sm(k / 0.55) * 0.62 - 0.2 * sm((k - 0.62) / 0.38), top = e.H - lvl * e.H;
      for (let l = 0; l < 3; l++) { const y0 = top + l * 22, ph = e.t * (1.6 + l * 0.5) + l * 2; c.fillStyle = l === 0 ? 'rgba(76,206,222,0.20)' : l === 1 ? 'rgba(40,150,190,0.20)' : 'rgba(30,110,170,0.24)';
        c.beginPath(); c.moveTo(0, e.H); for (let x = 0; x <= e.W + 12; x += 12) c.lineTo(x, y0 + Math.sin(x * 0.02 + ph) * (10 - l * 2) + Math.sin(x * 0.047 - ph * 1.3) * 4); c.lineTo(e.W, e.H); c.fill(); }
      L(c); c.globalAlpha = 0.7; c.strokeStyle = '#d6fbff'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= e.W + 12; x += 12) { const y = top + Math.sin(x * 0.02 + e.t * 1.6) * 10 + Math.sin(x * 0.047 - e.t * 2) * 4; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
      for (let j = 0; j < 22; j++) { const u = (e.t * 0.25 * (0.5 + rnd(j + 2)) + rnd(j)) % 1; blob(c, S.teal, rnd(j + 5) * e.W + Math.sin(e.t + j) * 14, e.H - u * (e.H - top), 3 + 4 * rnd(j + 6), 0.7 * (1 - u) * sm(k * 3)); }
      for (let j = 0; j < 14; j++) glint(c, rnd(j + 30) * e.W, top - 6 + rnd(j + 31) * 40, 5, 0.8 * Math.max(0, Math.sin(e.t * 3 + j * 2)));
      N(c); finale(e, 0.6, 0.92);
    }
  };
  // Scorpio: the tail arcs over and the stinger star, Antares, ignites red.
  const scorpio = {
    back(e) { const c = e.ctx; L(c); blob(c, S.violet, e.cx, e.cy, e.W * 0.9, 0.18 * sm(e.k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, p = sm(k / 0.55), cx0 = e.cx + 6, cy0 = e.gy + e.gs * 0.64, nseg = 15; L(c);
      const pt = u => { const a = lerp(PI * 1.12, -PI * 0.3, u), r = e.gs * (0.5 - 0.1 * u * u); return a; };
      let tx = 0, ty = 0, ta = 0;
      for (let i = 0; i < nseg; i++) { const u = i / (nseg - 1); if (u > p) break; const a = pt(u), r = e.gs * (0.5 - 0.12 * u * u); const x = cx0 + Math.cos(a) * r, y = cy0 + Math.sin(a) * r * 0.95; tx = x; ty = y; ta = a;
        const z = 14 - 8 * u; blob(c, S.violet, x, y, z * 2.1, 0.55); N(c); c.globalAlpha = 0.95; c.strokeStyle = '#d9a8ff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, z * 0.6, 0, TAU); c.stroke(); L(c);
        if (i === 0) { for (const s of [-1, 1]) { N(c); c.strokeStyle = '#cf93ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 30 - 24, y + 30, x + s * 44 - 24, y + 4); c.stroke(); L(c); } } }
      const q = cl((k - 0.55) / 0.45);
      if (p >= 0.99) { const sx = tx - Math.sin(ta) * 14, sy = ty + Math.cos(ta) * 14; // the stinger hooks down
        const pulse = 1 + 0.15 * Math.sin(e.t * 6); flash(e, 'rgb(255,30,70)', 0.28 * (1 - cl(q * 2.5))); blob(c, S.red, sx, sy, (28 + 70 * sm(q * 2)) * pulse, 1); blob(c, S.white, sx, sy, 9 + 6 * q, 1);
        for (let r = 0; r < 8; r++) { const a = r / 8 * TAU + e.t * 0.4; c.globalAlpha = 0.6 * sm(q * 2); c.strokeStyle = '#ff4a6a'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14); c.lineTo(sx + Math.cos(a) * (50 + 50 * q), sy + Math.sin(a) * (50 + 50 * q)); c.stroke(); }
        for (let r = 0; r < 3; r++) { const rq = cl(q * 1.6 - r * 0.2); ring(c, sx, sy, rq * e.W * 0.9, 5 * (1 - rq) + 1, '#ff3d6e', (1 - rq) * 0.9); } burst(e, S.red, sx, sy, 50, q, e.W * 0.6, 6, 111); gridFlare(e, 'rgb(255,40,90)', 0.22 * (1 - cl(q * 2))); }
      N(c); finale(e, 0.62, 0.92);
    }
  };
  // Pisces: two glowing fish circle each other in a ring.
  function fish(c, x, y, ang, z, sp, tail) {
    L(c); blob(c, sp, x, y, z * 2.6, 0.7); N(c); c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(0, 0, z, z * 0.48, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-z * 0.8, 0); c.lineTo(-z * 1.6, -z * 0.55 + tail); c.lineTo(-z * 1.6, z * 0.55 + tail); c.closePath(); c.fill(); c.fillStyle = '#123'; c.beginPath(); c.arc(z * 0.55, -z * 0.1, z * 0.1, 0, TAU); c.fill(); c.restore();
  }
  const pisces = {
    back(e) { const c = e.ctx; L(c); blob(c, S.mint, e.cx, e.cy, e.W * 0.85, 0.15 * sm(e.k * 2)); blob(c, S.violet, e.cx, e.cy + 60, e.W * 0.6, 0.1 * sm(e.k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, rx = e.gs * 0.4, ry = e.gs * 0.3, th = q => TAU * 1.7 * sm(q) + Math.max(0, e.t - 5) * 0.4, vis = sm(k / 0.12);
      L(c); const cur = th(k);
      for (let j = 0; j < 2; j++) { const sp = j ? S.violet : S.mint; for (let i = 1; i < 60; i++) { const a = cur + j * PI - i * 0.055; if (a < j * PI) break; blob(c, sp, e.cx + Math.cos(a) * rx, e.cy + Math.sin(a) * ry, 9 - i * 0.07, 0.4 * (1 - i / 60) * vis + (a < cur - 1 ? 0.0 : 0)); } }
      const ringA = sm((k - 0.45) / 0.3) * (1 - 0.3 * e.s); for (let i = 0; i < 70; i++) { const a = i / 70 * TAU; blob(c, i % 2 ? S.violet : S.mint, e.cx + Math.cos(a) * rx, e.cy + Math.sin(a) * ry, 6, 0.5 * ringA * (0.6 + 0.4 * Math.sin(e.t * 3 + i * 0.5))); }
      const ax = e.cx + Math.cos(cur) * rx, ay = e.cy + Math.sin(cur) * ry, bx = e.cx + Math.cos(cur + PI) * rx, by = e.cy + Math.sin(cur + PI) * ry; // the cord between them
      N(c); L(c); c.globalAlpha = 0.5 * vis; c.strokeStyle = '#e8fff6'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(e.cx + Math.sin(e.t) * 20, e.cy - 40 * vis, bx, by); c.stroke(); N(c);
      for (let j = 0; j < 2; j++) { const a = cur + j * PI, x = e.cx + Math.cos(a) * rx, y = e.cy + Math.sin(a) * ry, tg = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx); c.globalAlpha = vis; fish(c, x, y, tg, 26, j ? S.violet : S.mint, Math.sin(e.t * 9 + j) * 4); }
      const q = cl((k - 0.5) / 0.35); L(c); burst(e, S.mint, e.cx, e.cy, 30, q, e.W * 0.5, 4, 141); for (let j = 0; j < 26; j++) blob(c, S.white, rnd(j) * e.W + Math.sin(e.t * 2 + j) * 10, e.H - ((e.t * 40 * (0.4 + rnd(j + 1)) + rnd(j + 2) * e.H) % e.H), 2 + 3 * rnd(j + 3), 0.5 * vis); N(c);
      finale(e, 0.58, 0.9);
    }
  };

  // =============================== SPECIAL BOARDS ===============================
  // Abyss: a vast eye opens behind the grid, tendrils reach in and recoil, it blinks and sinks back.
  function eyeAmount(e) { const k = e.k, o = sm((k - 0.1) / 0.2), blink = k > 0.7 && k < 0.8 ? Math.abs((k - 0.75) / 0.05) : 1; let open = o * blink; if (e.t > 5) { const m = (e.t - 5) % 6.5; if (m > 5.8) open *= Math.abs((m - 6.15) / 0.35); } return open; }
  const abyss = {
    back(e) {
      const c = e.ctx, k = e.k, open = eyeAmount(e), vis = 1 - 0.68 * sm((k - 0.8) / 0.2), w = e.W * 0.62, h = e.gs * 0.4 * open; if (open <= 0.02) return;
      c.save(); c.translate(e.cx, e.cy); c.globalAlpha = vis;
      c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 2, w, 0); c.quadraticCurveTo(0, h * 2, -w, 0); c.closePath(); c.fillStyle = 'rgba(170,190,140,0.3)'; c.fill(); c.clip();
      const ix = Math.sin(e.t * 0.7) * w * 0.12 + (k > 0.45 && k < 0.7 ? Math.sin(e.t * 40) * 3 : 0), ir = e.gs * 0.34; const g = c.createRadialGradient(ix, 0, ir * 0.1, ix, 0, ir); g.addColorStop(0, '#000'); g.addColorStop(0.35, '#7a0a1c'); g.addColorStop(0.7, '#3c7a24'); g.addColorStop(1, '#0a1608');
      c.fillStyle = g; c.beginPath(); c.arc(ix, 0, ir, 0, TAU); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.ellipse(ix, 0, ir * 0.13 * (1 + 0.3 * Math.sin(e.t * 3)), ir * 0.95, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(190,20,40,0.55)'; c.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const a = PI + (i / 8 - 0.5) * 2.2; c.beginPath(); c.moveTo(Math.cos(a) * w, Math.sin(a) * h); c.quadraticCurveTo(Math.cos(a) * w * 0.7, Math.sin(a) * h * 1.4 + (i % 2 ? 8 : -8), ix + Math.cos(a) * ir * 1.1, Math.sin(a) * ir * 0.4); c.stroke(); }
      c.restore(); c.save(); c.translate(e.cx, e.cy); c.globalAlpha = vis; c.strokeStyle = '#2a0710'; c.lineWidth = 6; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 2, w, 0); c.quadraticCurveTo(0, h * 2, -w, 0); c.stroke(); c.restore(); c.globalAlpha = 1;
      L(c); blob(c, S.crimson, e.cx, e.cy, e.W * 0.7, 0.2 * vis * (0.7 + 0.3 * Math.sin(e.t * 1.3))); N(c);
    },
    front(e) {
      const c = e.ctx, k = e.k, reach = sm(k / 0.36) * (1 - sm((k - 0.52) / 0.18)) + 0.1 * sm(k * 2); const hit = cl((k - 0.5) / 0.3);
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 0; i < 7; i++) {
        const a0 = i / 7 * TAU + 0.35, bx = e.cx + Math.cos(a0) * e.W * 0.95, by = e.cy + Math.sin(a0) * e.H * 0.62, rr = reach * (0.55 + 0.3 * rnd(i)), tx = lerp(bx, e.cx, rr), ty = lerp(by, e.cy, rr); let px = bx, py = by;
        for (let s = 1; s <= 14; s++) { const f = s / 14, wob = Math.sin(f * 7 + e.t * 2.6 + i * 2) * 26 * f * (1 - f * 0.4), nx = lerp(bx, tx, f) + wob * Math.cos(a0 + 1.57), ny = lerp(by, ty, f) + wob * Math.sin(a0 + 1.57);
          c.strokeStyle = '#0c140a'; c.lineWidth = 17 * (1 - f) + 2; c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); c.strokeStyle = 'rgba(120,190,70,0.55)'; c.lineWidth = 4 * (1 - f) + 0.6; c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
          if (s % 3 === 0 && f < 0.85) { c.fillStyle = 'rgba(170,30,50,0.7)'; c.beginPath(); c.arc(nx, ny + 2, 2 * (1 - f) + 1, 0, TAU); c.fill(); } px = nx; py = ny; }
      }
      L(c); if (k > 0.5) { gridFlare(e, 'rgb(150,255,90)', 0.5 * (1 - hit)); flash(e, 'rgb(60,200,90)', 0.2 * (1 - cl(hit * 2.5))); ring(c, e.cx, e.cy, hit * e.W * 0.8, 6 * (1 - hit) + 1, '#d6ffb0', 1 - hit); for (let j = 0; j < 18; j++) glint(c, e.gx + rnd(j) * e.gs, e.gy + rnd(j + 40) * e.gs, 6, (1 - hit) * 0.9); } N(c);
      // a handful of distant eyes open in the dark once it has recoiled
      for (let j = 0; j < 5; j++) { const o = sm((k - 0.78 - j * 0.03) / 0.1) * (e.t > 5 && ((e.t * 0.5 + j * 1.7) % 5) > 4.6 ? 0.1 : 1); if (o <= 0.01) continue; const ex = rnd(j + 60) * e.W, ey = j % 2 ? e.H * 0.08 + rnd(j + 70) * 40 + e.safeT : e.H * 0.9 - rnd(j + 71) * 40;
        L(c); blob(c, S.red, ex, ey, 16, 0.45 * o * (1 - 0.3 * e.s)); N(c); c.globalAlpha = 0.9 * o * (1 - 0.3 * e.s); c.fillStyle = '#b3d86a'; c.beginPath(); c.ellipse(ex, ey, 7, 3.2 * o, 0, 0, TAU); c.fill(); c.fillStyle = '#000'; c.fillRect(ex - 0.8, ey - 3, 1.6, 6 * o); c.globalAlpha = 1; }
    }
  };
  // Blossom: a petal storm swirls into a big heart, then a flower blooms with sparkles and soft pink light.
  const NP = 100;
  function heartPt(i, sc) { const u = i / NP * TAU, s = Math.sin(u); return [16 * s * s * s * sc, -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * sc]; }
  const blossom = {
    back(e) { const c = e.ctx, k = e.k; L(c); blob(c, S.pink, e.cx, e.cy, e.W * 0.95, 0.3 * sm(k * 2.5) * (1 - 0.3 * e.s)); blob(c, S.gold, e.cx, e.cy - 40, e.W * 0.5, 0.1 * sm(k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, sc = e.gs * 0.027 * (1 + 0.025 * Math.sin(e.t * 2.4) * e.s), form = sm((k - 0.38) / 0.28), bl = sm((k - 0.66) / 0.26), swirl = 1 - sm(k / 0.5);
      for (let i = 0; i < NP; i++) {
        const sp = 1.6 + rnd(i) * 1.6, ang = rnd(i + 100) * TAU + e.t * sp * (0.4 + swirl), rad = (0.12 + rnd(i + 200) * 0.9) * e.W * 0.75 * (0.3 + swirl) + 14;
        const sx = e.cx + Math.cos(ang) * rad * 1.1, sy = e.cy + Math.sin(ang) * rad * 0.85 - (1 - swirl) * 0, hp = heartPt(i, sc), hx = e.cx + hp[0], hy = e.cy + hp[1] - e.gs * 0.04;
        const x = lerp(sx, hx, form), y = lerp(sy, hy, form), rot = lerp(ang * 2 + e.t * sp, Math.atan2(hp[1] * 0.4, hp[0]) + 1.57, form) + Math.sin(e.t * 3 + i) * 0.2 * (1 - form);
        const a = Math.min(1, k * 5) * (1 - 0.35 * bl * (i % 2)) * (1 - 0.15 * e.s);
        c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a; const z = 0.6 + 0.5 * rnd(i + 300); c.drawImage(PET[i % 3], -10 * z, -6 * z, 20 * z, 12 * z); c.restore();
      }
      c.globalAlpha = 1; L(c);
      if (bl > 0) { for (let r = 0; r < 2; r++) for (let p = 0; p < 10; p++) { const a = p / 10 * TAU + r * 0.31 + e.t * (r ? -0.25 : 0.25), d = (r ? 22 : 40) * bl * (e.gs / 380) * 1.35; blob(c, r ? S.rose : S.pink, e.cx + Math.cos(a) * d, e.cy - e.gs * 0.04 + Math.sin(a) * d, 26 * bl * (e.gs / 380) + 6, 0.7 * bl); }
        blob(c, S.gold, e.cx, e.cy - e.gs * 0.04, 24 * bl, 0.95 * bl); blob(c, S.white, e.cx, e.cy - e.gs * 0.04, 9 * bl, bl); ring(c, e.cx, e.cy, cl((k - 0.66) / 0.3) * e.W * 0.8, 3, '#ffd6e8', 1 - cl((k - 0.66) / 0.3)); }
      for (let j = 0; j < 26; j++) { const g = Math.max(0, Math.sin(e.t * (2 + rnd(j + 3) * 3) + j * 2.3)); const x = e.cx + (rnd(j) - 0.5) * e.gs * 1.15, y = e.cy + (rnd(j + 50) - 0.5) * e.gs * 1.0; glint(c, x, y, 4 + 7 * g, g * sm((k - 0.3) / 0.2)); blob(c, S.gold, x, y, 4 + 6 * g, 0.5 * g * sm((k - 0.3) / 0.2)); }
      for (let j = 0; j < 8; j++) { const u = (e.t * 0.12 + rnd(j + 90)) % 1; N(c); c.globalAlpha = 0.8 * sm(k * 3) * (1 - u); c.fillStyle = '#ff9fc4'; const hx = rnd(j + 91) * e.W + Math.sin(u * 8 + j) * 14, hy = e.H - u * e.H * 0.9, hz = 4 + 3 * rnd(j); c.beginPath(); c.moveTo(hx, hy + hz); c.bezierCurveTo(hx - hz * 2, hy - hz * 0.4, hx - hz * 0.8, hy - hz * 1.6, hx, hy - hz * 0.4); c.bezierCurveTo(hx + hz * 0.8, hy - hz * 1.6, hx + hz * 2, hy - hz * 0.4, hx, hy + hz); c.fill(); L(c); }
      N(c);
    }
  };
  // Lost Signal: static clears, glitch bars fade, the transmission locks on and decodes, the waveform goes steady.
  let SCAN = null;
  const LINES = ['SIGNAL RECEIVED', '> SOURCE: DEEP SPACE', '> LOCK: STABLE', '> MESSAGE: PUZZLE SOLVED'];
  const signal = {
    back(e) { const c = e.ctx; L(c); blob(c, S.green, e.cx, e.cy, e.W * 0.9, 0.12 * sm(e.k * 2)); N(c); },
    front(e) {
      const c = e.ctx, k = e.k, W = e.W, H = e.H, noise = 1 - sm((k - 0.05) / 0.5), lock = sm((k - 0.5) / 0.22); c.save();
      if (!SCAN) { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4; const cc = cv.getContext('2d'); cc.fillStyle = 'rgba(0,0,0,0.0)'; cc.fillRect(0, 0, 4, 4); cc.fillStyle = 'rgba(70,255,190,0.07)'; cc.fillRect(0, 0, 4, 1); SCAN = c.createPattern(cv, 'repeat'); }
      c.fillStyle = SCAN; c.fillRect(0, 0, W, H);
      const sn = Math.floor(280 * noise) + 5; for (let i = 0; i < sn; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(210,255,240,0.55)' : 'rgba(20,60,50,0.7)'; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 14, 1 + Math.random() * 2); }
      const gb = k < 0.6 && Math.floor(e.t * 16) % 2 ? 6 : 1; for (let i = 0; i < gb; i++) { const y = Math.random() * H, h = 3 + Math.random() * 20 * (1 - k); c.globalAlpha = 0.28 * (1 - k * 0.8); c.fillStyle = Math.random() < 0.5 ? '#4ff0ff' : '#ff3caa'; c.fillRect(Math.random() * 40 - 20, y, W, h); c.globalAlpha = 1; }
      c.globalAlpha = 1; L(c);
      const wy = e.gy - 16, amp = lerp(36, 14, lock); c.strokeStyle = '#5cf2ff'; for (let pass = 0; pass < 2; pass++) { c.globalAlpha = pass ? 0.95 : 0.3; c.lineWidth = pass ? 2 : 7; c.beginPath(); for (let i = 0; i <= 60; i++) { const x = i / 60 * W, y = wy + (Math.sin(x * 0.045 - e.t * 6) * amp + (Math.random() - 0.5) * 70 * (1 - lock) * amp / 36) * (0.4 + 0.6 * sm(k * 4)); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
      const kb = sm((k - 0.3) / 0.25) * (1 - 0.0), bs = lerp(W * 0.7, e.gs * 0.54, kb), bl = 22; c.globalAlpha = (0.9 * sm((k - 0.3) / 0.1)) * (1 - 0.6 * e.s); c.strokeStyle = lock > 0.9 ? '#7dffc6' : '#4ff0ff'; c.lineWidth = 3; c.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = e.cx + sx * bs, y = e.cy + sy * bs; c.moveTo(x - sx * bl, y); c.lineTo(x, y); c.lineTo(x, y - sy * bl); } c.stroke();
      if (lock > 0.9) { ring(c, e.cx, e.cy, 8 + 40 * cl((k - 0.7) / 0.1) + 6 * Math.sin(e.t * 5), 2, '#7dffc6', 0.6 * (1 - 0.6 * e.s)); gridFlare(e, 'rgb(70,255,190)', 0.18 * (1 - cl((k - 0.72) / 0.2))); }
      N(c); c.font = `700 24px ${e.mono}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const ty = e.gy - 120, fa = 1 - 0.65 * e.s;
      for (let i = 0; i < LINES.length; i++) { const t0 = 0.5 + i * 0.1, n = Math.floor(cl((k - t0) / 0.1) * LINES[i].length); if (e.t > 5) { } if (n <= 0) continue; const s = e.t > 5 ? LINES[i] : LINES[i].slice(0, n); c.globalAlpha = fa; c.fillStyle = i ? '#7dffc6' : '#5cf2ff'; c.font = `700 ${i ? 13 : 22}px ${e.mono}`; c.fillText(s + (i === LINES.length - 1 && Math.floor(e.t * 2) % 2 ? '_' : ''), e.cx, ty + (i ? 12 + i * 18 : 0)); }
      c.globalAlpha = 1; c.restore();
    }
  };
  // =============================== OTHER PAID BOARDS ===============================
  // Aurora: curtains of green and violet light sweep across the sky.
  const aurora = {
    back(e) { const c = e.ctx, k = e.k; L(c);
      for (let r = 0; r < 4; r++) { const col = r % 2 ? 'rgba(150,90,255,' : 'rgba(60,255,170,', base = e.safeT + 40 + r * 55;
        for (let x = 0; x < e.W; x += 9) { const g = sm(k * 1.6 - x / e.W * 0.6 - r * 0.08); if (g <= 0) continue; const y = base + Math.sin(x * 0.012 + e.t * 0.9 + r * 2) * 40 + Math.sin(x * 0.03 - e.t * 1.7) * 14, len = (140 + 90 * Math.sin(x * 0.02 + e.t + r)) * g;
          c.globalAlpha = 0.5 * g * (1 - 0.3 * e.s); const gr = c.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, col + '0.0)'); gr.addColorStop(0.15, col + '0.7)'); gr.addColorStop(1, col + '0)'); c.fillStyle = gr; c.fillRect(x, y, 9, len); } }
      N(c); },
    front(e) { const c = e.ctx; L(c); for (let j = 0; j < 36; j++) glint(c, rnd(j) * e.W, e.safeT + rnd(j + 40) * e.H * 0.5, 4 + 4 * rnd(j + 5), Math.max(0, Math.sin(e.t * 2 + j * 3)) * sm(e.k * 2)); gridFlare(e, 'rgb(90,255,180)', 0.22 * Math.sin(cl((e.k - 0.3) / 0.4) * PI)); N(c); }
  };
  // Nebula: gas clouds bloom outward and new stars are born inside them.
  const nebula = {
    back(e) { const c = e.ctx, k = e.k; L(c);
      for (let j = 0; j < 12; j++) { const a = rnd(j) * TAU + e.t * 0.05, d = sm(k * 1.3 - rnd(j + 20) * 0.3) * e.W * (0.15 + 0.45 * rnd(j + 5)); blob(c, j % 3 === 0 ? S.blue : j % 3 === 1 ? S.magenta : S.violet, e.cx + Math.cos(a) * d, e.cy + Math.sin(a) * d * 1.1, e.W * (0.35 + 0.3 * rnd(j + 9)) * sm(k * 2), 0.2 * (1 - 0.3 * e.s)); }
      N(c); },
    front(e) { const c = e.ctx, k = e.k; L(c);
      for (let j = 0; j < 40; j++) { const born = (k - 0.15 - rnd(j) * 0.55) / 0.12; if (born <= 0) continue; const pulse = 1 + 0.2 * Math.sin(e.t * 3 + j); const x = e.cx + (rnd(j + 60) - 0.5) * e.W * 0.95, y = e.cy + (rnd(j + 90) - 0.5) * e.H * 0.8;
        blob(c, S.white, x, y, (3 + 5 * rnd(j + 5)) * pulse, 1); blob(c, S.pink, x, y, 20 * Math.min(1, born) * pulse, 0.5); if (born < 1) ring(c, x, y, 40 * born, 2, '#ffd0f4', 1 - born); if (j % 3 === 0) glint(c, x, y, 12 * pulse, 0.8); }
      gridFlare(e, 'rgb(255,120,220)', 0.2 * Math.sin(cl((k - 0.35) / 0.4) * PI)); N(c); }
  };
  // Observatory: the dome slit opens, the telescope swings up and a star flares in the eyepiece.
  const observatory = {
    back(e) { const c = e.ctx, k = e.k, open = sm(k / 0.3); const w = e.W * 0.5 * (1 - open); c.fillStyle = 'rgba(10,14,22,0.92)'; c.fillRect(0, 0, w, e.H); c.fillRect(e.W - w, 0, w, e.H);
      L(c); c.globalAlpha = 0.8 * (1 - open); c.strokeStyle = '#d8b25c'; c.lineWidth = 2; c.beginPath(); c.moveTo(w, 0); c.lineTo(w, e.H); c.moveTo(e.W - w, 0); c.lineTo(e.W - w, e.H); c.stroke(); blob(c, S.gold, e.cx, e.cy, e.W * 0.8, 0.12 * open); N(c); },
    front(e) { const c = e.ctx, k = e.k, px = e.W * 0.2, py = e.gy - 8, a = lerp(-0.2, -1.0, sm((k - 0.25) / 0.35)), len = e.gs * 0.7, tx = px + Math.cos(a) * len, ty = py + Math.sin(a) * len;
      c.globalAlpha = 1 - 0.85 * e.s; c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = '#1b2433'; c.strokeStyle = '#e2be6e'; c.lineWidth = 3; c.fillRect(0, -9, len, 18); c.strokeRect(0, -9, len, 18); c.fillStyle = '#e2be6e'; c.fillRect(len * 0.3, -11, 5, 22); c.fillRect(len * 0.75, -11, 5, 22); c.restore();
      c.globalAlpha = 1 - 0.85 * e.s; c.strokeStyle = '#e2be6e'; c.lineWidth = 3; c.beginPath(); c.moveTo(px - 30, py + 40); c.lineTo(px, py); c.lineTo(px + 30, py + 40); c.stroke(); L(c);
      const q = cl((k - 0.58) / 0.42); if (q > 0) { const sx = e.W * 0.72, sy = e.safeT + 110; c.globalAlpha = 0.55 * (1 - 0.4 * e.s); const g = c.createLinearGradient(tx, ty, sx, sy); g.addColorStop(0, 'rgba(255,226,150,0.8)'); g.addColorStop(1, 'rgba(255,226,150,0)'); c.strokeStyle = g; c.lineWidth = 6 * (1 - q * 0.5); c.beginPath(); c.moveTo(tx, ty); c.lineTo(sx, sy); c.stroke();
        blob(c, S.gold, sx, sy, 20 + 60 * sm(q * 2), 0.9); blob(c, S.white, sx, sy, 8 + 6 * q, 1); glint(c, sx, sy, 30 + 30 * q, 1); ring(c, sx, sy, q * e.W * 0.5, 3 * (1 - q) + 1, '#ffe6b0', 1 - q); burst(e, S.gold, sx, sy, 30, q, e.W * 0.4, 5, 171); }
      for (let j = 0; j < 30; j++) glint(c, rnd(j) * e.W, rnd(j + 40) * e.H * 0.6, 3 + 3 * rnd(j + 7), 0.8 * Math.max(0, Math.sin(e.t * 2 + j * 4)) * sm((k - 0.3) / 0.2)); N(c); }
  };

  const ZOD = { aries, leo, sagittarius, taurus, virgo, capricorn, gemini, libra, aquarius, cancer, scorpio, pisces };
  const E = {}; for (const k in ZOD) E['zodiac_' + k] = ZOD[k];
  Object.assign(E, { abyss, blossom, signal, aurora, nebula, observatory });
  const SPR = { aries: S.orange, leo: S.gold, sagittarius: S.amber, taurus: S.gold, virgo: S.gold, capricorn: S.amber, gemini: S.silver, libra: S.rose, aquarius: S.cyan, cancer: S.teal, scorpio: S.violet, pisces: S.mint };
  const LINE = { aries: '#ffc08a', leo: '#ffe29a', sagittarius: '#ffcf8a', taurus: '#f0d27a', virgo: '#f0e29a', capricorn: '#f2b890', gemini: '#e0eaff', libra: '#ffd6ee', aquarius: '#b0e8ff', cancer: '#b0f8ff', scorpio: '#e2b8ff', pisces: '#c8ffe6' };
  window.Endings = {
    has: id => !!E[id],
    ids: Object.keys(E),
    prep(id, e) { const z = id.replace('zodiac_', ''); e.spA = SPR[z] || S.gold; e.line = LINE[z] || '#fff'; },
    back(id, e) { const en = E[id]; if (en && en.back) { e.ctx.save(); en.back(e); N(e.ctx); e.ctx.restore(); } },
    front(id, e) { const en = E[id]; if (en && en.front) { e.ctx.save(); en.front(e); N(e.ctx); e.ctx.restore(); } }
  };
})();
