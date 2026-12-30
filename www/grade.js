// Sudoku Under the Stars 1.3: honest difficulty grading + free/daily puzzle making.
// The grader solves like a person: it always uses the simplest technique that makes progress, and the puzzle's
// difficulty is the hardest technique it was forced to use.
//   1 Easy    naked + hidden singles
//   2 Medium  pointing / claiming (locked candidates), naked + hidden pairs
//   3 Hard    naked + hidden triples, X-Wing, XY-Wing
//   4 Expert  Swordfish, XYZ-Wing, quads, or anything beyond (still exactly one solution)
// Runs in a Web Worker (gen-worker.js) so making a puzzle never freezes the screen.
(function (global) {
  'use strict';
  const Sx = global.Sudoku;
  const BOX = Sx.BOX;
  const UNITS = [];
  for (let r = 0; r < 9; r++) { const u = []; for (let c = 0; c < 9; c++) u.push(r * 9 + c); UNITS.push(u); }
  for (let c = 0; c < 9; c++) { const u = []; for (let r = 0; r < 9; r++) u.push(r * 9 + c); UNITS.push(u); }
  for (let b = 0; b < 9; b++) { const u = []; for (let i = 0; i < 81; i++) if (BOX[i] === b) u.push(i); UNITS.push(u); }
  const PEERS = [];
  for (let i = 0; i < 81; i++) {
    const s = new Set(); const r = i / 9 | 0, c = i % 9;
    for (let k = 0; k < 81; k++) if (k !== i && ((k / 9 | 0) === r || k % 9 === c || BOX[k] === BOX[i])) s.add(k);
    PEERS.push([...s]);
  }
  const UNITS_OF = []; for (let i = 0; i < 81; i++) UNITS_OF.push([i / 9 | 0, 9 + i % 9, 18 + BOX[i]]);
  const pc = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
  const ALL = 0x3FE;
  const isPeer = (a, b) => a !== b && ((a / 9 | 0) === (b / 9 | 0) || a % 9 === b % 9 || BOX[a] === BOX[b]);

  function grade(puz) {
    const g = Array.from(puz), cand = new Int16Array(81);
    for (let i = 0; i < 81; i++) cand[i] = g[i] ? 0 : ALL;
    for (let i = 0; i < 81; i++) if (g[i]) for (const p of PEERS[i]) cand[p] &= ~(1 << g[i]);
    let level = 0, left = g.filter(v => !v).length;
    const set = (i, v) => { g[i] = v; cand[i] = 0; left--; for (const p of PEERS[i]) cand[p] &= ~(1 << v); };
    const elim = (cells, mask) => { let ch = false; for (const k of cells) if (!g[k] && (cand[k] & mask)) { cand[k] &= ~mask; ch = true; } return ch; };

    function singles() {
      let ch = false;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        if (!cand[i]) return -1;
        if (pc(cand[i]) === 1) { set(i, 31 - Math.clz32(cand[i])); ch = true; }
      }
      for (const u of UNITS) for (let v = 1; v <= 9; v++) {
        const b = 1 << v; let where = -1, n = 0, placed = false;
        for (const k of u) { if (g[k] === v) { placed = true; break; } if (cand[k] & b) { n++; where = k; } }
        if (placed) continue; if (n === 0) return -1;
        if (n === 1) { set(where, v); ch = true; }
      }
      return ch ? 1 : 0;
    }
    function locked() {
      for (let b = 0; b < 9; b++) {
        const u = UNITS[18 + b];
        for (let v = 1; v <= 9; v++) {
          const m = 1 << v, cells = u.filter(k => cand[k] & m); if (cells.length < 2) continue;
          const r = cells[0] / 9 | 0, c = cells[0] % 9;
          if (cells.every(k => (k / 9 | 0) === r) && elim(UNITS[r].filter(k => BOX[k] !== b), m)) return true;
          if (cells.every(k => k % 9 === c) && elim(UNITS[9 + c].filter(k => BOX[k] !== b), m)) return true;
        }
      }
      for (let li = 0; li < 18; li++) {
        const u = UNITS[li];
        for (let v = 1; v <= 9; v++) {
          const m = 1 << v, cells = u.filter(k => cand[k] & m); if (cells.length < 2) continue;
          const bx = BOX[cells[0]];
          if (cells.every(k => BOX[k] === bx) && elim(UNITS[18 + bx].filter(k => !u.includes(k)), m)) return true;
        }
      }
      return false;
    }
    function combos(arr, n, start, cur, out) {
      if (cur.length === n) { out.push(cur.slice()); return; }
      for (let i = start; i < arr.length; i++) { cur.push(arr[i]); combos(arr, n, i + 1, cur, out); cur.pop(); }
    }
    function nakedSet(n) {
      for (const u of UNITS) {
        const open = u.filter(k => !g[k] && pc(cand[k]) <= n && pc(cand[k]) >= 2); if (open.length < n) continue;
        const cs = []; combos(open, n, 0, [], cs);
        for (const set_ of cs) {
          let m = 0; for (const k of set_) m |= cand[k];
          if (pc(m) === n && elim(u.filter(k => !set_.includes(k)), m)) return true;
        }
      }
      return false;
    }
    function hiddenSet(n) {
      for (const u of UNITS) {
        const vals = []; for (let v = 1; v <= 9; v++) { const c = u.filter(k => cand[k] & (1 << v)).length; if (c >= 2 && c <= n) vals.push(v); }
        if (vals.length < n) continue;
        const cs = []; combos(vals, n, 0, [], cs);
        for (const vs of cs) {
          let m = 0; for (const v of vs) m |= 1 << v;
          const cells = u.filter(k => cand[k] & m);
          if (cells.length !== n) continue;
          let ch = false; for (const k of cells) if (cand[k] & ~m) { cand[k] &= m; ch = true; }
          if (ch) return true;
        }
      }
      return false;
    }
    function fish(n) {
      for (let v = 1; v <= 9; v++) {
        const m = 1 << v;
        for (const rowsFirst of [true, false]) {
          const base = [];
          for (let a = 0; a < 9; a++) {
            const pos = []; for (let b = 0; b < 9; b++) { const k = rowsFirst ? a * 9 + b : b * 9 + a; if (cand[k] & m) pos.push(b); }
            if (pos.length >= 2 && pos.length <= n) base.push([a, pos]);
          }
          if (base.length < n) continue;
          const cs = []; combos(base, n, 0, [], cs);
          for (const set_ of cs) {
            const cover = new Set(); for (const [, pos] of set_) for (const b of pos) cover.add(b);
            if (cover.size !== n) continue;
            const lines = set_.map(x => x[0]), cells = [];
            for (const b of cover) for (let a = 0; a < 9; a++) if (!lines.includes(a)) cells.push(rowsFirst ? a * 9 + b : b * 9 + a);
            if (elim(cells, m)) return true;
          }
        }
      }
      return false;
    }
    function xyWing() {
      const bi = []; for (let i = 0; i < 81; i++) if (!g[i] && pc(cand[i]) === 2) bi.push(i);
      for (const p of bi) {
        const wings = bi.filter(k => isPeer(p, k) && pc(cand[k] & cand[p]) === 1);
        for (let a = 0; a < wings.length; a++) for (let b = a + 1; b < wings.length; b++) {
          const x = wings[a], y = wings[b];
          if ((cand[x] & cand[p]) === (cand[y] & cand[p])) continue;
          const z = cand[x] & cand[y] & ~cand[p]; if (pc(z) !== 1) continue;
          if (elim(PEERS[x].filter(k => isPeer(k, y) && k !== p), z)) return true;
        }
      }
      return false;
    }
    function xyzWing() {
      for (let p = 0; p < 81; p++) if (!g[p] && pc(cand[p]) === 3) {
        const wings = []; for (const k of PEERS[p]) if (!g[k] && pc(cand[k]) === 2 && (cand[k] & ~cand[p]) === 0) wings.push(k);
        for (let a = 0; a < wings.length; a++) for (let b = a + 1; b < wings.length; b++) {
          const x = wings[a], y = wings[b]; if ((cand[x] | cand[y]) !== cand[p] || cand[x] === cand[y]) continue;
          const z = cand[x] & cand[y]; if (pc(z) !== 1) continue;
          if (elim(PEERS[p].filter(k => isPeer(k, x) && isPeer(k, y)), z)) return true;
        }
      }
      return false;
    }
    const STEPS = [
      [2, locked], [2, () => nakedSet(2)], [2, () => hiddenSet(2)],
      [3, () => nakedSet(3)], [3, () => hiddenSet(3)], [3, () => fish(2)], [3, xyWing],
      [4, () => fish(3)], [4, xyzWing], [4, () => nakedSet(4)], [4, () => hiddenSet(4)]
    ];
    for (;;) {
      const s = singles();
      if (s < 0) return { level: 9, solved: false };
      if (left === 0) return { level: Math.max(1, level), solved: true };
      if (s > 0) { level = Math.max(level, 1); continue; }
      let moved = false;
      for (const [lv, fn] of STEPS) if (fn()) { level = Math.max(level, lv); moved = true; break; }
      if (!moved) return { level: 5, solved: false }; // needs more than our toolbox: Expert (the puzzle still has exactly one solution)
    }
  }

  const NAMES = ['Easy', 'Medium', 'Hard', 'Expert'];
  // clue floors keep Easy/Medium feeling roomy, not just "technically singles"
  const SPEC = { Easy: { lo: 1, hi: 1, minClues: 36 }, Medium: { lo: 2, hi: 2, minClues: 30 }, Hard: { lo: 3, hi: 3, minClues: 0 }, Expert: { lo: 4, hi: 5, minClues: 0 } };

  // One attempt: random full grid, remove clues (symmetric pairs first) while the answer stays unique and the grade stays
  // within the wanted band. Returns a puzzle of exactly that difficulty, or null (caller tries the next seed).
  function attempt(seed, diff) {
    const sp = SPEC[diff], r = Sx.rng(seed);
    const sol = fullGrid(r), puz = Array.from(sol);
    let clues = 81;
    const cells = []; for (let i = 0; i < 41; i++) cells.push(i);
    shuffle(cells, r);
    const tryRemove = (list) => {
      const old = list.map(k => puz[k]); for (const k of list) puz[k] = 0;
      const n = clues - new Set(list).size;
      if (n >= sp.minClues && Sx.countSolutions(Int8Array.from(puz), 2) === 1 && grade(puz).level <= sp.hi) { clues = n; return true; }
      list.forEach((k, j) => { puz[k] = old[j]; }); return false;
    };
    for (const i of cells) { if (clues <= sp.minClues) break; tryRemove(i === 40 ? [40] : [i, 80 - i]); }
    if (diff === 'Hard' || diff === 'Expert') {
      const rest = []; for (let i = 0; i < 81; i++) if (puz[i]) rest.push(i);
      shuffle(rest, r); for (const i of rest) tryRemove([i]);
    }
    const gr = grade(puz);
    if (gr.level < sp.lo || gr.level > sp.hi) return null;
    return { puzzle: puz, solution: Array.from(sol), clues, level: gr.level, diff };
  }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fullGrid(r) {
    const g = new Int8Array(81), rows = new Int16Array(9), cols = new Int16Array(9), boxes = new Int16Array(9);
    (function rec(i) {
      if (i === 81) return true;
      const rr = i / 9 | 0, c = i % 9, bi = BOX[i];
      for (const v of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r)) {
        const b = 1 << v; if ((rows[rr] | cols[c] | boxes[bi]) & b) continue;
        g[i] = v; rows[rr] |= b; cols[c] |= b; boxes[bi] |= b;
        if (rec(i + 1)) return true;
        g[i] = 0; rows[rr] ^= b; cols[c] ^= b; boxes[bi] ^= b;
      }
      return false;
    })(0);
    return Array.from(g);
  }
  // Same seed + same difficulty = same puzzle on every phone (the daily puzzle depends on this).
  function make(seed, diff, maxTries) {
    for (let k = 0; k < (maxTries || 400); k++) { const p = attempt((seed + k * 104729) >>> 0, diff); if (p) { p.tries = k + 1; p.seed = seed; return p; } }
    return null;
  }
  global.Grade = { grade, make, attempt, NAMES };
})(typeof self !== 'undefined' ? self : globalThis);
