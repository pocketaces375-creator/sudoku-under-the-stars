function nativePlugin(n) { const C = window.Capacitor; if (!C) return null; return (C.Plugins && C.Plugins[n]) || (C.registerPlugin ? C.registerPlugin(n) : null); } // the bare native bridge has no registerPlugin
(function () {
'use strict';
const S = window.Sudoku, SKY = window.SKY;
const DIFFS = ['Easy', 'Medium', 'Hard', 'Expert'];
const $ = (s) => document.querySelector(s);
const canvas = $('#c'), ctx = canvas.getContext('2d');
const mono = () => performance.now(); // v1.3: puzzle clocks use a steady clock, so changing the phone's clock can never give a negative or huge time
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- palette ----------------
const P = {
  bg: '#070d19', ink: '#eef2ff', gold: '#d8b25c', cyan: '#5fe3ff', plasma: '#9ff1ff',
  tilt: '#ff4f8b', dim: 'rgba(238,242,255,0.28)', grid: 'rgba(238,242,255,0.16)', gridBold: 'rgba(238,242,255,0.55)',
  given: '#f6f0dc', entered: '#8fe8ff', note: 'rgba(238,242,255,0.55)', sel: 'rgba(95,227,255,0.16)', peer: 'rgba(95,227,255,0.06)',
  glow: 'rgba(46,88,130,0.35)', glow2: null, gridFill: null, font: null, acc: null, accRGB: null
};
// ---------------- boards (themes) ----------------
// 'classic' is free. The other three are one-time purchases (see SHOP below).
const BASE_P = Object.assign({}, P);
const BOARDS = [
  { id: 'classic', product: null, name: 'Classic Night', blurb: 'The original deep-blue sky.', t: {} },
  { id: 'aurora', product: 'board_aurora', name: 'Aurora', blurb: 'Green and violet northern lights.',
    t: { bg: '#04131a', glow: 'rgba(40,200,150,0.30)', glow2: 'rgba(150,90,255,0.20)', grid: 'rgba(150,255,210,0.16)', gridBold: 'rgba(110,255,190,0.62)',
         given: '#eafff5', entered: '#7dffc6', sel: 'rgba(90,255,180,0.18)', peer: 'rgba(90,255,180,0.06)', gridFill: 'rgba(40,200,150,0.04)' } },
  { id: 'nebula', product: 'board_nebula', name: 'Nebula', blurb: 'Rose and indigo star clouds.',
    t: { bg: '#120a1f', glow: 'rgba(190,70,190,0.32)', glow2: 'rgba(60,90,230,0.22)', grid: 'rgba(255,200,250,0.15)', gridBold: 'rgba(255,150,220,0.58)',
         given: '#fdeeff', entered: '#ffa3e2', sel: 'rgba(255,120,210,0.18)', peer: 'rgba(255,120,210,0.06)', gridFill: 'rgba(190,70,190,0.05)' } },
  { id: 'observatory', product: 'board_observatory', name: 'Observatory', blurb: 'Brass instruments on midnight blue.',
    t: { bg: '#0a0e16', glow: 'rgba(216,178,92,0.16)', glow2: 'rgba(40,70,120,0.25)', grid: 'rgba(216,178,92,0.20)', gridBold: 'rgba(226,190,110,0.80)',
         given: '#f7ecd2', entered: '#ffd27a', sel: 'rgba(216,178,92,0.20)', peer: 'rgba(216,178,92,0.07)', gridFill: 'rgba(216,178,92,0.05)' } }
];
// Group, effect and backdrop flags for the 3 original boards and the new ones.
BOARDS[0].group = 'free'; BOARDS[1].group = BOARDS[2].group = BOARDS[3].group = 'original';
function rgba(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
// Palette helper for the new boards: bg colour, accent rgb (lines, numbers), glow rgb, second glow rgb.
function mkPal(bg, acc, g1, g2, given, entered, extra) {
  return Object.assign({ bg, glow: rgba(g1, 0.30), glow2: rgba(g2, 0.22), grid: rgba(acc, 0.17), gridBold: rgba(acc, 0.66), given, entered,
    sel: rgba(acc, 0.20), peer: rgba(acc, 0.07), gridFill: rgba(acc, 0.04), acc: rgba(acc, 1), accRGB: acc }, extra || {});
}
// [id, name, abbr in SKY.C, glyph, element, nickname, bg, accent, glow, glow2, given, entered]
const ZODIAC = [
  ['aries', 'Aries', 'Ari', '♈', 'fire', 'The Ram. Ember and flame.', '#1a0804', [255, 118, 58], [220, 70, 30], [150, 20, 20], '#fff0e6', '#ff9a68'],
  ['taurus', 'Taurus', 'Tau', '♉', 'earth', 'The Bull. Deep moss and bronze.', '#08130a', [136, 204, 104], [70, 130, 60], [120, 90, 40], '#f0ffe6', '#a8e68a'],
  ['gemini', 'Gemini', 'Gem', '♊', 'air', 'The Twins. Quicksilver.', '#0b0e18', [205, 215, 235], [110, 130, 190], [80, 100, 150], '#f6f8ff', '#c4d2ff'],
  ['cancer', 'Cancer', 'Cnc', '♋', 'water', 'The Crab. Tidal teal.', '#05151a', [76, 206, 222], [30, 130, 140], [40, 90, 150], '#e9fdff', '#6fe6ee'],
  ['leo', 'Leo', 'Leo', '♌', 'fire', 'The Lion. Royal gold.', '#150f05', [244, 192, 72], [210, 140, 30], [160, 90, 10], '#fff7dc', '#ffd568'],
  ['virgo', 'Virgo', 'Vir', '♍', 'earth', 'The Maiden. Wheat and bronze.', '#12130a', [206, 190, 104], [130, 140, 56], [110, 80, 40], '#fff8e0', '#e2d478'],
  ['libra', 'Libra', 'Lib', '♎', 'air', 'The Scales. Rose silver.', '#140e19', [232, 192, 218], [150, 110, 190], [200, 120, 170], '#fff0fa', '#f4b8e0'],
  ['scorpio', 'Scorpio', 'Sco', '♏', 'water', 'The Scorpion. Violet and crimson.', '#12061b', [194, 104, 255], [120, 40, 190], [170, 20, 70], '#f8ecff', '#cf93ff'],
  ['sagittarius', 'Sagittarius', 'Sgr', '♐', 'fire', 'The Archer. Amber dusk.', '#150a14', [255, 168, 64], [200, 110, 40], [140, 50, 140], '#fff1e0', '#ffb860'],
  ['capricorn', 'Capricorn', 'Cap', '♑', 'earth', 'The Sea-Goat. Slate and copper.', '#0b1211', [204, 128, 86], [50, 110, 100], [120, 60, 40], '#f8ece4', '#e8a074'],
  ['aquarius', 'Aquarius', 'Aqr', '♒', 'air', 'The Water Bearer. Electric sky.', '#050f1e', [92, 204, 255], [40, 120, 230], [30, 80, 170], '#ebf8ff', '#84d9ff'],
  ['pisces', 'Pisces', 'Psc', '♓', 'water', 'The Fishes. Sea-glass and lilac.', '#07131d', [156, 236, 196], [60, 170, 150], [140, 110, 230], '#effff8', '#a6f2d2']
];
const VS = '︎'; // text variation selector: draw the sign as a symbol, never as an emoji
ZODIAC.forEach(z => BOARDS.push({ id: 'zodiac_' + z[0], product: 'board_zodiac_' + z[0], group: 'zodiac', name: z[1], blurb: z[5], glyph: z[3] + VS, abbr: z[2], fx: z[4], zodiac: true, img: true,
  t: mkPal(z[6], z[7], z[8], z[9], z[10], z[11]) }));
BOARDS.push(
  { id: 'abyss', product: 'board_abyss', group: 'special', name: 'Abyss', blurb: 'Something old is watching the dark.', fx: 'abyss', img: true,
    t: mkPal('#07040a', [150, 214, 92], [150, 20, 40], [40, 120, 50], '#f3f6e6', '#a6e46a', { note: 'rgba(200,235,170,0.6)', tilt: '#ff3d52' }) },
  { id: 'blossom', product: 'board_blossom', group: 'special', name: 'Blossom', blurb: 'Petals, pearl and gold sparkle.', fx: 'blossom', img: true,
    t: mkPal('#1c0b18', [246, 214, 226], [255, 130, 180], [255, 200, 140], '#ffeee6', '#f4a99a', { grid: 'rgba(250,236,242,0.20)', gridBold: 'rgba(255,244,248,0.72)', note: 'rgba(255,225,215,0.62)', gridFill: 'rgba(255,170,205,0.05)', sel: 'rgba(255,170,205,0.22)', peer: 'rgba(255,170,205,0.08)' }) },
  { id: 'signal', product: 'board_signal', group: 'special', name: 'Lost Signal', blurb: 'A broken signal from deep space.', fx: 'signal', img: true,
    t: mkPal('#020a0c', [70, 255, 190], [20, 150, 130], [30, 90, 160], '#d8fff0', '#5cf2ff', { font: '"SF Mono", "Roboto Mono", "DejaVu Sans Mono", "Courier New", monospace', note: 'rgba(120,255,210,0.6)', cyan: '#4ff0ff' }) }
);
function themeOf(id) { return BOARDS.find(b => b.id === id) || BOARDS[0]; }
let curBoard = BOARDS[0];
// Nov 30 BOARDSKY (Adam, corrected spec): a paid board is a SKIN over the whole game.
// SKINS = the BOARDS table above (art: img + boards/<id>.webp, colours: t, ending: endings.js + boards/end_<id>.webp).
// The level data (ORDER/SKY: constellation, name, facts) stays separate and always follows the LEVEL, never the skin.
const SKINS = BOARDS;
function applyTheme(id) { curBoard = themeOf(id); Object.assign(P, BASE_P, curBoard.t); ensureBackdrop(curBoard.id, true); ensureEnding(curBoard.id); if (layout.W) fxInit(); }
const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const SANS = '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// ---------------- levels ----------------
const FIRST = ['Ori','UMa','Cas','Cyg','Sco','Leo','Tau','Gem','Lyr','CMa','Peg','And'];
const ORDER = FIRST.concat(Object.keys(SKY.C).filter(k => !FIRST.includes(k)).sort((a, b) => SKY.C[a].name.localeCompare(SKY.C[b].name)));
const NLEVELS = ORDER.length; // 88

// ================= EASTER EGGS =================
// Real black holes that actually live in these constellations.
const HOLES = {
  Cyg: ['Cygnus X-1', 'the first object astronomers widely accepted as a black hole'],
  Vir: ['M87*', 'the first black hole ever photographed, in 2019'],
  Sgr: ['Sagittarius A*', 'the supermassive black hole at the centre of our own galaxy']
};
// Tappable stars hiding in the constellation strip. [segment, point] into the line data.
const SECRETS = {
  Ori: { seg: 0, pt: 5, id: 'betelgeuse', taps: 3, label: 'Betelgeuse' },
  UMa: { seg: 0, pt: 6, id: 'mizar', taps: 1, label: 'Mizar' },
  Per: { seg: 0, pt: 13, id: 'algol', taps: 1, label: 'Algol' },
  Tau: { seg: 0, pt: 1, id: 'aldebaran', taps: 1, label: 'Aldebaran' }
};
// Annual meteor showers, [month, day, name, radiant constellation]
const SHOWERS = [[1,3,'Quadrantids','Boo'],[4,22,'Lyrids','Lyr'],[8,12,'Perseids','Per'],[10,21,'Orionids','Ori'],[11,17,'Leonids','Leo'],[12,14,'Geminids','Gem']];
function showerToday() {
  const d = new Date();
  for (const [m, dd, name, ab] of SHOWERS) if (d.getMonth() + 1 === m && Math.abs(d.getDate() - dd) <= 1) return { name, ab };
  return null;
}
// Argo Navis: the ancient ship, broken up by Lacaille into Carina, Puppis and Vela.
// Solve all three and the ship sails again as a secret 89th level.
const ARGO = { name: 'Argo Navis', meaning: 'the Ship of the Argonauts',
  facts: ['Argo Navis was the largest constellation ever recorded, the ship that carried Jason and the Argonauts. In the 1750s Nicolas-Louis de Lacaille broke it into three: Carina the keel, Puppis the stern, and Vela the sails. It is the only classical constellation the astronomers retired.'] };
function levelName(l) { return l === 89 ? ARGO.name : (SKY.C[ORDER[l - 1]] ? SKY.C[ORDER[l - 1]].name : 'Unknown'); }
function argoUnlocked() { return ['Car','Pup','Vel'].every(ab => progress.done[ORDER.indexOf(ab) + 1]); }
// build combined line data once
let ARGO_LINES = null;
function argoLines() { if (!ARGO_LINES) ARGO_LINES = [].concat(SKY.C.Car.lines, SKY.C.Pup.lines, SKY.C.Vel.lines); return ARGO_LINES; }
function tierOf(l) { return l <= 30 ? 'Easy' : l <= 60 ? 'Medium' : 'Hard'; }
function cluesOf(l) { return l <= 30 ? 38 - Math.floor((l - 1) / 10) : l <= 60 ? 33 - Math.floor((l - 31) / 10) : 28 - Math.floor((l - 61) / 10); }
function seedOf(l) { return 20260915 + l * 7919; }

// ---------------- persistence ----------------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let progress = store.get('sus.progress', { unlocked: 1, best: {}, done: {}, sound: true });
// A damaged or half-written save must never stop the app from opening: repair anything that is not the right shape.
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
if (!isObj(progress)) progress = {};
if (!(progress.unlocked >= 1)) progress.unlocked = 1;
if (!isObj(progress.best)) progress.best = {};
if (!isObj(progress.done)) progress.done = {};
if (progress.bestTime !== undefined && !isObj(progress.bestTime)) delete progress.bestTime;
if (typeof progress.sound !== 'boolean') progress.sound = true;
if (progress.board !== undefined && typeof progress.board !== 'string') delete progress.board;

// ---------------- shop: one-time purchases through Google Play (Android) or the App Store (iPhone/iPad) ----------------
const IOS = (() => { try { const C = window.Capacitor; return !!(C && C.getPlatform && C.getPlatform() === 'ios'); } catch (e) { return false; } })();
const STORE_NAME = IOS ? 'the App Store' : 'Google Play', STORE_CAP = IOS ? 'The App Store' : 'Google Play';
// Easy (1-30) is free forever. Medium and Hard are one-time unlocks; Everything unlocks all.
// Purchases are remembered on the device (works offline) and re-checked with Google Play when it is reachable.
// If billing is unavailable nothing crashes: Easy stays playable and locked items say the store is unavailable.
const PRODUCTS = {
  unlock_medium: { name: 'Medium constellations', short: 'Medium', price: '$0.99', what: 'Levels 31–60, fewer clues.' },
  unlock_hard: { name: 'Hard constellations', short: 'Hard', price: '$0.99', what: 'Levels 61–88, the fewest clues.' },
  board_aurora: { name: 'Aurora board', short: 'Aurora', price: '$0.99', what: 'A board style.' },
  board_nebula: { name: 'Nebula board', short: 'Nebula', price: '$0.99', what: 'A board style.' },
  board_observatory: { name: 'Observatory board', short: 'Observatory', price: '$0.99', what: 'A board style.' },
  bundle_everything: { name: 'Everything', short: 'Everything', price: '$2.99', what: 'Medium + Hard + the 3 original boards.' },
  bundle_zodiac: { name: 'Zodiac pack', short: 'Zodiac pack', price: '$4.99', what: 'All 12 zodiac boards.' },
  board_abyss: { name: 'Abyss board', short: 'Abyss', price: '$0.99', what: 'A board style.' },
  board_blossom: { name: 'Blossom board', short: 'Blossom', price: '$0.99', what: 'A board style.' },
  board_signal: { name: 'Lost Signal board', short: 'Lost Signal', price: '$0.99', what: 'A board style.' }
};
ZODIAC.forEach(z => { PRODUCTS['board_zodiac_' + z[0]] = { name: z[1] + ' board', short: z[1], price: '$0.99', what: 'A zodiac board.' }; });
const PRODUCT_IDS = Object.keys(PRODUCTS);
let owned = store.get('sus.owned', {});
if (!isObj(owned)) owned = {};
// bundle_everything = Medium + Hard + the 3 original boards. bundle_zodiac = all 12 zodiac boards.
const EVERYTHING = ['unlock_medium', 'unlock_hard', 'board_aurora', 'board_nebula', 'board_observatory'];
function has(id) {
  if (owned[id]) return true;
  if (owned.bundle_everything && EVERYTHING.includes(id)) return true;
  if (owned.bundle_zodiac && id.indexOf('board_zodiac_') === 0) return true;
  if (id === 'bundle_zodiac') return ZODIAC.every(z => owned['board_zodiac_' + z[0]]);
  if (id === 'bundle_everything') return EVERYTHING.every(e => owned[e]); // nothing left in the pack to buy
  return false;
}
function tierProduct(l) { return l <= 30 ? null : l <= 60 ? 'unlock_medium' : 'unlock_hard'; }
function tierStart(l) { return l <= 30 ? 1 : l <= 60 ? 31 : 61; }
function tierOpen(l) { const p = l > NLEVELS ? null : tierProduct(l); return !p || has(p); }
// Level-by-level progress is kept inside each tier; buying a tier opens its first level.
function levelOpen(l) {
  if (l === 89) return argoUnlocked();
  if (progress.done[l]) return true; // anything already solved stays playable
  if (!tierOpen(l)) return false;
  return l <= progress.unlocked || l === tierStart(l) || !!progress.done[l - 1];
}
function grant(id) {
  if (!PRODUCTS[id] || owned[id]) return false;
  owned[id] = true; store.set('sus.owned', owned); return true;
}
// ---------------- one-time Google Play in-app review ----------------
// Asked once, right after the player's 3rd solved board, only while the win screen is showing (never during play or in a shop screen).
// Debug: set localStorage "sus.debugReview" to "1" (chrome://inspect on the debug APK) -> asks after the 1st solve, every time, and shows a small line on screen.
const REVIEW = {
  AFTER: 3, pending: false, note: '', noteT: 0,
  debug() { try { return localStorage.getItem('sus.debugReview') === '1'; } catch (e) { return false; } },
  due() { return this.debug() ? (progress.solves || 0) >= 1 : !progress.reviewAsked && (progress.solves || 0) >= this.AFTER; },
  // called while the win screen buttons are showing; the delay lets the ending settle
  maybe() {
    if (this.pending || !this.due()) return;
    this.pending = true;
    setTimeout(async () => {
      try {
        if (view !== 'win') return; // player already moved on (shop, map, new board): do not interrupt
        const C = window.Capacitor;
        if (!C || !C.isNativePlatform || !C.isNativePlatform() || !nativePlugin('InAppReview')) { if (this.debug()) { this.note = 'review: skipped (not the Android app)'; this.noteT = 0; } return; }
        if (!this.debug()) { progress.reviewAsked = true; store.set('sus.progress', progress); }
        await nativePlugin('InAppReview').requestReview();
        if (this.debug()) { this.note = 'review: requested (the store decides if it shows)'; this.noteT = 0; }
      } catch (e) { if (this.debug()) { this.note = 'review: error ' + (e && e.message || e); this.noteT = 0; } }
      finally { this.pending = false; }
    }, 1500);
  }
};
// ---------------- Share the solved constellation as a PNG (Android share sheet) ----------------
const SHARE = {
  URL: IOS ? 'https://apps.apple.com/app/id6849747543' : 'https://play.google.com/store/apps/details?id=com.lucidmind.sudokustars', busy: false, note: '', noteT: 0,
  say(m) { this.note = m; this.noteT = 0; },
  // draws the card on its own canvas (1080x1350), never on the game canvas
  render(abbr, name, meaning, tier, ms) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const bg = g.createRadialGradient(W / 2, H * 0.38, 40, W / 2, H * 0.38, H * 0.8); bg.addColorStop(0, '#13264a'); bg.addColorStop(1, P.bg || '#070d19');
    g.fillStyle = P.bg || '#070d19'; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(238,242,255,${0.15 + rnd() * 0.6})`; g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.6 + rnd() * 1.8, 0, 6.28); g.fill(); }
    const sky = projectConst(abbr, 720, 0.08), ox = (W - sky.size) / 2, oy = 190;
    g.save(); g.translate(ox, oy);
    for (const b of sky.bg || []) { const r = Math.max(0.6, (6.2 - b[2]) * 0.8); g.fillStyle = `rgba(238,242,255,${0.25 + (6.2 - b[2]) * 0.1})`; g.beginPath(); g.arc(b[0], b[1], r, 0, 6.28); g.fill(); }
    g.lineCap = 'round'; g.strokeStyle = P.cyan; g.lineWidth = 4; g.shadowColor = P.cyan; g.shadowBlur = 24;
    for (const e of sky.edges) { g.beginPath(); g.moveTo(e[0][0], e[0][1]); g.lineTo(e[1][0], e[1][1]); g.stroke(); }
    g.shadowBlur = 0; g.fillStyle = P.ink;
    for (const v of sky.verts) { g.beginPath(); g.arc(v[0], v[1], 7, 0, 6.28); g.fill(); }
    g.restore();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = P.gold; g.font = '600 34px Georgia, serif'; g.fillText('SUDOKU UNDER THE STARS', W / 2, 96);
    g.fillStyle = P.ink; g.font = '600 84px Georgia, serif'; g.fillText(name, W / 2, oy + sky.size + 90);
    g.fillStyle = P.gold; g.font = 'italic 40px Georgia, serif'; g.fillText(meaning || '', W / 2, oy + sky.size + 148);
    const m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60;
    g.fillStyle = P.cyan; g.font = '700 64px sans-serif'; g.fillText(`Solved in ${m}m ${String(sec).padStart(2, '0')}s`, W / 2, oy + sky.size + 240);
    g.fillStyle = 'rgba(238,242,255,0.7)'; g.font = '32px sans-serif'; g.fillText(`${tier} board`, W / 2, oy + sky.size + 286);
    g.fillStyle = 'rgba(238,242,255,0.85)'; g.font = '30px sans-serif'; g.fillText(IOS ? 'Play free on the App Store' : 'Play free on Google Play', W / 2, H - 78);
    g.fillStyle = P.gold; g.font = '26px sans-serif'; g.fillText(this.URL.replace('https://', ''), W / 2, H - 36);
    return c;
  },
  async go() {
    if (this.busy || !winState) return; this.busy = true;
    try {
      const w = winState, text = `I solved ${G.name} in ${Math.floor(G.elapsed / 60000)}m ${Math.floor(G.elapsed / 1000) % 60}s on Sudoku Under the Stars. Play free: ${this.URL}`;
      const c = this.render(G.abbr, G.name, G.meaning, w.tier || G.tier, G.elapsed);
      const C = window.Capacitor, P_ = C && C.Plugins || {};
      const plug = (n) => C.registerPlugin ? C.registerPlugin(n) : (C.Plugins && C.Plugins[n]); // the bare Android bridge has no registerPlugin
      if (C && C.isNativePlatform && C.isNativePlatform() && plug('Share') && plug('Filesystem')) {
        const FS = plug('Filesystem'), SH = plug('Share');
        const data = c.toDataURL('image/png').split(',')[1];
        const r = await FS.writeFile({ path: `share/constellation-${Date.now()}.png`, data, directory: 'CACHE', recursive: true });
        await SH.share({ title: 'Sudoku Under the Stars', text, files: [r.uri], dialogTitle: 'Share your constellation' });
      } else {
        // browser fallback (testing / PWA): Web Share with a file, else download the PNG
        const blob = await new Promise(res => c.toBlob(res, 'image/png')), f = new File([blob], 'constellation.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text });
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'constellation.png'; a.click(); this.say('Image saved'); }
      }
    } catch (e) { if (!(e && /cancel|abort/i.test(String(e.message || e)))) this.say('Could not share'); }
    finally { this.busy = false; }
  }
};
const SHOP = {
  plugin: null, available: false, checked: false, busy: false, msg: '', msgT: 0,
  priceOf(id) { return (this.prices && this.prices[id]) || PRODUCTS[id].price; },
  say(m) { this.msg = m; this.msgT = 0; },
  async init() {
    this.checked = false;
    try {
      const C = window.Capacitor;
      if (!C || !C.isNativePlatform || !C.isNativePlatform() ) { this.checked = true; return; }
      this.plugin = nativePlugin('NativePurchases');
      if (!this.plugin) { this.checked = true; return; }
      const r = await this.plugin.isBillingSupported();
      this.available = !!(r && r.isBillingSupported);
      if (this.available) {
        try {
          const res = await this.plugin.getProducts({ productIdentifiers: PRODUCT_IDS, productType: 'inapp' });
          this.prices = {};
          for (const p of (res && res.products) || []) if (p && p.identifier && p.priceString) this.prices[p.identifier] = p.priceString;
        } catch (e) {}
        await this.sync(false);
      }
    } catch (e) { this.available = false; }
    this.checked = true;
  },
  // Ask Google Play which items this account owns and remember them.
  async sync(loud) {
    if (this.plugin && !this.available) { try { const r = await this.plugin.isBillingSupported(); this.available = !!(r && r.isBillingSupported); } catch (e) {} }
    if (!this.plugin || !this.available) { if (loud) this.say((IOS ? 'The App Store' : 'The Play Store') + ' is not available right now. Try again later.'); return; }
    let found = [];
    try {
      const res = await this.plugin.getPurchases({ productType: 'inapp' });
      for (const tx of (res && res.purchases) || []) {
        const id = tx && tx.productIdentifier;
        if (!PRODUCTS[id]) continue;
        if (tx.purchaseState !== undefined && String(tx.purchaseState) !== '1') continue; // Android: pending or not paid (iOS sends no purchaseState: a returned transaction = paid)
        if (tx.revocationDate) continue; // iOS: refunded
        if (grant(id) || loud) found.push(PRODUCTS[id].short);
        if (!IOS && tx.isAcknowledged === false && tx.purchaseToken) { try { await this.plugin.acknowledgePurchase({ purchaseToken: tx.purchaseToken }); } catch (e) {} }
      }
      if (loud) this.say(found.length ? 'Restored: ' + found.join(', ') + '.' : (IOS ? 'No purchases found for this Apple ID.' : 'No purchases found for this Google account.'));
    } catch (e) { if (loud) this.say('Could not reach ' + STORE_NAME + '. Your saved purchases still work.'); }
  },
  // Back in the foreground: quietly re-check Google Play (a pending purchase may have completed meanwhile).
  lastSync: 0,
  resync() { if (this.plugin && !this.available && !this.busy && Date.now() - this.lastSync > 30000) { this.lastSync = Date.now(); this.init().catch(() => {}); return; } if (this.busy || !this.plugin || !this.available || Date.now() - this.lastSync < 30000) return; this.lastSync = Date.now(); this.sync(false).catch(() => {}); },
  async restore() {
    if (this.busy) return; this.busy = true;
    try { if (this.plugin && this.available) { try { await this.plugin.restorePurchases(); } catch (e) {} } await this.sync(true); }
    finally { this.busy = false; }
  },
  async buy(id) {
    if (this.busy || has(id)) return;
    if (!this.plugin) { this.say('Purchases only work in the app from Google Play or the App Store.'); return; }
    this.busy = true;
    try {
      // the first check at launch can fail on some phones (Play Store still waking up): look again, then try the purchase anyway
      if (!this.available) { try { const r = await this.plugin.isBillingSupported(); this.available = !!(r && r.isBillingSupported); } catch (e) {} }
      const tx = await this.plugin.purchaseProduct({ productIdentifier: id, productType: 'inapp', quantity: 1 });
      if (!tx || tx.purchaseState === undefined || String(tx.purchaseState) === '1') { grant(id); this.say('Thank you! ' + PRODUCTS[id].short + ' is unlocked.'); SFX.unit(); }
      else this.say('Purchase is pending. It unlocks as soon as ' + STORE_NAME + ' confirms it.');
    } catch (e) {
      const m = String((e && (e.code || e.message)) || e);
      if (/ALREADY_OWNED/i.test(m)) { await this.sync(false); this.say(PRODUCTS[id].short + ' was already yours. Restored.'); }
      else if (/CANCEL/i.test(m)) this.say('');
      else if (/pending/i.test(m)) this.say('Purchase is pending. It unlocks as soon as ' + STORE_NAME + ' confirms it.');
      else if (!this.available) this.say(IOS ? 'The App Store could not be reached. Check that you are signed in with your Apple ID, then try again.' : 'Google Play could not be reached. Check that the Play Store is signed in, then try again.');
      else this.say('The purchase did not go through. If you were charged, tap Restore purchases.');
    } finally { this.busy = false; }
  }
};

// ---------------- audio (synthesized) ----------------
let AC = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f0, f1, dur, type, gain, when) {
  const ac = audio(); if (!ac || !progress.sound) return;
  const t = ac.currentTime + (when || 0);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.15, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  launch: () => tone(320, 880, 0.18, 'triangle', 0.12),
  land: () => { tone(880, 440, 0.09, 'sine', 0.14); tone(1760, 1200, 0.05, 'sine', 0.05); },
  tilt: () => { tone(160, 60, 0.35, 'sawtooth', 0.12); tone(120, 50, 0.4, 'square', 0.05, 0.05); },
  unit: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.01, 0.22, 'triangle', 0.1, i * 0.06)),
  note: () => tone(600, 700, 0.05, 'sine', 0.06),
  erase: () => tone(400, 200, 0.08, 'sine', 0.06),
  hint: () => [660, 990].forEach((f, i) => tone(f, f, 0.15, 'sine', 0.08, i * 0.08)),
  hole: () => { const ac = audio(); if (!ac || !progress.sound) return; tone(60, 30, 4.5, 'sawtooth', 0.18); tone(200, 2400, 3.5, 'sine', 0.06, 0.6); tone(45, 25, 5, 'sine', 0.2); },
  ending: (id) => {
    const z = (id || '').replace('zodiac_', ''), fire = ['aries', 'leo', 'sagittarius'], earth = ['taurus', 'virgo', 'capricorn'], air = ['gemini', 'libra', 'aquarius'], water = ['cancer', 'scorpio', 'pisces'];
    if (id === 'abyss') { tone(55, 28, 4.2, 'sawtooth', 0.15); tone(90, 40, 2.4, 'sine', 0.16, 1.2); tone(300, 80, 0.6, 'square', 0.05, 2.7); tone(70, 140, 1.2, 'triangle', 0.1, 3.2); return; }
    if (id === 'blossom') { [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => tone(f, f * 1.003, 0.7, 'sine', 0.07, 0.5 + i * 0.28)); tone(392, 392, 3, 'triangle', 0.05, 0.4); return; }
    if (id === 'signal') { tone(2400, 300, 1.4, 'sawtooth', 0.04); tone(1200, 1200, 0.08, 'square', 0.05, 2.4); tone(1600, 1600, 0.08, 'square', 0.05, 2.6); tone(880, 880, 0.5, 'square', 0.06, 3); tone(1320, 1320, 0.8, 'sine', 0.07, 3.3); return; }
    if (fire.includes(z)) { tone(90, 40, 1.8, 'sawtooth', 0.16); tone(700, 1800, 0.5, 'triangle', 0.08, 1.9); [523, 784, 1047, 1568].forEach((f, i) => tone(f, f, 0.6, 'triangle', 0.08, 2.1 + i * 0.1)); }
    else if (earth.includes(z)) { tone(70, 50, 2.4, 'sine', 0.2); tone(110, 110, 1.2, 'triangle', 0.1, 1.4); [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.9, 'sine', 0.08, 2 + i * 0.18)); }
    else if (air.includes(z)) { [659, 880, 1047, 1319, 1760].forEach((f, i) => tone(f, f * 1.01, 0.7, 'sine', 0.07, 0.4 + i * 0.35)); tone(262, 262, 3.5, 'triangle', 0.05); }
    else { tone(200, 520, 2.5, 'sine', 0.1); [440, 554, 659, 880].forEach((f, i) => tone(f, f, 1, 'sine', 0.07, 1.6 + i * 0.25)); tone(80, 80, 3, 'triangle', 0.08, 0.3); }
    if (id === 'aurora' || id === 'nebula' || id === 'observatory') { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.8, 'sine', 0.06, 1 + i * 0.3)); }
    tone(1047, 1047, 1.4, 'triangle', 0.06, 3.4);
  },
  win: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, f, 0.5, 'triangle', 0.09, i * 0.09)),
  tap: () => tone(1200, 900, 0.03, 'sine', 0.04)
};

// ---------------- sky geometry ----------------
function projectConst(abbr, size, pad) {
  const RAW = abbr === 'ARGO' ? argoLines() : SKY.C[abbr].lines;
  const segs = RAW.map(seg => {
    const lons = seg.map(p => p[0]);
    const wrap = Math.max(...lons) - Math.min(...lons) > 180;
    return seg.map(p => [wrap && p[0] < 0 ? p[0] + 360 : p[0], p[1]]);
  });
  const all = segs.flat();
  let lon0 = all.reduce((a, p) => a + p[0], 0) / all.length; const lat0 = all.reduce((a, p) => a + p[1], 0) / all.length;
  if (lon0 > 180) lon0 -= 360;
  const la0 = lat0 * Math.PI / 180;
  const proj = (lon, lat) => { const lo = (lon - lon0) * Math.PI / 180, la = lat * Math.PI / 180; return [-(Math.cos(la) * Math.sin(lo)), Math.cos(la0) * Math.sin(la) - Math.sin(la0) * Math.cos(la) * Math.cos(lo)]; };
  const ps = segs.map(s => s.map(p => proj(p[0], p[1])));
  const flat = ps.flat(); const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
  const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
  const span = Math.max(maxx - minx, maxy - miny, 1e-6), inner = size * (1 - 2 * pad), sc = inner / span;
  const cx0 = (minx + maxx) / 2, cy0 = (miny + maxy) / 2;
  const T = p => [size / 2 + (p[0] - cx0) * sc, size / 2 - (p[1] - cy0) * sc];
  const segsPx = ps.map(s => s.map(T));
  const edges = []; segsPx.forEach(s => { for (let i = 1; i < s.length; i++) edges.push([s[i - 1], s[i]]); });
  const verts = [...new Set(segsPx.flat().map(p => p.join(',')))].map(s => s.split(',').map(Number));
  // background stars in field
  const bg = [];
  for (const st of SKY.S) {
    if (Math.abs(st[1] - lat0) > 60) continue;
    const dl = ((st[0] - lon0 + 540) % 360) - 180;
    if (Math.abs(dl) > 60 / Math.max(Math.cos(la0), 0.2)) continue;
    const [x, y] = T(proj(lon0 + dl, st[1]));
    if (x < -6 || x > size + 6 || y < -6 || y > size + 6) continue;
    bg.push([x, y, st[2]]);
  }
  return { edges, verts, bg, size, T, segsPx };
}

// ---------------- game state ----------------
let G = null;         // current game
let view = 'title';   // title | map | play | win
let layout = {};
let anims = [];       // transient animations
let particles = [];
let shake = 0;
let bgStars = [];
let lastT = performance.now();
let winState = null;
// One-puzzle mode: a single calm break that ends on a natural stop (no "Next" push).
let oneMode = false, breakDone = false;
function onePuzzleLevel() {
  for (let l = 1; l <= NLEVELS; l++) if (levelOpen(l) && !progress.done[l]) return l;
  const open = []; for (let l = 1; l <= NLEVELS; l++) if (levelOpen(l)) open.push(l);
  return open.length ? open[Math.floor(Math.random() * open.length)] : 1;
}
let toast = null;

// v1.3: one game object for every mode. mode = story (the 88 constellations) | free (Free play) | daily (Daily puzzle).
function makeG(o) {
  anims = []; particles = []; toast = null; // nothing from the last puzzle may land on this one
  G = Object.assign({
    mode: 'story', diff: null, date: null, openedOn: null, level: 0,
    notes: Array(81).fill(0), wrong: Array(81).fill(false),
    sel: -1, notesMode: false, score: 0, combo: 0, mistakes: 0, hints: 0, pen: 0,
    hist: [], redo: [], hinted: Array(81).fill(false), earned: Array(81).fill(false),
    unitsDone: new Set(), started: mono(), elapsed: 0, lit: 0, popped: Array(81).fill(0), sky: null,
    secret: null, secretTaps: 0, nova: 0, split: 0, shower: showerToday()
  }, o);
  G.puzzle = Array.from(o.puzzle); G.solution = Array.from(o.solution); G.grid = Array.from(o.puzzle);
}
function newGame(level) {
  const argo = level === 89;
  const abbr = argo ? 'ARGO' : ORDER[level - 1];
  const gen = S.generate(seedOf(level), argo ? 24 : cluesOf(level));
  const facts = argo ? ARGO.facts : SKY.C[abbr].facts;
  const fi = (progress.done[level] || 0) % facts.length;
  makeG({ mode: 'story', level, abbr, tier: argo ? 'Legend' : tierOf(level), name: argo ? ARGO.name : SKY.C[abbr].name,
    meaning: argo ? ARGO.meaning : SKY.C[abbr].meaning, fact: facts[fi], puzzle: gen.puzzle, solution: gen.solution });
  writeSave(serialize());
}
function constInfo(abbr, n) { const c = SKY.C[abbr]; return { abbr, name: c.name, meaning: c.meaning, fact: c.facts[(n || 0) % c.facts.length] }; }
// Free play and the daily puzzle: p = { puzzle, solution, diff } from the puzzle maker (grade.js)
function newCustom(mode, p, extra) {
  makeG(Object.assign({ mode, tier: p.diff, diff: p.diff, puzzle: p.puzzle, solution: p.solution }, constInfo(extra.abbr, extra.factN), extra));
  writeSave(serialize());
}
const bits = (a) => a.map(v => v ? '1' : '0').join('');
const unbits = (s) => { const out = Array(81).fill(false); if (typeof s === 'string' && s.length === 81) for (let k = 0; k < 81; k++) out[k] = s[k] === '1'; return out; };
function serialize() {
  const g = G;
  const sv = { mode: g.mode, level: g.level, grid: g.grid, notes: g.notes, wrong: g.wrong, score: g.score, combo: g.combo, mistakes: g.mistakes, hints: g.hints, pen: g.pen,
    unitsDone: [...g.unitsDone], elapsed: Math.max(0, g.elapsed + ((clockPausedAt || mono()) - g.started)), fact: g.fact, board: curBoard.id,
    hist: g.hist, redo: g.redo, hinted: bits(g.hinted), earned: bits(g.earned) };
  if (g.mode !== 'story') Object.assign(sv, { diff: g.diff, date: g.date, openedOn: g.openedOn, abbr: g.abbr, puzzle: g.puzzle, solution: g.solution });
  return sv;
}
// Each mode has its own save, so a free or daily puzzle can never overwrite an unfinished story puzzle.
const SAVE_KEYS = { story: 'sus.save', free: 'sus.save.free' };
function dailySaves() { const a = store.get('sus.save.daily', {}); return isObj(a) ? a : {}; }
function writeSave(sv) {
  const put = (v) => {
    try {
      if (v.mode === 'daily') { const all = dailySaves(); all[v.date] = v; for (const k of Object.keys(all).sort().reverse().slice(14)) delete all[k]; localStorage.setItem('sus.save.daily', JSON.stringify(all)); }
      else localStorage.setItem(SAVE_KEYS[v.mode], JSON.stringify(v));
      return true;
    } catch (e) { return false; }
  };
  if (!put(sv)) { sv.hist = sv.hist.slice(-150); sv.redo = sv.redo.slice(-50); put(sv); } // phone storage full: keep the newest undo steps
}
function clearSave(mode, date) { if (mode === 'daily') { const all = dailySaves(); delete all[date]; store.set('sus.save.daily', all); } else store.set(SAVE_KEYS[mode], null); }
// A saved game is only used if it is complete and sane; anything else is ignored (the player just starts fresh).
function validSave(sv, mode) {
  if (!isObj(sv) || (sv.mode || 'story') !== mode) return null;
  const arr = (a) => Array.isArray(a) && a.length === 81;
  if (!arr(sv.grid) || !arr(sv.notes) || !arr(sv.wrong)) return null;
  if (!sv.grid.every(v => Number.isInteger(v) && v >= 0 && v <= 9) || !sv.notes.every(v => Number.isInteger(v) && v >= 0 && v < 1024)) return null;
  if (mode === 'story') { if (!Number.isInteger(sv.level) || sv.level < 1 || sv.level > 89) return null; return sv; }
  if (!arr(sv.puzzle) || !arr(sv.solution) || !sv.solution.every(v => Number.isInteger(v) && v >= 1 && v <= 9)) return null;
  if (!sv.puzzle.every((v, k) => v === 0 || v === sv.solution[k]) || !DIFFS.includes(sv.diff) || !SKY.C[sv.abbr]) return null;
  if (mode === 'daily' && !/^\d{4}-\d\d-\d\d$/.test(sv.date)) return null;
  return sv;
}
function loadSave() { return validSave(store.get('sus.save', null), 'story'); }
function loadFreeSave() { return validSave(store.get('sus.save.free', null), 'free'); }
function loadDailySave(date) { return validSave(dailySaves()[date], 'daily'); }
const SNAP_OK = (h) => isObj(h) && /^[0-9]{81}$/.test(h.g) && /^[0-9a-v]{162}$/.test(h.n) && /^[01]{81}$/.test(h.e) && Number.isInteger(h.u) && typeof h.s === 'number' && typeof h.p === 'number';
const cleanHist = (h) => Array.isArray(h) ? h.filter(SNAP_OK) : [];
function resume(sv) {
  if ((sv.mode || 'story') === 'story') newGame(sv.level);
  else makeG(Object.assign({ mode: sv.mode, diff: sv.diff, tier: sv.diff, date: sv.mode === 'daily' ? sv.date : null, openedOn: typeof sv.openedOn === 'string' ? sv.openedOn : null,
    puzzle: sv.puzzle, solution: sv.solution }, constInfo(sv.abbr, 0)));
  const num = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
  for (let k = 0; k < 81; k++) {
    if (G.puzzle[k]) continue; // given digits always come from the puzzle itself
    G.grid[k] = sv.grid[k]; G.notes[k] = G.grid[k] ? 0 : sv.notes[k]; G.wrong[k] = !!G.grid[k] && G.grid[k] !== G.solution[k];
  }
  G.score = num(sv.score); G.combo = Math.min(8, num(sv.combo)); G.mistakes = num(sv.mistakes); G.hints = num(sv.hints);
  G.pen = typeof sv.pen === 'number' ? num(sv.pen) : G.mistakes * 200 + G.hints * 300; // saves from before 1.3 have no penalty total
  G.hinted = unbits(sv.hinted).map((h, k) => h && !G.puzzle[k] && G.grid[k] === G.solution[k]);
  G.earned = typeof sv.earned === 'string' ? unbits(sv.earned) : G.grid.map((v, k) => !G.puzzle[k] && !!v && v === G.solution[k]);
  G.hist = cleanHist(sv.hist); G.redo = cleanHist(sv.redo);
  G.elapsed = num(sv.elapsed); G.started = mono(); clockPausedAt = 0; if (typeof sv.fact === 'string' && sv.fact) G.fact = sv.fact;
  G.unitsDone = new Set(Array.isArray(sv.unitsDone) ? sv.unitsDone.filter(u => /^[rcb][0-8]$/.test(u)) : []);
  for (let r = 0; r < 9; r++) for (const u of ['r' + r, 'c' + r, 'b' + r]) if (unitComplete(u)) G.unitsDone.add(u);
  G.lit = G.unitsDone.size;
  if (G.grid.every((v, k) => v === G.solution[k])) { const e = G.puzzle.findIndex(v => !v); if (e >= 0) { G.grid[e] = 0; G.hinted[e] = false; } } // never resume into an already-finished board
  writeSave(serialize());
}
function save() { if (G && view === 'play') writeSave(serialize()); }

// ---------------- layout ----------------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = innerWidth, H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = getComputedStyle(document.documentElement);
  const safeT = parseFloat(cs.getPropertyValue('--sat')) || 0;
  const safeB = parseFloat(cs.getPropertyValue('--sab')) || 0;
  const pad = 12, header = 58 + safeT;
  const wide = W > H * 1.15;
  layout = { W, H, pad, header, safeT, safeB, wide };

  if (!wide) {
    // ---- portrait: sky, grid, keypad row, tools ----
    let strip = Math.max(88, Math.min(140, H * 0.16));
    const pad9 = Math.min(64, (W - 2 * pad) / 9), padRow = pad9 + 14, tools = 52;
    const gs = Math.min(W - 2 * pad, H - header - strip - padRow - tools - 3 * pad - safeB);
    const extra = Math.max(0, H - safeB - (header + strip + gs + padRow + tools + 3 * pad));
    strip += Math.min(90, extra * 0.55);
    const gap = pad + Math.min(18, extra * 0.15);
    const gx = (W - gs) / 2, gy = header + strip;
    const padY = gy + gs + gap, w9 = (W - 2 * pad) / 9;
    layout.gs = gs; layout.gx = gx; layout.gy = gy; layout.cell = gs / 9;
    layout.stripSize = Math.min(strip - 10, 220);
    layout.stripX = (W - layout.stripSize) / 2; layout.stripY = header + (strip - layout.stripSize) / 2;
    layout.padR = pad9 / 2 - 3;
    layout.padPos = []; for (let n = 1; n <= 9; n++) layout.padPos.push([pad + (n - 1) * w9 + w9 / 2, padY + pad9 / 2 + 4]);
    const ty = padY + padRow + 6 + 20, bw = (W - 2 * pad - 4 * 7) / 5;
    layout.tools = [0, 1, 2, 3, 4].map(k => ({ x: pad + k * (bw + 7), y: ty - 18, w: bw, h: 40 }));
    layout.scratch = { x: pad, y: gy + gs + 6, w: W - 2 * pad, h: 0 };
    layout.pauseY = H - safeB - 8;
  } else {
    // ---- landscape / tablet: grid left, sky + keypad right ----
    const gs = Math.min(H - header - 2 * pad - safeB, W * 0.52);
    const gx = pad + Math.max(0, (W * 0.52 - gs) / 2), gy = header + (H - header - safeB - gs) / 2;
    const rx = gx + gs + pad * 2, rw = W - pad - rx;
    layout.gs = gs; layout.gx = gx; layout.gy = gy; layout.cell = gs / 9;
    // give the keypad priority, then spend what is left on the sky
    const toolsH = 46;
    const availH = H - header - safeB - 2 * pad - toolsH;
    layout.stripSize = Math.max(70, Math.min(rw, availH * 0.38, 260));
    const keySide = Math.max(90, Math.min(rw, availH - layout.stripSize - 18));
    layout.stripX = rx + (rw - layout.stripSize) / 2; layout.stripY = header + 4;
    const kx = rx + (rw - keySide) / 2, cellS = keySide / 3;
    const py0 = layout.stripY + layout.stripSize + 18;
    layout.padR = cellS / 2 - 6;
    layout.padPos = [];
    for (let n = 1; n <= 9; n++) { const r = (n - 1) / 3 | 0, c = (n - 1) % 3; layout.padPos.push([kx + c * cellS + cellS / 2, py0 + r * cellS + cellS / 2]); }
    const ty = py0 + keySide + 10, bw = (rw - 4 * 7) / 5;
    layout.tools = [0, 1, 2, 3, 4].map(k => ({ x: rx + k * (bw + 7), y: Math.min(ty, H - safeB - 62), w: bw, h: 40 }));
    layout.pauseY = H - safeB - 8;
  }
  if (G) G.sky = projectConst(G.abbr, layout.stripSize, 0.1);
  fxInit();
  bgStars = []; const r = S.rng(7);
  for (let i = 0; i < 160; i++) bgStars.push({ x: r() * W, y: r() * H, z: 0.3 + r() * 0.7, tw: r() * 6.28 });
}

// ---------------- helpers ----------------
function unitsOf(i) { const r = i / 9 | 0, c = i % 9; return ['r' + r, 'c' + c, 'b' + S.BOX[i]]; }
function unitCells(u) {
  const k = u[0], n = +u.slice(1), out = [];
  for (let i = 0; i < 81; i++) { if (k === 'r' && (i / 9 | 0) === n) out.push(i); else if (k === 'c' && i % 9 === n) out.push(i); else if (k === 'b' && S.BOX[i] === n) out.push(i); }
  return out;
}
function unitComplete(u) { return unitCells(u).every(i => G.grid[i] && G.grid[i] === G.solution[i]); }
function cellCenter(i) { const r = i / 9 | 0, c = i % 9; return [layout.gx + c * layout.cell + layout.cell / 2, layout.gy + r * layout.cell + layout.cell / 2]; }
function padCenter(n) { return layout.padPos[n - 1]; }
function ease(t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function fmt(n) { return (Number(n) || 0).toLocaleString('en-US'); }
function addScore(n) { G.score = Math.max(0, G.score + n); }
function showToast(text, color) { toast = { text, color: color || P.cyan, t: 0 }; }

// ---------------- actions ----------------
function place(n) {
  if (G.sel < 0 || G.puzzle[G.sel] || G.hinted[G.sel]) return; // a hinted digit stays put (it cannot be erased and typed back for points)
  const i = G.sel;
  if (G.notesMode) { pushHist(); G.notes[i] ^= (1 << n); if (G.grid[i]) { G.grid[i] = 0; G.wrong[i] = false; } SFX.note(); save(); return; }
  if (G.grid[i] === n && !G.wrong[i]) return;
  if (anims.some(a => a.kind === 'orb' && a.i === i)) return; // one digit in flight per cell: no double scoring from fast taps
  SFX.launch();
  const [x0, y0] = padCenter(n), [x1, y1] = cellCenter(i);
  anims.push({ kind: 'orb', n, i, x0, y0, x1, y1, t: 0, dur: REDUCED ? 0.01 : 0.34 });
}
function land(a) {
  const i = a.i, n = a.n;
  if (view !== 'play' || !G || G.puzzle[i] || (G.grid[i] === n && !G.wrong[i])) return; // late or duplicate arrival: ignore
  if (a.hint) G.redo = []; else pushHist(); // every placed digit can be undone; a hint cannot (it would hand out a free answer)
  G.notes[i] = 0;
  if (n === G.solution[i]) {
    const hinted = !!a.hint; // must come first: 1.2.6 to 1.2.8 read it one line too early and every right number crashed
    G.grid[i] = n; G.wrong[i] = false; G.combo = hinted ? 0 : Math.min(G.combo + 1, 8);
    const pts = hinted || G.earned[i] ? 0 : 100 * Math.min(G.combo, 5); if (pts) addScore(pts); // a cell pays out once: erasing and retyping a right digit earns nothing more
    G.earned[i] = true; if (hinted) G.hinted[i] = true;
    G.popped[i] = 1; SFX.land();
    burst(a.x1, a.y1, P.cyan, 14);
    if (pts) anims.push({ kind: 'pts', x: a.x1, y: a.y1 - 10, text: '+' + pts, t: 0, dur: 0.8, color: P.plasma });
    // clear this digit from peer notes
    for (let k = 0; k < 81; k++) if (unitsOf(k).some(u => unitsOf(i).includes(u))) G.notes[k] &= ~(1 << n);
    let newUnits = 0;
    for (const u of unitsOf(i)) if (!G.unitsDone.has(u) && unitComplete(u)) { G.unitsDone.add(u); newUnits++; cascade(u, newUnits); }
    if (newUnits) { if (!hinted) addScore(500 * newUnits); SFX.unit(); G.lit = G.unitsDone.size; showToast(newUnits > 1 ? 'Double bumper' : ['Row', 'Column', 'Box'][ 'rcb'.indexOf(G.unitsDone.size ? [...G.unitsDone].pop()[0] : 'r')] + ' complete', P.gold); }
    if (G.grid.every((v, k) => v === G.solution[k])) { G.elapsed += mono() - G.started; startWin(); }
  } else {
    G.grid[i] = n; G.wrong[i] = true; G.combo = 0; G.mistakes++; G.pen += 200; addScore(-200); if (G.hist.length) G.hist[G.hist.length - 1].m = 1;
    SFX.tilt(); shake = REDUCED ? 0 : 10; burst(a.x1, a.y1, P.tilt, 10);
    anims.push({ kind: 'pts', x: a.x1, y: a.y1 - 10, text: '-200', t: 0, dur: 0.8, color: P.tilt });
    showToast('Tilt', P.tilt);
  }
  save();
}
function cascade(u, k) {
  unitCells(u).forEach((c, j) => anims.push({ kind: 'flash', i: c, t: -j * 0.035 - (k - 1) * 0.2, dur: 0.45 }));
}
function erase() {
  const i = G.sel; if (i < 0 || G.puzzle[i] || G.hinted[i]) return;
  if (!G.grid[i] && !G.notes[i]) return;
  pushHist(); G.grid[i] = 0; G.wrong[i] = false; G.notes[i] = 0; SFX.erase(); save();
}
function hint() {
  if (anims.some(a => a.kind === 'orb')) return; // one at a time: spamming Hint must not charge for hints that never land
  const empties = []; for (let i = 0; i < 81; i++) if (!G.grid[i] || G.wrong[i]) empties.push(i);
  if (!empties.length) return;
  const i = G.sel >= 0 && (!G.grid[G.sel] || G.wrong[G.sel]) && !G.puzzle[G.sel] ? G.sel : empties[Math.floor(Math.random() * empties.length)];
  G.sel = i; G.hints++; G.pen += 300; addScore(-300); G.combo = 0; SFX.hint();
  const [x1, y1] = cellCenter(i);
  anims.push({ kind: 'orb', n: G.solution[i], i, x0: layout.W / 2, y0: layout.stripY + layout.stripSize / 2, x1, y1, t: 0, dur: REDUCED ? 0.01 : 0.5, hint: true });
}
// ---- v1.3 undo / redo: unlimited, kept in the save. Each step is a picture of the board before it.
// Score rule (shown to the player): undo takes back the points a move earned; a mistake's -200 and a hint's -300 stay.
const UNITS27 = []; for (let k = 0; k < 9; k++) UNITS27.push('r' + k); for (let k = 0; k < 9; k++) UNITS27.push('c' + k); for (let k = 0; k < 9; k++) UNITS27.push('b' + k);
function snap() {
  let n = ''; for (const v of G.notes) n += (v >> 5).toString(32) + (v & 31).toString(32);
  let u = 0; UNITS27.forEach((x, b) => { if (G.unitsDone.has(x)) u |= 1 << b; });
  return { g: G.grid.join(''), n, e: bits(G.earned), u, s: G.score, p: G.pen };
}
function pushHist() { G.hist.push(snap()); G.redo = []; }
function restoreSnap(s) {
  const bg = G.grid.slice(), bn = G.notes.slice();
  for (let k = 0; k < 81; k++) { if (G.puzzle[k]) continue; G.grid[k] = +s.g[k]; G.notes[k] = parseInt(s.n.substr(2 * k, 2), 32) & 1022; G.earned[k] = s.e[k] === '1'; }
  for (let k = 0; k < 81; k++) if (G.hinted[k]) { const v = G.solution[k]; G.grid[k] = v; G.notes[k] = 0; G.earned[k] = true; for (let q = 0; q < 81; q++) if (unitsOf(q).some(x => unitsOf(k).includes(x))) G.notes[q] &= ~(1 << v); }
  for (let k = 0; k < 81; k++) { G.wrong[k] = !G.puzzle[k] && !!G.grid[k] && G.grid[k] !== G.solution[k]; if (G.grid[k]) G.notes[k] = 0; }
  G.unitsDone = new Set(UNITS27.filter((x, b) => s.u & (1 << b))); for (const x of UNITS27) if (unitComplete(x)) G.unitsDone.add(x);
  G.lit = G.unitsDone.size; G.combo = 0;
  G.score = Math.max(0, s.s - (G.pen - s.p)); // penalties paid since that step stay paid
  const ch = []; for (let k = 0; k < 81; k++) if (bg[k] !== G.grid[k] || bn[k] !== G.notes[k]) ch.push(k);
  if (ch.length) { G.sel = ch.find(k => bg[k] !== G.grid[k]) ?? ch[0]; for (const k of ch) if (G.grid[k]) G.popped[k] = 1; }
}
function undo() {
  if (!G || view !== 'play' || anims.some(a => a.kind === 'orb')) return;
  if (!G.hist.length) { SFX.tap(); showToast('Nothing to undo', P.dim); return; }
  const s = G.hist.pop(); G.redo.push(Object.assign(snap(), { m: s.m || 0 }));
  restoreSnap(s); SFX.erase(); showToast(s.m ? 'Undone · the −200 stays' : 'Undone', s.m ? P.tilt : P.cyan); save();
}
function redo() {
  if (!G || view !== 'play' || anims.some(a => a.kind === 'orb')) return;
  if (!G.redo.length) { SFX.tap(); showToast('Nothing to redo', P.dim); return; }
  const s = G.redo.pop(); G.hist.push(Object.assign(snap(), { m: s.m || 0 }));
  restoreSnap(s); SFX.note(); showToast('Redone', P.cyan);
  if (G.grid.every((v, k) => v === G.solution[k])) { G.elapsed += mono() - G.started; startWin(); return; }
  save();
}
function burst(x, y, color, n) {
  if (REDUCED) return;
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, s = 60 + Math.random() * 160; particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, t: 0, color, r: 1.2 + Math.random() * 1.8 }); }
}

// ---------------- win: the black hole ----------------
function startWin() {
  if (view === 'win') return; // a puzzle can only be won once
  view = 'win'; G.sel = -1;
  const timeBonus = Math.max(0, 3000 - Math.floor(G.elapsed / 1000) * 3);
  const finalScore = G.score + timeBonus + (G.mistakes === 0 ? 1000 : 0);
  winState = { t: 0, phase: 'collapse', timeBonus, finalScore, cells: [], revealT: 0 };
  for (let i = 0; i < 81; i++) { const [x, y] = cellCenter(i); winState.cells.push({ x, y, ang: Math.atan2(y - (layout.gy + layout.gs / 2), x - (layout.gx + layout.gs / 2)), r: Math.hypot(x - (layout.gx + layout.gs / 2), y - (layout.gy + layout.gs / 2)), d: Math.random() * 0.6 }); }
  if (window.Endings && Endings.has(curBoard.id)) { winState.ending = true; winState.phase = 'reveal'; if (REDUCED) winState.t = 6; SFX.ending(curBoard.id); } else SFX.hole();
  statsInit();
  progress.solves = (progress.solves || 0) + 1; // total solved boards, drives the one-time review prompt
  const ms = G.elapsed, flawless = G.mistakes === 0;
  if (G.mode === 'story') {
    progress.done[G.level] = (progress.done[G.level] || 0) + 1;
    // best solve time per difficulty (local only, no leaderboard)
    progress.bestTime = progress.bestTime || {};
    const tier = G.level === 89 ? 'Legend' : tierOf(G.level), prevT = progress.bestTime[tier];
    winState.tier = tier; winState.prevTime = prevT; winState.newBestTime = !prevT || ms < prevT;
    if (winState.newBestTime) progress.bestTime[tier] = ms;
    winState.bestT = progress.bestTime[tier];
    progress.best[G.level] = Math.max(progress.best[G.level] || 0, finalScore);
    if (G.level <= NLEVELS) progress.unlocked = Math.max(progress.unlocked, Math.min(NLEVELS, G.level + 1));
    statsRecord('story.' + tier, ms, flawless);
  } else {
    const key = G.mode === 'free' ? 'free.' + G.diff : 'daily', r = progress.stats.rows[key], prevT = r && r.best;
    winState.tier = G.diff; winState.prevTime = prevT; winState.newBestTime = !prevT || ms < prevT;
    if (G.mode === 'daily') {
      progress.daily = DAILY.recs(); const old = progress.daily[G.date];
      progress.daily[G.date] = { t: old && old.t > 0 && old.t < ms ? old.t : ms, on: !!(old && old.on) || G.openedOn === G.date };
      progress.dailyBest = Math.max(progress.dailyBest || 0, DAILY.streak());
    }
    statsRecord(key, ms, flawless);
    winState.bestT = progress.stats.rows[key].best;
  }
  const fresh = achCheck();
  if (fresh.length) setTimeout(() => { showToast(fresh.length > 1 ? `\u2605 ${fresh.length} new achievements` : '\u2605 Achievement: ' + fresh[0], P.gold); if (toast) toast.t = -2; }, REDUCED ? 300 : 3600);
  store.set('sus.progress', progress); clearSave(G.mode, G.date);
}

// ---------------- drawing ----------------
function drawSky(dt, t) {
  const { W, H } = layout;
  const im = backdropImg();
  if (im) {
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    drawCover(im, im.naturalWidth || im.width, im.naturalHeight || im.height, 0, 0, W, H);
    ctx.fillStyle = P.bg; ctx.globalAlpha = view === 'play' ? 0.16 : 0.55; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.35, 10, W * 0.5, H * 0.35, H * 0.7);
  g.addColorStop(0, P.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (P.glow2) { const g2 = ctx.createRadialGradient(W * 0.2, H * 0.85, 10, W * 0.2, H * 0.85, H * 0.6); g2.addColorStop(0, P.glow2); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H); }
  for (const s of bgStars) {
    s.y += dt * 4 * s.z; if (s.y > H) s.y -= H;
    const a = 0.25 + 0.55 * s.z * (0.6 + 0.4 * Math.sin(t * 1.5 + s.tw));
    ctx.fillStyle = `rgba(238,242,255,${a})`; ctx.beginPath(); ctx.arc(s.x, s.y, 0.6 + s.z * 1.1, 0, 6.28); ctx.fill();
  }
}
function drawConstellation(sky, ox, oy, litFrac, alpha, glow) {
  ctx.save(); ctx.translate(ox, oy); ctx.globalAlpha = alpha;
  for (const b of sky.bg) { const r = Math.max(0.3, (6.2 - b[2]) * 0.35); ctx.fillStyle = `rgba(238,242,255,${0.25 + (6.2 - b[2]) * 0.1})`; ctx.beginPath(); ctx.arc(b[0], b[1], r, 0, 6.28); ctx.fill(); }
  const nLit = Math.floor(litFrac * sky.edges.length + 1e-6);
  sky.edges.forEach((e, k) => {
    const lit = k < nLit;
    ctx.strokeStyle = lit ? P.cyan : 'rgba(238,242,255,0.22)'; ctx.lineWidth = lit ? 1.8 : 1; ctx.lineCap = 'round';
    if (lit && glow) { ctx.shadowColor = P.cyan; ctx.shadowBlur = 10; } else ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(e[0][0], e[0][1]); ctx.lineTo(e[1][0], e[1][1]); ctx.stroke();
  });
  ctx.shadowBlur = 0;
  for (const v of sky.verts) { ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(v[0], v[1], 2.2, 0, 6.28); ctx.fill(); }
  ctx.restore();
}
function drawHeader() {
  const { W, header, safeT } = layout;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.ink; ctx.font = `600 20px ${SERIF}`; ctx.textAlign = 'left';
  ctx.fillText(G.name, layout.pad + 2 + HX, safeT + 30);
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`;
  { const short = G.mode === 'free' ? `Free play  ·  ${G.diff}` : G.mode === 'daily' ? `Daily  ·  ${dateShort(G.date)}  ·  ${G.diff}` : `${G.level} of ${NLEVELS}  ·  ${G.tier}`;
    const sub = G.mode === 'story' ? `${G.meaning}  ·  ${short}` : short, room = W - layout.pad * 2 - 4 - 66 - HX; // keep clear of 'combo ×1' on the right (320-wide phones ran them together)
    ctx.fillText(ctx.measureText(sub).width <= room ? sub : short, layout.pad + 2 + HX, safeT + 49); }
  ctx.textAlign = 'right'; ctx.fillStyle = P.gold; ctx.font = `700 24px ${SANS}`;
  ctx.fillText(fmt(G.score), W - layout.pad - 2, safeT + 32);
  ctx.fillStyle = G.combo > 1 ? P.cyan : P.dim; ctx.font = `12px ${SANS}`;
  ctx.fillText(G.combo > 1 ? `combo ×${Math.min(G.combo, 5)}` : 'combo ×1', W - layout.pad - 2, safeT + 49);
  // back button
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`; ctx.textAlign = 'center';
}
function drawGrid(t) {
  const { gx, gy, gs, cell } = layout;
  const g = G;
  if (P.gridFill) { ctx.fillStyle = P.gridFill; ctx.fillRect(gx, gy, gs, gs); }
  // peers + selection
  if (g.sel >= 0) {
    for (let i = 0; i < 81; i++) if (unitsOf(i).some(u => unitsOf(g.sel).includes(u))) { const r = i / 9 | 0, c = i % 9; ctx.fillStyle = P.peer; ctx.fillRect(gx + c * cell, gy + r * cell, cell, cell); }
    const r = g.sel / 9 | 0, c = g.sel % 9; ctx.fillStyle = P.sel; ctx.fillRect(gx + c * cell, gy + r * cell, cell, cell);
    const v = g.grid[g.sel];
    if (v) for (let i = 0; i < 81; i++) if (i !== g.sel && g.grid[i] === v) { const rr = i / 9 | 0, cc = i % 9; ctx.fillStyle = 'rgba(216,178,92,0.14)'; ctx.fillRect(gx + cc * cell, gy + rr * cell, cell, cell); }
  }
  // flashes
  for (const a of anims) if (a.kind === 'flash' && a.t > 0) { const r = a.i / 9 | 0, c = a.i % 9, k = Math.sin(Math.min(1, a.t / a.dur) * Math.PI); ctx.fillStyle = `rgba(95,227,255,${0.55 * k})`; ctx.fillRect(gx + c * cell, gy + r * cell, cell, cell); }
  // lines
  for (let i = 0; i <= 9; i++) {
    const bold = i % 3 === 0; ctx.strokeStyle = bold ? P.gridBold : P.grid; ctx.lineWidth = bold ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(gx, gy + i * cell); ctx.lineTo(gx + gs, gy + i * cell); ctx.moveTo(gx + i * cell, gy); ctx.lineTo(gx + i * cell, gy + gs); ctx.stroke();
  }
  // digits
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 81; i++) {
    const r = i / 9 | 0, c = i % 9, x = gx + c * cell + cell / 2, y = gy + r * cell + cell / 2;
    const v = g.grid[i];
    if (v) {
      if (g.wrong[i] && !g.puzzle[i]) { ctx.fillStyle = 'rgba(255,70,100,0.22)'; ctx.fillRect(x - cell / 2 + 1, y - cell / 2 + 1, cell - 2, cell - 2); } // mistakes show on every board, also pink ones
      let sc = 1; if (g.popped[i] > 0) { g.popped[i] = Math.max(0, g.popped[i] - 0.05); sc = 1 + 0.35 * Math.sin(g.popped[i] * Math.PI); }
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      ctx.fillStyle = g.puzzle[i] ? P.given : g.wrong[i] ? P.tilt : P.entered;
      ctx.font = `${g.puzzle[i] ? 600 : 500} ${cell * 0.56}px ${P.font || SANS}`; ctx.fillText(v, 0, 1); ctx.restore();
    } else if (g.notes[i]) {
      ctx.fillStyle = P.note; ctx.font = `${cell * 0.24}px ${P.font || SANS}`;
      for (let n = 1; n <= 9; n++) if (g.notes[i] & (1 << n)) { const nr = (n - 1) / 3 | 0, nc = (n - 1) % 3; ctx.fillText(n, gx + c * cell + cell * (0.2 + nc * 0.3), gy + r * cell + cell * (0.22 + nr * 0.3)); }
    }
  }
}
function drawPad() {
  const counts = Array(10).fill(0); for (const v of G.grid) counts[v]++;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const r = layout.padR;
  for (let n = 1; n <= 9; n++) {
    const [x, y] = layout.padPos[n - 1], done = counts[n] >= 9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28);
    ctx.fillStyle = done ? 'rgba(238,242,255,0.04)' : P.accRGB ? rgba(P.accRGB, 0.10) : 'rgba(95,227,255,0.10)'; ctx.fill();
    ctx.strokeStyle = done ? 'rgba(238,242,255,0.12)' : P.accRGB ? rgba(P.accRGB, 0.55) : 'rgba(95,227,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = done ? P.dim : P.ink; ctx.font = `600 ${r * 0.92}px ${P.font || SANS}`; ctx.fillText(n, x, y + 1);
  }
  const items = [['Undo', '', false, G.hist.length > 0], ['Redo', '', false, G.redo.length > 0], ['Notes', G.notesMode ? 'on' : 'off', G.notesMode, true], ['Erase', '', false, true], ['Hint', '\u2212300', false, true]];
  items.forEach(([label, sub, on, avail], k) => {
    const b = layout.tools[k];
    ctx.globalAlpha = avail ? 1 : 0.42;
    ctx.fillStyle = on ? 'rgba(216,178,92,0.18)' : 'rgba(238,242,255,0.05)'; roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = on ? P.gold : 'rgba(238,242,255,0.14)'; ctx.lineWidth = 1; roundRect(b.x, b.y, b.w, b.h, 10); ctx.stroke();
    const fs = Math.max(11, Math.min(15, b.w / 4.4));
    ctx.fillStyle = on ? P.gold : P.ink; ctx.font = `500 ${fs}px ${SANS}`; ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + (sub ? -6 : 1));
    if (sub) { ctx.fillStyle = on ? P.gold : P.dim; ctx.font = `${Math.max(10, fs - 3)}px ${SANS}`; ctx.fillText(sub, b.x + b.w / 2, b.y + b.h / 2 + 10); }
    ctx.globalAlpha = 1;
  });
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawAnims(dt) {
  for (const a of anims) {
    a.t += dt;
    if (a.kind === 'orb') {
      const k = Math.min(1, a.t / a.dur), e = easeOut(k);
      const mx = (a.x0 + a.x1) / 2 + (a.hint ? 0 : (a.x1 - a.x0) * 0.15), my = Math.min(a.y0, a.y1) - 60;
      const x = (1 - e) * (1 - e) * a.x0 + 2 * (1 - e) * e * mx + e * e * a.x1, y = (1 - e) * (1 - e) * a.y0 + 2 * (1 - e) * e * my + e * e * a.y1;
      if (!REDUCED) particles.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.3, t: 0, color: a.hint ? P.gold : P.cyan, r: 1.5 });
      ctx.shadowColor = a.hint ? P.gold : P.cyan; ctx.shadowBlur = 18; ctx.fillStyle = a.hint ? P.gold : P.plasma;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = P.bg; ctx.font = `700 12px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(a.n, x, y + 1);
      if (k >= 1) { a.done = true; land(a); }
    } else if (a.kind === 'pts') {
      const k = Math.min(1, a.t / a.dur); ctx.globalAlpha = 1 - k; ctx.fillStyle = a.color; ctx.font = `700 15px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(a.text, a.x, a.y - 28 * k); ctx.globalAlpha = 1; if (k >= 1) a.done = true;
    } else if (a.kind === 'flash') { if (a.t > a.dur) a.done = true; }
  }
  anims = anims.filter(a => !a.done);
  for (const p of particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; const k = 1 - p.t / p.life; if (k > 0) { ctx.globalAlpha = k; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * k + 0.3, 0, 6.28); ctx.fill(); } }
  ctx.globalAlpha = 1; particles = particles.filter(p => p.t < p.life);
  if (toast) { toast.t += dt; const k = Math.max(0, Math.min(1, toast.t / 0.15)), fade = toast.t > 1.1 ? Math.max(0, 1 - (toast.t - 1.1) / 0.3) : 1; ctx.globalAlpha = fade; ctx.fillStyle = toast.color; let tpx = 18 + 6 * (1 - k); ctx.font = `700 ${tpx}px ${SERIF}`; while (tpx > 12 && ctx.measureText(toast.text).width > layout.W - 28) { tpx--; ctx.font = `700 ${tpx}px ${SERIF}`; } ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(toast.text, layout.W / 2, layout.gy - 16); ctx.globalAlpha = 1; if (toast.t > 1.4) toast = null; }
}
function secretPos() {
  const sc = SECRETS[G.abbr]; if (!sc) return null;
  const raw = SKY.C[G.abbr].lines;
  if (!raw[sc.seg] || !raw[sc.seg][sc.pt]) return null;
  // map through the same projection: find matching vertex in segsPx
  const seg = G.sky.segsPx[sc.seg]; if (!seg || !seg[sc.pt]) return null;
  return [layout.stripX + seg[sc.pt][0], layout.stripY + seg[sc.pt][1], sc];
}
function drawStrip(t) {
  const sky = G.sky, ox = layout.stripX, oy = layout.stripY;
  drawConstellation(sky, ox, oy, G.lit / 27, 1, !REDUCED);
  const sp = secretPos();
  if (sp) {
    const [x, y, sc] = sp;
    if (sc.id === 'betelgeuse') {
      // a red supergiant, breathing. Tap it three times and it does what it is going to do anyway.
      if (G.nova > 0) {
        G.nova = Math.min(1, G.nova + 0.012);
        const k = G.nova, R = 4 + 120 * k * k;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, `rgba(255,255,255,${1 - k * 0.3})`); gr.addColorStop(0.25, `rgba(255,214,150,${0.9 * (1 - k)})`);
        gr.addColorStop(0.6, `rgba(255,120,80,${0.5 * (1 - k)})`); gr.addColorStop(1, 'rgba(255,60,60,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.28); ctx.fill();
        ctx.strokeStyle = `rgba(255,236,200,${1 - k})`; ctx.lineWidth = 2 * (1 - k);
        ctx.beginPath(); ctx.arc(x, y, R * 0.75, 0, 6.28); ctx.stroke();
        if (k >= 1) { G.nova = 0; showToast('Betelgeuse, eventually', P.gold); }
      } else {
        const pulse = 3.2 + Math.sin(t * 1.6) * 0.9 + G.secretTaps * 1.6;
        ctx.fillStyle = '#ff8a5c'; ctx.shadowColor = '#ff6b3d'; ctx.shadowBlur = 10 + G.secretTaps * 8;
        ctx.beginPath(); ctx.arc(x, y, pulse, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
      }
    } else if (sc.id === 'mizar') {
      // Mizar has a faint companion, Alcor. The old eyesight test.
      ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.28); ctx.fill();
      if (G.split > 0) {
        G.split = Math.min(1, G.split + 0.02);
        const d = 3 + 9 * easeOut(G.split);
        ctx.fillStyle = `rgba(238,242,255,${0.5 + 0.5 * G.split})`; ctx.beginPath(); ctx.arc(x + d, y - d * 0.5, 1.6, 0, 6.28); ctx.fill();
        if (G.split >= 1 && !G.splitShown) { G.splitShown = true; showToast('Alcor — can you see it?', P.cyan); }
      }
    } else if (sc.id === 'algol') {
      // Algol really does dim every 2.87 days as its companion eclipses it.
      const ph = (t % 8) / 8, dim = ph < 0.12 ? 1 - Math.sin(ph / 0.12 * Math.PI) * 0.8 : 1;
      ctx.fillStyle = `rgba(238,242,255,${dim})`; ctx.beginPath(); ctx.arc(x, y, 2.2 + dim, 0, 6.28); ctx.fill();
    } else if (sc.id === 'aldebaran') {
      ctx.fillStyle = '#ffb27a'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.28); ctx.fill();
    }
  }
  // meteor shower, on the real nights of the year
  if (G.shower && !REDUCED) drawMeteors(t, G.shower);
}
let meteors = [];
function drawMeteors(t, sh) {
  if (Math.random() < 0.02 && meteors.length < 4) {
    const a = 0.6 + Math.random() * 0.5, spd = 480 + Math.random() * 380;
    meteors.push({ x: Math.random() * layout.W, y: layout.safeT + Math.random() * 60, vx: Math.cos(a) * spd * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * spd, life: 0.9, t: 0 });
  }
  for (const m of meteors) {
    m.t += 1 / 60; m.x += m.vx / 60; m.y += m.vy / 60;
    const k = 1 - m.t / m.life; if (k <= 0) continue;
    const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.07, m.y - m.vy * 0.07);
    g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.07, m.y - m.vy * 0.07); ctx.stroke();
  }
  meteors = meteors.filter(m => m.t < m.life);
}

// ---------------- win drawing ----------------
const ENDT = 5; // seconds the ending plays before it settles into its calm loop
const endE = { ctx: null };
function drawEnding(w, dt, t) {
  const E = endE, id = curBoard.id, { W, H, gx, gy, gs, cell } = layout;
  E.ctx = ctx; E.W = W; E.H = H; E.cx = gx + gs / 2; E.cy = gy + gs / 2; E.gx = gx; E.gy = gy; E.gs = gs; E.cell = cell; E.safeT = layout.safeT; E.safeB = layout.safeB;
  E.t = REDUCED ? ENDT + 1 : w.t; E.k = Math.min(1, E.t / ENDT); E.s = Math.min(1, Math.max(0, E.t - ENDT));
  // skin label shows during the skin animation only; it is gone before the level's facts settle
  E.name = curBoard.name; E.glyph = curBoard.glyph || '';
  E.lf = 1 - Math.min(1, Math.max(0, ((REDUCED ? ENDT + 1 : w.t) - 4.3) / 0.8)); // skin label fades out as the LEVEL's facts fade in
  E.css = P.accRGB ? rgba(P.accRGB, 1) : P.gold; E.serif = SERIF; E.mono = P.font || SANS;
  if (curBoard.zodiac) {
    if (E.skyFor !== id || E.skyW !== W) { E.skyFor = id; E.skyW = W; const sz = Math.min(W * 0.92, gs * 1.18); E.sky = projectConst(curBoard.abbr, sz, 0.08); E.ox = (W - sz) / 2; E.oy = E.cy - sz / 2; }
  } else E.sky = null;
  Endings.prep(id, E);
  drawBoardFxBack(dt, t); Endings.back(id, E);
  const pic = endingImg();
  drawGrid(t);
  Endings.front(id, E);
  // BOARDSKY: the LEVEL's constellation lights up first, then the skin's own animation and painting take over
  if (!REDUCED && G) {
    const lk = Math.min(1, E.t / 0.9), la = lk * (1 - Math.min(1, Math.max(0, (E.t - 2.6) / 1.0)));
    if (la > 0.01) {
      const sz = Math.min(W * 0.72, 300), ls = E.lvlSky && E.lvlFor === G.abbr + '|' + sz ? E.lvlSky : (E.lvlFor = G.abbr + '|' + sz, E.lvlSky = projectConst(G.abbr, sz, 0.08));
      const lox = (W - sz) / 2, loy = layout.safeT + 60;
      drawConstellation(ls, lox, loy, Math.min(1, E.t / 1.6), la, true);
      ctx.globalAlpha = la * Math.min(1, Math.max(0, (E.t - 0.5) / 0.6)); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = `600 28px ${SERIF}`; { const nw = ctx.measureText(G.name).width + 36, ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.72; ctx.fillStyle = P.bg; roundRect((W - nw) / 2, loy + sz - 10, nw, 46, 14); ctx.fill(); ctx.globalAlpha = ga; } // dark plate so the name reads over the grid digits
      ctx.fillStyle = P.ink; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 8; ctx.fillText(G.name, W / 2, loy + sz + 22); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
  }
  // the painting is the climax: it fades in over the drawn ending, then stays as the settled backdrop
  if (pic) { const pk = Math.min(1, Math.max(0, (E.t - 2.2) / 2.6)); if (pk > 0.001) { ctx.globalAlpha = pk * pk * (3 - 2 * pk); drawCover(pic, pic.naturalWidth, pic.naturalHeight, 0, 0, W, H); ctx.globalAlpha = 1; } }
  const veil = Math.min(1, Math.max(0, (E.t - 4.3) / 1.2)) * (pic ? 0.3 : 0.84);
  if (veil > 0.01) { ctx.globalAlpha = veil; ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (pic) { // board name stays on top of the painting
    const na = Math.min(1, Math.max(0, (E.t - 3.0) / 0.8)) * E.lf; ctx.globalAlpha = na; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = E.css; ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 8; ctx.font = `700 24px ${SERIF}`;
    ctx.fillText(((E.glyph ? E.glyph + '  ' : '') + String(E.name).toUpperCase()).trim(), W / 2, layout.safeT + 40); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
}
function drawWin(dt, t) {
  const w = winState; w.t += dt;
  const { W, H, gx, gy, gs } = layout, cx = gx + gs / 2, cy = gy + gs / 2;
  const T = REDUCED ? 0.4 : 1;
  if (w.ending) drawEnding(w, dt, t);
  if (w.phase === 'collapse') {
    const k = Math.min(1, w.t / (3.2 * T));
    shake = REDUCED ? 0 : 4 + 10 * k;
    drawHeader(); drawStrip(t);
    // lensing on background stars: pull toward hole
    const R = 40 + 160 * k;
    // gravitational lensing: background stars near the hole are bent outward into an Einstein ring
    if (!REDUCED) for (const s of bgStars) {
      const dx = s.x - cx, dy = s.y - cy, d = Math.hypot(dx, dy);
      if (d > R * 4 || d < 1) continue;
      const bend = (R * R * 0.9) / d, nd = d + bend * k;
      const x = cx + dx / d * nd, y = cy + dy / d * nd, a = 0.5 + 0.5 * k;
      ctx.fillStyle = `rgba(238,242,255,${a})`; ctx.beginPath(); ctx.arc(x, y, 1 + s.z * 1.4, 0, 6.28); ctx.fill();
      // mirror image on the far side, the signature of lensing
      ctx.fillStyle = `rgba(95,227,255,${0.35 * k})`; ctx.beginPath(); ctx.arc(cx - dx / d * (R * 1.25), cy - dy / d * (R * 1.25), 0.8 + s.z, 0, 6.28); ctx.fill();
    }
    // accretion disk: hot inner ring, rotating arcs, doppler-bright on one side
    ctx.save(); ctx.translate(cx, cy);
    for (let i = 0; i < 5; i++) {
      const rr = R * (0.95 + i * 0.22), spin = t * (2.4 - i * 0.3) * (i % 2 ? -1 : 1) + i;
      const grad = ctx.createLinearGradient(-rr, 0, rr, 0);
      grad.addColorStop(0, 'rgba(95,227,255,0)'); grad.addColorStop(0.35, `rgba(255,236,190,${0.95 * k})`); grad.addColorStop(0.6, `rgba(255,170,90,${0.7 * k})`); grad.addColorStop(1, 'rgba(255,79,139,0)');
      ctx.strokeStyle = grad; ctx.lineWidth = (9 - i) * (0.6 + 0.4 * k); ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 16 * k;
      ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * (0.22 + i * 0.04), spin, 0, 6.28); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // photon ring
    ctx.strokeStyle = `rgba(255,244,214,${0.9 * k})`; ctx.lineWidth = 2.5; ctx.shadowColor = '#fff2c8'; ctx.shadowBlur = 22 * k;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, 6.28); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.restore();
    // cells spiral in
    for (let i = 0; i < 81; i++) {
      const c = w.cells[i], kk = Math.max(0, Math.min(1, (k - c.d * 0.5) / 0.6)), e = kk * kk;
      const r = c.r * (1 - e), ang = c.ang + e * 5.2;
      const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
      if (r < 6) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2); ctx.scale(1 - e * 0.5, 1 + e * 1.6);
      ctx.globalAlpha = 1 - e * 0.85; ctx.fillStyle = e > 0.5 ? '#ffd27a' : (G.puzzle[i] ? P.given : P.entered); ctx.font = `600 ${layout.cell * 0.56 * (1 - e * 0.5)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(G.solution[i], 0, 0); ctx.restore();
    }
    ctx.globalAlpha = 1;
    // event horizon
    ctx.save(); ctx.translate(cx, cy);
    const hg = ctx.createRadialGradient(0, 0, R * 0.55, 0, 0, R * 1.1); hg.addColorStop(0, '#000'); hg.addColorStop(0.7, '#000'); hg.addColorStop(0.85, `rgba(255,220,140,${0.9 * k})`); hg.addColorStop(1, 'rgba(95,227,255,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R * 1.1, 0, 6.28); ctx.fill(); ctx.restore();
    if (k >= 1) { w.phase = 'flash'; w.t = 0; SFX.win(); }
  } else if (w.phase === 'flash') {
    const k = Math.min(1, w.t / (0.5 * T)); ctx.fillStyle = `rgba(255,255,255,${1 - k})`; ctx.fillRect(0, 0, W, H);
    shake = 0; if (k >= 1) { w.phase = 'reveal'; w.t = 0; }
  }
  if (w.phase === 'reveal' || w.phase === 'flash') {
    let k = w.phase === 'reveal' ? Math.min(1, w.t / (0.8 * T)) : 0;
    const kb = w.ending ? Math.min(1, w.t / 0.5) : k;                         // score + buttons: visible from the first moment of an ending
    if (w.ending) { const tk = Math.min(1, Math.max(0, (w.t - 4.4) / 1.1)); k = tk * tk * (3 - 2 * tk); }   // facts fade in as the ending settles
    const by = H - layout.safeB - 112, bw = Math.min(360, W - 48), scoreTop = by - (oneMode ? 114 : 92);
    if (w.ending) {
      ctx.fillStyle = P.bg; ctx.globalAlpha = (endingImg() ? 0.6 : 0.5) * k; roundRect(16, layout.safeT + 52, W - 32, scoreTop - layout.safeT - 62, 16); ctx.fill();
      ctx.globalAlpha = 0.58 * kb; roundRect(16, scoreTop, W - 32, by + 106 - scoreTop, 16); ctx.fill(); ctx.globalAlpha = 1;
    }
    // Small screens: shrink the constellation (then the text) so the facts never run into the score.
    const hole = HOLES[G.abbr], holeText = hole ? `That was no ordinary collapse. ${hole[0]} is real, and it is here — ${hole[1]}.` : '';
    const countLines = (text, maxW) => { let n = 1, line = ''; for (const wd of text.split(' ')) { const test = line ? line + ' ' + wd : wd; if (ctx.measureText(test).width > maxW && line) { n++; line = wd; } else line = test; } return n; };
    const avail = scoreTop - (layout.safeT + 60) - 6;
    let fpx = 15, flh = 22, textH = 0;
    for (;;) {
      ctx.font = `${fpx}px ${SERIF}`; textH = 24 + 24 + 30 + countLines(G.fact, W - 56) * flh + 20;
      if (hole) { ctx.font = `italic ${fpx - 1}px ${SERIF}`; textH += countLines(holeText, W - 60) * (flh - 2) + 4; }
      if (avail - textH >= 90 || fpx <= 11) break;
      fpx--; flh -= 2;
    }
    const sky = projectConst(G.abbr, Math.max(60, Math.min(W * 0.72, 300, avail - textH)), 0.08), ox = (W - sky.size) / 2, oy = layout.safeT + 60;
    // landscape phones: no room for the picture as well as the facts and score, so leave it out (it pushed the best-score lines behind the Next button)
    const showSky = !layout.wide || avail - textH >= 60;
    if (showSky) drawConstellation(sky, ox, oy, 1, k, !REDUCED);   // always the LEVEL's constellation
    ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    let y = showSky ? oy + sky.size + 24 : oy + 24;
    ctx.fillStyle = P.ink; ctx.font = `600 30px ${SERIF}`; ctx.fillText(G.name, W / 2, y); y += 24;
    ctx.fillStyle = P.gold; ctx.font = `italic 16px ${SERIF}`; ctx.fillText(G.meaning, W / 2, y); y += 30;
    ctx.fillStyle = P.ink; ctx.font = `${fpx}px ${SERIF}`; y = wrapText(G.fact, W / 2, y, W - 56, flh); y += 10;
    if (hole) {
      ctx.fillStyle = P.gold; ctx.font = `italic ${fpx - 1}px ${SERIF}`;
      y = wrapText(holeText, W / 2, y, W - 60, flh - 2); y += 4;
    }
    y += 10;
    ctx.globalAlpha = kb; if (w.ending) y = scoreTop + 22;
    ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`;
    ctx.fillText(`${fmt(G.score)} play  +  ${fmt(w.timeBonus)} speed${G.mistakes === 0 ? '  +  1,000 flawless' : ''}`, W / 2, y); y += 30;
    ctx.fillStyle = P.gold; ctx.font = `700 34px ${SANS}`; ctx.fillText(fmt(w.finalScore), W / 2, y); y += 18;
    ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; ctx.fillText(`${G.mode === 'story' ? 'best ' + fmt(progress.best[G.level]) : G.mode === 'daily' ? 'Daily \u00b7 ' + dateShort(G.date) : 'Free play \u00b7 ' + G.diff}  ·  ${Math.floor(G.elapsed / 60000)}m ${Math.floor(G.elapsed / 1000) % 60}s`, W / 2, y);
    { const bt = w.bestT; if (bt) { y += 16; ctx.fillStyle = w.newBestTime && w.prevTime ? P.gold : P.dim;
      ctx.fillText(`${w.newBestTime && w.prevTime ? 'New best time' : 'Best ' + w.tier + ' time'}  ·  ${Math.floor(bt / 60000)}m ${Math.floor(bt / 1000) % 60}s`, W / 2, y); } }
    ctx.globalAlpha = 1;
    // buttons
    w.buttons = [];
    REVIEW.maybe();
    if (SHARE.note && SHARE.noteT < 3) { SHARE.noteT += dt; ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(SHARE.note, W / 2, by + 118); }
    if (REVIEW.note && REVIEW.noteT < 6) { REVIEW.noteT += dt; ctx.fillStyle = P.dim; ctx.font = `11px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(REVIEW.note, W / 2, layout.H - layout.safeB - 6); }
    if (G.mode !== 'story') {
      const free = G.mode === 'free';
      button((W - bw) / 2, by, bw, 48, free ? `New ${G.diff} puzzle` : 'Daily calendar', true, kb); w.buttons.push({ x: (W - bw) / 2, y: by, w: bw, h: 48, act: free ? 'freenew' : 'dailyview' });
      const gw = (bw - 12) / 3, x0 = (W - bw) / 2;
      [['Share', 'share'], ['Stats', 'stats'], ['Home', 'title']].forEach(([lb, ac], i) => { button(x0 + i * (gw + 6), by + 58, gw, 40, lb, false, kb); w.buttons.push({ x: x0 + i * (gw + 6), y: by + 58, w: gw, h: 40, act: ac }); });
    }
    else if (oneMode) {
      ctx.globalAlpha = kb; ctx.fillStyle = P.gold; ctx.font = `italic 15px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('That was your one puzzle. Nice break.', W / 2, by - 16); ctx.globalAlpha = 1;
      button((W - bw) / 2, by, bw, 48, 'Done for now', true, kb); w.buttons.push({ x: (W - bw) / 2, y: by, w: bw, h: 48, act: 'donebreak' });
      button((W - bw) / 2, by + 58, bw / 2 - 5, 40, 'Share', false, kb); w.buttons.push({ x: (W - bw) / 2, y: by + 58, w: bw / 2 - 5, h: 40, act: 'share' });
      button((W - bw) / 2 + bw / 2 + 5, by + 58, bw / 2 - 5, 40, 'Star map', false, kb); w.buttons.push({ x: (W - bw) / 2 + bw / 2 + 5, y: by + 58, w: bw / 2 - 5, h: 40, act: 'map' });
    }
    else if (G.level < NLEVELS && !levelOpen(G.level + 1)) { button((W - bw) / 2, by, bw, 48, `${tierOf(G.level + 1)} levels: see unlock`, true, kb); w.buttons.push({ x: (W - bw) / 2, y: by, w: bw, h: 48, act: 'unlock', product: tierProduct(G.level + 1) }); }
    else if (G.level < NLEVELS) { button((W - bw) / 2, by, bw, 48, `Next: ${levelName(G.level + 1)}`, true, kb); w.buttons.push({ x: (W - bw) / 2, y: by, w: bw, h: 48, act: 'next' }); }
    else if (G.level === NLEVELS && argoUnlocked() && !progress.done[89]) { button((W - bw) / 2, by, bw, 48, 'A ship is waiting', true, kb); w.buttons.push({ x: (W - bw) / 2, y: by, w: bw, h: 48, act: 'argo' }); }
    if (!oneMode && G.mode === 'story') {
    { const gw = (bw - 12) / 3, x0 = (W - bw) / 2;
      [['Play again', 'again'], ['Share', 'share'], ['Star map', 'map']].forEach(([lb, ac], i) => { button(x0 + i * (gw + 6), by + 58, gw, 40, lb, false, kb); w.buttons.push({ x: x0 + i * (gw + 6), y: by + 58, w: gw, h: 40, act: ac }); }); }
    }
  }
}
function button(x, y, w, h, label, primary, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  if (!primary) { ctx.fillStyle = 'rgba(8,12,28,0.82)'; roundRect(x, y, w, h, 12); ctx.fill(); } // solid base: sky dots stay behind button words
  ctx.fillStyle = primary ? P.gold : 'rgba(238,242,255,0.07)'; roundRect(x, y, w, h, 12); ctx.fill();
  if (!primary) { ctx.strokeStyle = 'rgba(238,242,255,0.18)'; ctx.lineWidth = 1; roundRect(x, y, w, h, 12); ctx.stroke(); }
  ctx.fillStyle = primary ? P.bg : P.ink; let fs = primary ? 17 : 15; ctx.font = `600 ${fs}px ${SANS}`; while (fs > 11 && ctx.measureText(label).width > w - 20) { fs--; ctx.font = `600 ${fs}px ${SANS}`; } ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w / 2, y + h / 2 + 1); ctx.globalAlpha = 1;
}
function wrapText(text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const wd of words) { const test = line ? line + ' ' + wd : wd; if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = wd; } else line = test; }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}

// ---------------- title & map ----------------
let titleSky = null, mapScroll = 0, mapButtons = [];
// v1.2.12: the small round "?" in the top-left corner of every screen (puzzle too) opens Report a bug. Left-side header text sits HX px to its right.
const HX = 44;
let clockPausedAt = 0;
function clockPause() { if (!clockPausedAt && typeof G !== 'undefined' && G && view === 'play') clockPausedAt = mono(); }
function clockResume() { if (clockPausedAt) { if (G) G.started += mono() - clockPausedAt; clockPausedAt = 0; } }
function drawTitle(t) {
  const { W, H, safeB } = layout;
  // v1.2.7: the words under the constellation are placed from the top of the buttons, so they can never slide under them
  // (tall phones with a bottom bar cut off the meteor-shower line in 1.2.6). The constellation shrinks if room is short.
  const compact = H < 560; // landscape phones: Daily / Free play / Stats share one row with Sound and Boards
  const bw = compact ? Math.min(560, W - 48) : Math.min(320, W - 48), by = H - safeB - (compact ? 172 : 226); // v1.3: one more row (Daily, Free play, Stats)
  const sv = loadSave(), hasCont = !!(sv && levelOpen(sv.level));
  const btnTop = hasCont && !compact ? by - 58 : by; // landscape: Continue shares the row with Star map / One puzzle
  const sh = showerToday();
  const titleBot = H * 0.14 + 96 + 18;              // bottom of "Under the Stars"
  const lastY = btnTop - 22;                         // lowest text baseline: clear gap above the buttons
  const maxY1 = sh ? lastY - 22 : lastY;             // first text line may sit no lower than this
  let size = Math.min(W * 0.7, 300), oy = H * 0.30;
  if (oy + size + 30 > maxY1) { oy = Math.max(titleBot, maxY1 - 30 - size); size = Math.max(60, maxY1 - 30 - oy); }
  size = Math.round(size);
  if (!titleSky || titleSky._sz !== size) { titleSky = projectConst('Ori', size, 0.1); titleSky._sz = size; }
  const ox = (W - titleSky.size) / 2;
  // landscape phones: too little room between the title and the buttons, so leave Orion out instead of squeezing it under the words
  if (!backdropImg() && maxY1 - 30 - oy >= 60) drawConstellation(titleSky, ox, oy, (Math.sin(t * 0.6) + 1) / 2, 1, !REDUCED); // custom board art: show only the art
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.gold; ctx.font = `13px ${SANS}`; ctx.fillText('The Lucid Mind Collection', W / 2, H * 0.14);
  ctx.fillStyle = P.ink; ctx.font = `600 40px ${SERIF}`; ctx.fillText('Sudoku', W / 2, H * 0.14 + 52); ctx.fillText('Under the Stars', W / 2, H * 0.14 + 96);
  if (sh && !REDUCED) drawMeteors(t, sh);
  const y1 = Math.min(oy + titleSky.size + 30, maxY1), y2 = y1 + 22;
  // soft dark band behind the words so sky dots and meteors never cross the letters
  const tw = Math.min(W - 16, 340), bt = y1 - 20, bh = (sh ? y2 : y1) + 10 - bt;
  const bg = ctx.createLinearGradient(W / 2 - tw / 2, 0, W / 2 + tw / 2, 0);
  bg.addColorStop(0, 'rgba(6,10,24,0)'); bg.addColorStop(0.18, 'rgba(6,10,24,0.72)'); bg.addColorStop(0.82, 'rgba(6,10,24,0.72)'); bg.addColorStop(1, 'rgba(6,10,24,0)');
  ctx.fillStyle = bg; roundRect(W / 2 - tw / 2, bt, tw, bh, 12); ctx.fill();
  if (y1 - 14 < titleBot - 8) { /* no room (very short screen): skip the line rather than overlap the title */ } else if (breakDone) { ctx.fillStyle = P.gold; ctx.font = `italic 15px ${SERIF}`; ctx.fillText('Puzzle done. Back to your day.', W / 2, y1); }
  else { ctx.fillStyle = P.dim; ctx.font = `14px ${SANS}`; ctx.fillText('88 constellations. One puzzle each.', W / 2, y1); }
  if (sh) { ctx.fillStyle = P.gold; ctx.font = `italic 13px ${SERIF}`; ctx.fillText(`The ${sh.name} are falling tonight.`, W / 2, y2); }
  mapButtons = [];
  if (hasCont && compact) {
    const cw = Math.round(bw * 0.44), mw2 = Math.round((bw - cw - 20) * 0.55), ow2 = bw - cw - mw2 - 20, x0 = (W - bw) / 2;
    button(x0, by, cw, 50, `Continue ${levelName(sv.level)}`, true); mapButtons.push({ x: x0, y: by, w: cw, h: 50, act: 'continue' });
    button(x0 + cw + 10, by, mw2, 50, progress.unlocked > 1 ? 'Star map' : 'Begin', false); mapButtons.push({ x: x0 + cw + 10, y: by, w: mw2, h: 50, act: progress.unlocked > 1 ? 'map' : 'start' });
    button(x0 + cw + mw2 + 20, by, ow2, 50, 'One puzzle', false); mapButtons.push({ x: x0 + cw + mw2 + 20, y: by, w: ow2, h: 50, act: 'one' });
  } else {
  if (hasCont) { button((W - bw) / 2, by - 58, bw, 50, `Continue ${levelName(sv.level)}`, true); mapButtons.push({ x: (W - bw) / 2, y: by - 58, w: bw, h: 50, act: 'continue' }); }
  const mw = Math.round(bw * 0.56), ow = bw - mw - 10;
  button((W - bw) / 2, by, mw, 50, progress.unlocked > 1 ? 'Star map' : 'Begin with Orion', !sv); mapButtons.push({ x: (W - bw) / 2, y: by, w: mw, h: 50, act: progress.unlocked > 1 ? 'map' : 'start' });
  button((W - bw) / 2 + mw + 10, by, ow, 50, 'One puzzle', false); mapButtons.push({ x: (W - bw) / 2 + mw + 10, y: by, w: ow, h: 50, act: 'one' });
  }
  const row = (y, h, items) => { const n = items.length, gw = (bw - (n - 1) * 8) / n; items.forEach(([lb, ac], i) => { const x = (W - bw) / 2 + i * (gw + 8); button(x, y, gw, h, lb, false); mapButtons.push({ x, y, w: gw, h, act: ac }); }); };
  const sound = [progress.sound ? 'Sound on' : 'Sound off', 'sound'], boards = ['Boards', 'boards'], daily = ['Daily', 'dailyview'], free = ['Free play', 'freeview'], stats = ['Stats', 'stats'];
  let ly = by + 60;
  if (compact) { row(ly, 40, [daily, free, stats, sound, boards]); ly += 48; }
  else { row(ly, 44, [daily, free, stats]); ly += 54; row(ly, 40, [sound, boards]); ly += 48; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = P.gold; ctx.font = `italic 14px ${SERIF}`; ctx.fillText('Get the Large Print Sudoku book ↗', W / 2, ly + 20); mapButtons.push({ x: (W - Math.min(bw, 320)) / 2, y: ly, w: Math.min(bw, 320), h: 30, act: 'book' });
  ctx.fillStyle = 'rgba(238,242,255,0.55)'; ctx.font = `13px ${SANS}`; ctx.fillText('Report a bug', W / 2, ly + 48); mapButtons.push({ x: (W - 160) / 2, y: ly + 32, w: 160, h: 26, act: 'bug' });
}
function drawMap(t) {
  const { W, H, safeT, safeB } = layout;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.ink; ctx.font = `600 24px ${SERIF}`; ctx.fillText('Star map', 20 + HX, safeT + 40);
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`; const done = Object.keys(progress.done).length; ctx.fillText(`${done} of ${NLEVELS} constellations solved`, 20 + HX, safeT + 60);
  ctx.textAlign = 'right'; ctx.fillStyle = P.gold; ctx.fillText('Back', W - 20, safeT + 40);
  mapButtons = [{ x: W - 80, y: safeT + 14, w: 70, h: 37, act: 'title' }]; // Back and Boards tap zones touch but no longer overlap (were 6 px over each other)
  ctx.fillText('Boards', W - 20, safeT + 62); mapButtons.push({ x: W - 90, y: safeT + 51, w: 80, h: 26, act: 'boards' });
  const cols = W < 420 ? 3 : 4, cw = (W - 40 - (cols - 1) * 10) / cols, ch = cw * 0.92, top = safeT + 84;
  const argoRow = argoUnlocked() ? ch * 0.9 + 16 : 0;
  const maxScroll = Math.max(0, Math.ceil(NLEVELS / cols) * (ch + 10) + argoRow + top - H + safeB + 20);
  mapScroll = Math.max(0, Math.min(maxScroll, mapScroll));
  ctx.save(); ctx.beginPath(); ctx.rect(0, top - 4, W, H - top - safeB); ctx.clip();
  for (let l = 1; l <= NLEVELS; l++) {
    const r = (l - 1) / cols | 0, c = (l - 1) % cols, x = 20 + c * (cw + 10), y = top + r * (ch + 10) - mapScroll;
    if (y + ch < top - 10 || y > H) continue;
    const unlocked = levelOpen(l), solved = !!progress.done[l], ab = ORDER[l - 1], forSale = !tierOpen(l) && !solved;
    ctx.fillStyle = solved ? 'rgba(216,178,92,0.10)' : unlocked ? 'rgba(95,227,255,0.07)' : 'rgba(238,242,255,0.03)'; roundRect(x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = solved ? 'rgba(216,178,92,0.5)' : unlocked ? 'rgba(95,227,255,0.35)' : 'rgba(238,242,255,0.08)'; ctx.lineWidth = 1; roundRect(x, y, cw, ch, 12); ctx.stroke();
    const sk = mapSky(ab, cw * 0.62); drawConstellation(sk, x + (cw - sk.size) / 2, y + 6, solved ? 1 : 0, unlocked ? 1 : 0.3, false);
    ctx.textAlign = 'center'; ctx.fillStyle = unlocked ? P.ink : P.dim; ctx.font = `${cw < 100 ? 11 : 12}px ${SERIF}`; ctx.fillText(SKY.C[ab].name, x + cw / 2, y + ch - 20);
    ctx.fillStyle = P.dim; ctx.font = `10px ${SANS}`; ctx.fillText(unlocked ? (solved ? fmt(progress.best[l]) : tierOf(l)) : forSale ? (l === tierStart(l) ? `${tierOf(l)} · Unlock` : `${tierOf(l)} · Locked`) : 'Locked', x + cw / 2, y + ch - 7);
    if (forSale && l === tierStart(l)) { ctx.strokeStyle = P.gold; ctx.lineWidth = 1.2; roundRect(x, y, cw, ch, 12); ctx.stroke(); }
    if (unlocked) mapButtons.push({ x, y, w: cw, h: ch, act: 'level', level: l });
    else if (forSale) mapButtons.push({ x, y, w: cw, h: ch, act: 'unlock', product: tierProduct(l) });
  }
  // the ship, reassembled
  if (argoUnlocked()) {
    const rr = Math.ceil(NLEVELS / cols), y = top + rr * (ch + 10) - mapScroll, w = W - 40, h = ch * 0.9;
    ctx.fillStyle = 'rgba(216,178,92,0.12)'; roundRect(20, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(216,178,92,0.65)'; ctx.lineWidth = 1.4; roundRect(20, y, w, h, 12); ctx.stroke();
    const sk = mapSky('ARGO', h * 0.8); drawConstellation(sk, 20 + 12, y + h * 0.1, 1, 1, false);
    ctx.textAlign = 'left'; ctx.fillStyle = P.gold; ctx.font = `600 16px ${SERIF}`;
    ctx.fillText('Argo Navis', 20 + h * 0.8 + 28, y + h * 0.42);
    ctx.fillStyle = P.dim; ctx.font = `11px ${SANS}`;
    ctx.fillText('the ship, made whole again', 20 + h * 0.8 + 28, y + h * 0.42 + 17);
    ctx.fillText(progress.done[89] ? `best ${fmt(progress.best[89])}` : 'Legend  ·  24 clues', 20 + h * 0.8 + 28, y + h * 0.42 + 33);
    mapButtons.push({ x: 20, y, w, h, act: 'level', level: 89 });
  }
  ctx.restore();
}
// ---------------- boards & unlock screens ----------------
let shopBack = 'title', unlockFor = 'unlock_medium', unlockFrom = '';
function drawBoardPreview(b, x, y, size) {
  const t = Object.assign({}, BASE_P, b.t);
  ctx.save(); roundRect(x, y, size, size, 8); ctx.clip();
  ctx.fillStyle = t.bg; ctx.fillRect(x, y, size, size);
  const e = b.img ? ensureBackdrop(b.id, false) : null;
  if (e && e.small) { drawCover(e.small, 144, 256, x, y, size, size); ctx.fillStyle = t.bg; ctx.globalAlpha = 0.2; ctx.fillRect(x, y, size, size); ctx.globalAlpha = 1; }
  else {
    const g = ctx.createRadialGradient(x + size / 2, y + size * 0.3, 2, x + size / 2, y + size * 0.3, size);
    g.addColorStop(0, t.glow); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, size, size);
    if (t.glow2) { const g2 = ctx.createRadialGradient(x, y + size, 2, x, y + size, size * 0.9); g2.addColorStop(0, t.glow2); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(x, y, size, size); }
  }
  // the board's own look, frozen (skipped when its painted art is showing)
  if (e && e.small) {}
  else if (b.zodiac) {
    drawGlyphMark(b.glyph, x + size / 2, y + size / 2, size * 0.9, t.accRGB, 0.07);
    const sk = mapSky(b.abbr, Math.round(size * 1.05)); drawZodiacSky(sk, x + (size - sk.size) / 2, y + (size - sk.size) / 2, t.accRGB, 1, 0, false);
  } else if (b.fx === 'abyss') {
    ctx.strokeStyle = 'rgba(34,6,20,0.85)'; ctx.lineCap = 'round';
    ctx.lineWidth = size * 0.1; ctx.beginPath(); ctx.moveTo(x, y + size * 0.3); ctx.quadraticCurveTo(x + size * 0.3, y + size * 0.35, x + size * 0.34, y + size * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + size, y + size * 0.75); ctx.quadraticCurveTo(x + size * 0.7, y + size * 0.7, x + size * 0.64, y + size * 0.45); ctx.stroke();
    ctx.save(); ctx.translate(x + size * 0.82, y + size * 0.14); drawEye(0, 0, size * 0.07, 1, 0); ctx.restore();
    ctx.save(); ctx.translate(x + size * 0.16, y + size * 0.88); drawEye(0, 0, size * 0.06, 1, 0); ctx.restore();
  } else if (b.fx === 'blossom') {
    [[0.15, 0.2, 0.9], [0.8, 0.12, 2.4], [0.9, 0.62, 4], [0.2, 0.82, 5.5]].forEach((p, i) => petal(x + p[0] * size, y + p[1] * size, size * 0.06, p[2], PETAL_COL[i & 3], 0.7));
    spark(x + size * 0.5, y + size * 0.1, size * 0.05, 0.9, '#fff'); spark(x + size * 0.1, y + size * 0.55, size * 0.04, 0.8, '#ffe7a8'); ctx.globalAlpha = 1;
  }
  const pad = size * 0.08, gs = size - 2 * pad, c = gs / 9, gx = x + pad, gy = y + pad;
  if (b.img) { ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(gx, gy, gs, gs); }
  if (t.gridFill) { ctx.fillStyle = t.gridFill; ctx.fillRect(gx, gy, gs, gs); }
  ctx.fillStyle = t.sel; ctx.fillRect(gx + 4 * c, gy + 4 * c, c, c);
  for (let i = 0; i <= 9; i++) { const bold = i % 3 === 0; ctx.strokeStyle = bold ? t.gridBold : t.grid; ctx.lineWidth = bold ? 1.4 : 0.7; ctx.beginPath(); ctx.moveTo(gx, gy + i * c); ctx.lineTo(gx + gs, gy + i * c); ctx.moveTo(gx + i * c, gy); ctx.lineTo(gx + i * c, gy + gs); ctx.stroke(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 ${c * 0.62}px ${t.font || SANS}`;
  [[0, 0, 5, 1], [1, 3, 7, 1], [2, 7, 3, 0], [4, 4, 9, 0], [5, 1, 2, 1], [6, 6, 8, 1], [7, 2, 4, 0], [8, 8, 1, 1], [3, 5, 6, 1]].forEach(([r, cc, n, given]) => { ctx.fillStyle = given ? t.given : t.entered; ctx.fillText(n, gx + cc * c + c / 2, gy + r * c + c / 2 + 1); });
  if (b.fx === 'signal' && !(e && e.small)) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; for (let yy = y; yy < y + size; yy += 3) ctx.fillRect(x, yy, size, 1); ctx.fillStyle = 'rgba(255,60,90,0.35)'; ctx.fillRect(x + 2, y + size * 0.38, size * 0.5, 2); ctx.fillStyle = 'rgba(60,255,255,0.35)'; ctx.fillRect(x + size * 0.45, y + size * 0.38 + 2, size * 0.5, 2); }
  ctx.restore();
}
function shopHeader(title, sub) {
  const { W, safeT } = layout;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.ink; ctx.font = `600 24px ${SERIF}`; { const room = W - 20 - HX - 70; if (ctx.measureText(title).width > room) ctx.font = `600 ${Math.max(15, Math.floor(24 * room / ctx.measureText(title).width))}px ${SERIF}`; } ctx.fillText(title, 20 + HX, safeT + 40);
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`; { const room = W - 20 - HX - 8; if (ctx.measureText(sub).width > room) ctx.font = `${Math.max(10, Math.floor(13 * room / ctx.measureText(sub).width))}px ${SANS}`; } ctx.fillText(sub, 20 + HX, safeT + 60);
  ctx.textAlign = 'right'; ctx.fillStyle = P.gold; ctx.font = `13px ${SANS}`; ctx.fillText('Back', W - 20, safeT + 40);
  mapButtons = [{ x: W - 80, y: safeT + 16, w: 70, h: 36, act: 'back' }];
}
// Boards screen: a scrollable list in sections. Rows are laid out each frame from this small table.
let boardScroll = 0;
const SECTIONS = [['free', 'Free'], ['original', 'Originals'], ['zodiac', 'Zodiac'], ['special', 'Special']];
function drawBoards(t) {
  const { W, H, safeT, safeB } = layout;
  shopHeader('Boards', 'Choose how your puzzle looks.');
  const top = safeT + 76, bottom = H - safeB - 64, cw = Math.min(W - 32, 520), x = (W - cw) / 2, rowH = 76, secH = 34, packH = 66;
  let total = 0; for (const [g] of SECTIONS) { total += secH; total += BOARDS.filter(b => b.group === g).length * (rowH + 8); if (g === 'zodiac') total += packH + 8; }
  boardScroll = Math.max(0, Math.min(Math.max(0, total - (bottom - top) + 6), boardScroll));
  const bar = mapButtons; // keep Back
  ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, bottom - top); ctx.clip();
  let y = top - boardScroll;
  const vis = (yy, hh) => yy + hh > top - 4 && yy < bottom + 4;
  const tap = (yy, hh, o) => { const y0 = Math.max(yy, top), y1 = Math.min(yy + hh, bottom); if (y1 - y0 > 4) bar.push(Object.assign({ x, y: y0, w: cw, h: y1 - y0 }, o)); };
  for (const [g, label] of SECTIONS) {
    if (vis(y, secH)) {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = P.gold; ctx.font = `600 13px ${SANS}`; ctx.fillText(label.toUpperCase(), x + 4, y + 22);
      ctx.strokeStyle = 'rgba(216,178,92,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 14 + ctx.measureText(label.toUpperCase()).width + 8, y + 18); ctx.lineTo(x + cw, y + 18); ctx.stroke();
    }
    y += secH;
    if (g === 'zodiac') {
      if (vis(y, packH)) {
        const own = has('bundle_zodiac');
        ctx.fillStyle = 'rgba(216,178,92,0.09)'; roundRect(x, y, cw, packH, 12); ctx.fill(); ctx.strokeStyle = 'rgba(216,178,92,0.55)'; ctx.lineWidth = 1; roundRect(x, y, cw, packH, 12); ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = P.ink; ctx.font = `600 17px ${SERIF}`; ctx.fillText('Zodiac pack, all 12', x + 14, y + 27);
        ctx.fillStyle = P.gold; ctx.font = `14px ${SERIF}`; let gxx = x + 14; ZODIAC.forEach(z => { ctx.fillText(z[3] + VS, gxx, y + 51); gxx += 18; });
        ctx.textAlign = 'right'; ctx.fillStyle = own ? P.gold : P.ink; ctx.font = `600 14px ${SANS}`; ctx.fillText(own ? 'Owned' : SHOP.priceOf('bundle_zodiac') + ' · one-time', x + cw - 14, y + 27);
        ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; ctx.fillText(own ? 'Every sign unlocked' : 'Every sign, one price', x + cw - 14, y + 48);
      }
      if (!has('bundle_zodiac')) tap(y, packH, { act: 'unlock', product: 'bundle_zodiac' });
      y += packH + 8;
    }
    for (const b of BOARDS) {
      if (b.group !== g) continue;
      if (vis(y, rowH)) {
        const inUse = curBoard.id === b.id, mine = !b.product || has(b.product);
        ctx.fillStyle = inUse ? 'rgba(216,178,92,0.10)' : 'rgba(238,242,255,0.05)'; roundRect(x, y, cw, rowH, 12); ctx.fill();
        ctx.strokeStyle = inUse ? P.gold : 'rgba(238,242,255,0.14)'; ctx.lineWidth = 1; roundRect(x, y, cw, rowH, 12); ctx.stroke();
        const ps = rowH - 16; drawBoardPreview(b, x + 8, y + 8, ps);
        const tx = x + ps + 22, rw = 92;
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = `600 17px ${SERIF}`;
        let nx = tx;
        if (b.glyph) { ctx.fillStyle = P.gold; ctx.font = `600 16px "Noto Sans Symbols", "Noto Sans Symbols 2", "Segoe UI Symbol", "DejaVu Sans", ${SERIF}`; ctx.fillText(b.glyph, nx, y + 31); nx += 22; ctx.font = `600 17px ${SERIF}`; }
        ctx.fillStyle = P.ink; fitText(b.name, nx, y + 31, cw - (nx - x) - rw - 12);
        ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; fitText(b.blurb, tx, y + 52, cw - (tx - x) - 84);
        const label = inUse ? 'In use' : mine ? 'Use' : SHOP.priceOf(b.product);
        ctx.textAlign = 'right'; ctx.fillStyle = inUse ? P.gold : mine ? P.cyan : P.ink; ctx.font = `600 13px ${SANS}`; ctx.fillText(label, x + cw - 14, y + 30);
        if (!mine) { ctx.fillStyle = P.dim; ctx.font = `11px ${SANS}`; ctx.fillText('one-time', x + cw - 14, y + 48); }
      }
      const inUse2 = curBoard.id === b.id, mine2 = !b.product || has(b.product);
      if (!inUse2) tap(y, rowH, mine2 ? { act: 'useboard', board: b.id } : { act: 'buy', product: b.product });
      y += rowH + 8;
    }
  }
  ctx.restore();
  // scroll hint bar
  if (total > bottom - top) { const th = Math.max(24, (bottom - top) * (bottom - top) / total), ty = top + (bottom - top - th) * (boardScroll / Math.max(1, total - (bottom - top))); ctx.fillStyle = 'rgba(238,242,255,0.18)'; roundRect(W - 5, ty, 3, th, 1.5); ctx.fill(); }
  const bw = Math.min(360, W - 48), hw = bw / 2 - 5, by = H - safeB - 56;
  button((W - bw) / 2, by, hw, 40, SHOP.busy ? 'Working…' : 'Restore purchases', false); mapButtons.push({ x: (W - bw) / 2, y: by, w: hw, h: 40, act: 'restore' });
  if (!has('bundle_everything')) { button((W - bw) / 2 + hw + 10, by, hw, 40, `Everything ${SHOP.priceOf('bundle_everything')}`, false); mapButtons.push({ x: (W - bw) / 2 + hw + 10, y: by, w: hw, h: 40, act: 'unlock', product: 'bundle_everything' }); }
}
// Centered text that shrinks its font (down to 10px) instead of running off narrow screens.
function fitText(s, x, y, maxW) { let m = /(\d+)px/.exec(ctx.font), px = m ? +m[1] : 14; while (px > 10 && ctx.measureText(s).width > maxW) { px--; ctx.font = ctx.font.replace(/\d+px/, px + "px"); } ctx.fillText(s, x, y); }
function drawUnlock(t) {
  const { W, H, safeT, safeB } = layout;
  const id = unlockFor, pr = PRODUCTS[id];
  shopHeader(pr.name, 'One-time purchase. No ads, no subscription.');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let y = safeT + 120;
  if (id === 'unlock_medium' || id === 'unlock_hard') {
    const from = id === 'unlock_medium' ? 31 : 61, to = id === 'unlock_medium' ? 60 : NLEVELS;
    // the picture only gets the room left above the buy button (landscape phones had it, and the text, behind the buttons)
    const room = Math.min(W * 0.5, 180, H - safeB - 210 - y - 72 - (SHOP.checked && !SHOP.available ? 20 : 0));
    if (room >= 60) { const sk = mapSky(ORDER[from - 1], room); drawConstellation(sk, (W - sk.size) / 2, y - 20, 0.5, 1, !REDUCED); y += sk.size + 6; } else y += 4;
    ctx.fillStyle = P.ink; ctx.font = `600 18px ${SERIF}`; fitText(`${to - from + 1} more constellations, ${from} to ${to}`, W / 2, y, W - 24); y += 24;
    ctx.fillStyle = P.dim; ctx.font = `14px ${SANS}`; fitText(`${cluesOf(from)} down to ${cluesOf(to)} clues. Played in order, one after another.`, W / 2, y, W - 24); y += 22;
  } else if (id === 'bundle_zodiac') {
    ctx.fillStyle = P.gold; ctx.font = `30px "Noto Sans Symbols", "Noto Sans Symbols 2", "Segoe UI Symbol", "DejaVu Sans", ${SERIF}`;
    // short screens (landscape phones): one row of 12 signs, so the text above the buy button is not hidden behind it
    if (H - safeB - 210 - y < 166) { y -= 24; const gw = Math.min(44, (W - 40) / 12); ZODIAC.forEach((z, k) => ctx.fillText(z[3] + VS, W / 2 - 5.5 * gw + k * gw, y + 6)); y += 40; }
    else { const gw = Math.min(46, (W - 40) / 6); ZODIAC.forEach((z, k) => ctx.fillText(z[3] + VS, W / 2 - 2.5 * gw + (k % 6) * gw, y + 6 + (k / 6 | 0) * 46)); y += 100; }
    ctx.fillStyle = P.ink; ctx.font = `600 18px ${SERIF}`; fitText('All 12 zodiac boards, one price', W / 2, y, W - 24); y += 24;
    ctx.fillStyle = P.dim; ctx.font = `14px ${SANS}`; fitText('Each sign draws its real constellation behind the grid.', W / 2, y, W - 24); y += 22;
  } else {
    ctx.fillStyle = P.ink; ctx.font = `600 18px ${SERIF}`; fitText('Medium + Hard levels and the 3 original boards', W / 2, y, W - 24); y += 24;
    ctx.fillStyle = P.dim; ctx.font = `14px ${SANS}`; const evDesc = 'Aurora, Nebula and Observatory. Anything you already own stays yours.';
    // too long for one line on small phones: two readable lines instead of shrinking to tiny print
    if (ctx.measureText(evDesc).width <= W - 24) { ctx.fillText(evDesc, W / 2, y); y += 22; } else { ctx.font = `13px ${SANS}`; y = wrapText(evDesc, W / 2, y, W - 32, 17) + 5; }
  }
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`; fitText('Easy levels 1 to 30 are free forever.', W / 2, y, W - 24); y += 20;
  if (SHOP.checked && !SHOP.available) { ctx.fillStyle = P.gold; fitText((IOS ? 'The App Store' : 'The Play Store') + ' is not available on this device right now.', W / 2, y, W - 24); }
  const bw = Math.min(360, W - 48), x0 = (W - bw) / 2; let by = H - safeB - 200;
  if (has(id)) {
    const lv = id === 'unlock_hard' ? 61 : 31;
    if (id === 'bundle_zodiac') { button(x0, by, bw, 50, 'Choose a board', true); mapButtons.push({ x: x0, y: by, w: bw, h: 50, act: 'boards' }); }
    else if (id !== 'bundle_everything') { button(x0, by, bw, 50, `Play ${levelName(lv)}`, true); mapButtons.push({ x: x0, y: by, w: bw, h: 50, act: 'level', level: lv }); }
    else { button(x0, by, bw, 50, 'Choose a board', true); mapButtons.push({ x: x0, y: by, w: bw, h: 50, act: 'boards' }); }
  } else {
    button(x0, by, bw, 50, SHOP.busy ? 'Working…' : `Unlock ${pr.short} · ${SHOP.priceOf(id)} once`, true); mapButtons.push({ x: x0, y: by, w: bw, h: 50, act: 'buy', product: id });
    if ((id === 'unlock_medium' || id === 'unlock_hard') && !has('bundle_everything')) { by += 60; button(x0, by, bw, 42, `Or everything · ${SHOP.priceOf('bundle_everything')} once`, false); mapButtons.push({ x: x0, y: by, w: bw, h: 42, act: 'unlock', product: 'bundle_everything' }); }
  }
  by = H - safeB - 76; const hw = bw / 2 - 5;
  button(x0, by, hw, 40, 'Restore purchases', false); mapButtons.push({ x: x0, y: by, w: hw, h: 40, act: 'restore' });
  button(x0 + hw + 10, by, hw, 40, 'Not now', false); mapButtons.push({ x: x0 + hw + 10, y: by, w: hw, h: 40, act: 'back' });
}
function drawShopMsg(dt) {
  SHOP.msgT += dt; if (SHOP.msgT > 6) { SHOP.msg = ''; return; }
  const { W, H, safeB } = layout;
  ctx.globalAlpha = Math.min(1, (6 - SHOP.msgT) / 0.5);
  // long messages wrap onto more lines inside the box (1.2.9 ran them off both screen edges on normal phones)
  ctx.font = `13px ${SANS}`; const lines = []; let cur = '';
  for (const w of String(SHOP.msg).split(' ')) { const tt = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(tt).width > W - 56) { lines.push(cur); cur = w; } else cur = tt; }
  if (cur) lines.push(cur);
  const bh = 23 + lines.length * 17;
  // unlock screen: if the box would cover the buy button (or the 'Or everything' button), sit above the buy button instead
  const orEv = view === 'unlock' && (unlockFor === 'unlock_medium' || unlockFor === 'unlock_hard') && !has(unlockFor) && !has('bundle_everything');
  const by = view === 'unlock' && (orEv || H - safeB - 88 - bh < H - safeB - 144) ? H - safeB - 210 - bh : H - safeB - 88 - bh;
  ctx.fillStyle = 'rgba(7,13,25,0.92)'; roundRect(16, by, W - 32, bh, 10); ctx.fill();
  ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach((l, k) => ctx.fillText(l, W / 2, by + 20 + k * 17));
  ctx.globalAlpha = 1;
}
const skyCache = {};
function mapSky(ab, size) { const k = ab + '|' + Math.round(size); if (!skyCache[k]) { const s = projectConst(ab, size, 0.12); s.bg = []; skyCache[k] = s; } return skyCache[k]; }

// ================= BOARD ENGINE =================
// A board = palette + optional backdrop image (www/boards/<id>.webp) + optional animated effect.
// Everything is allocation-free per frame: arrays and gradients are built in fxInit() (on resize / board change).
const BD = {}; // id -> { state:0 none|1 loading|2 ready|-1 missing, img, small }
function ensureBackdrop(id, keepFull) {
  const b = themeOf(id); if (!b.img) return null;
  let e = BD[id];
  if (!e) e = BD[id] = { state: 0, img: null, small: null };
  if (e.state === 2 && keepFull && !e.img) e.state = 0; // full copy was dropped; fetch again
  if (e.state === 0) {
    e.state = 1;
    const im = new Image();
    im.onload = () => {
      try {
        const sm = document.createElement('canvas'); sm.width = 144; sm.height = 256;
        sm.getContext('2d').drawImage(im, 0, 0, 144, 256); e.small = sm;
      } catch (err) {}
      e.state = 2; e.img = (curBoard && curBoard.id === id) ? im : null; // keep the big decode only for the board in use
      if (e.img && id === curBoard.id) fxInit();
    };
    im.onerror = () => { e.state = -1; };
    im.src = 'boards/' + id + '.webp';
  }
  return e;
}
// Painted ending (www/boards/end_<id>.webp): loaded early so it never pops in; only the current board's big decode is kept. Missing file = no painting.
const ED = {}; // id -> { state:0|1|2|-1, img }
function ensureEnding(id) {
  for (const k in ED) if (k !== id && ED[k].img) { ED[k].img = null; if (ED[k].state === 2) ED[k].state = 0; }
  const b = themeOf(id); if (!b.img) return;
  let e = ED[id]; if (!e) e = ED[id] = { state: 0, img: null };
  if (e.state === 0) {
    e.state = 1; const im = new Image();
    im.onload = () => { e.state = 2; e.img = (curBoard && curBoard.id === id) ? im : null; if (!e.img) e.state = 0; };
    im.onerror = () => { e.state = -1; };
    im.src = 'boards/end_' + id + '.webp';
  }
}
function endingImg() { const e = ED[curBoard.id]; return e && e.state === 2 && e.img ? e.img : null; }
function backdropImg() { const e = curBoard.img && BD[curBoard.id]; return e && e.state === 2 && e.img ? e.img : null; }

const FX = { n: 0, px: null, py: null, pv: null, pp: null, ps: null, pr: null, g: {}, sky: null, tmpR: null, tmpC: null, gl: { next: 5, until: 0, dx: 0, sl: [0, 0, 0, 0, 0, 0, 0, 0, 0] }, scan: null };
function fxInit() {
  const { W, H, gx, gy, gs } = layout; if (!W || !gs) return;
  const b = curBoard, r = S.rng(11);
  const n = b.fx === 'blossom' ? 26 : b.fx === 'abyss' ? 0 : b.fx === 'signal' ? 0 : b.zodiac ? 30 : 0;
  FX.n = n; FX.px = new Float32Array(n); FX.py = new Float32Array(n); FX.pv = new Float32Array(n); FX.pp = new Float32Array(n); FX.ps = new Float32Array(n); FX.pr = new Float32Array(n);
  for (let i = 0; i < n; i++) { FX.px[i] = r() * W; FX.py[i] = r() * H; FX.pv[i] = 0.5 + r(); FX.pp[i] = r() * 6.28; FX.ps[i] = 0.5 + r(); FX.pr[i] = r() * 6.28; }
  // cached gradients (built once, not per frame)
  const g = FX.g = {};
  const band = ctx.createLinearGradient(0, gy - 26, 0, gy + gs + 26);
  band.addColorStop(0, 'rgba(0,0,0,0)'); band.addColorStop(0.1, 'rgba(0,0,0,0.5)'); band.addColorStop(0.9, 'rgba(0,0,0,0.5)'); band.addColorStop(1, 'rgba(0,0,0,0)');
  g.band = band;
  const bot = ctx.createLinearGradient(0, gy + gs + 10, 0, H); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(0.35, 'rgba(0,0,0,0.4)'); bot.addColorStop(1, 'rgba(0,0,0,0.55)'); g.bot = bot;
  const top = ctx.createLinearGradient(0, 0, 0, layout.header + 20); top.addColorStop(0, 'rgba(0,0,0,0.5)'); top.addColorStop(1, 'rgba(0,0,0,0)'); g.top = top;
  if (b.zodiac) {
    const sz = Math.min(W * 1.02, gs * 1.12);
    FX.sky = projectConst(b.abbr, sz, 0.07); FX.skyX = W / 2 - sz / 2; FX.skyY = gy + gs / 2 - sz / 2;
  } else FX.sky = null;
  if (b.fx === 'abyss') {
    const p = ctx.createRadialGradient(W / 2, H * 0.62, 10, W / 2, H * 0.62, H * 0.75);
    p.addColorStop(0, 'rgba(190,20,40,1)'); p.addColorStop(1, 'rgba(190,20,40,0)'); g.pulse = p;
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.65)'); g.vig = v;
  }
  if (b.fx === 'signal') {
    const c = document.createElement('canvas'); c.width = 1; c.height = 3; const x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.30)'; x.fillRect(0, 0, 1, 1);
    const sc = document.createElement('canvas'); sc.width = Math.ceil(W); sc.height = Math.ceil(H); const sx = sc.getContext('2d'); sx.fillStyle = sx.createPattern(c, 'repeat'); sx.fillRect(0, 0, sc.width, sc.height); FX.scan = sc;
    const rb = ctx.createLinearGradient(0, 0, 0, 90); rb.addColorStop(0, 'rgba(90,255,210,0)'); rb.addColorStop(0.5, 'rgba(90,255,210,0.08)'); rb.addColorStop(1, 'rgba(90,255,210,0)'); g.roll = rb;
    const hw = Math.max(1, Math.round(W / 2)), hh = Math.max(1, Math.round(H / 2));
    if (!FX.tmpR) { FX.tmpR = document.createElement('canvas'); FX.tmpC = document.createElement('canvas'); }
    FX.tmpR.width = FX.tmpC.width = hw; FX.tmpR.height = FX.tmpC.height = hh;
  }
}
// Draw a backdrop image "cover" style into the box x,y,w,h from an Image or canvas.
function drawCover(im, iw, ih, x, y, w, h) {
  const sc = Math.max(w / iw, h / ih), sw = w / sc, sh = h / sc;
  ctx.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
// The zodiac constellation, drawn large and softly glowing. acc = [r,g,b].
function drawZodiacSky(sky, ox, oy, acc, alpha, t, tw) {
  ctx.save(); ctx.translate(ox, oy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); for (const e of sky.edges) { ctx.moveTo(e[0][0], e[0][1]); ctx.lineTo(e[1][0], e[1][1]); }
  ctx.strokeStyle = rgba(acc, 0.08 * alpha); ctx.lineWidth = Math.max(5, sky.size / 40); ctx.stroke();
  ctx.strokeStyle = rgba(acc, 0.42 * alpha); ctx.lineWidth = Math.max(1, sky.size / 190); ctx.stroke();
  const vs = sky.verts, base = Math.max(1.4, sky.size / 90);
  for (let i = 0; i < vs.length; i++) {
    const k = tw ? 0.62 + 0.38 * Math.sin(t * 0.9 + i * 1.7) : 0.85, v = vs[i];
    ctx.fillStyle = rgba(acc, 0.10 * k * alpha); ctx.beginPath(); ctx.arc(v[0], v[1], base * 4.2, 0, 6.28); ctx.fill();
    ctx.fillStyle = rgba(acc, 0.95 * k * alpha); ctx.beginPath(); ctx.arc(v[0], v[1], base * (0.9 + 0.35 * k), 0, 6.28); ctx.fill();
  }
  if (sky.bg) for (const b of sky.bg) { ctx.fillStyle = `rgba(238,242,255,${0.10 + (6.2 - b[2]) * 0.05})`; ctx.beginPath(); ctx.arc(b[0], b[1], 0.8, 0, 6.28); ctx.fill(); }
  ctx.restore();
}
function drawGlyphMark(glyph, cx, cy, px, acc, alpha) {
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = rgba(acc, alpha);
  ctx.font = `400 ${px}px "Noto Sans Symbols", "Noto Sans Symbols 2", "Segoe UI Symbol", "DejaVu Sans", ${SANS}`; ctx.fillText(glyph, cx, cy); ctx.restore();
}
function spark(x, y, r, a, col) { // four-point star
  ctx.fillStyle = col; ctx.globalAlpha = a; ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.18, y - r * 0.18); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.18, y + r * 0.18);
  ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.18, y + r * 0.18); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.18, y - r * 0.18); ctx.closePath(); ctx.fill();
}
function petal(x, y, s, rot, col, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(0, -s); ctx.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.7, s * 0.6, 0, s); ctx.bezierCurveTo(-s * 0.7, s * 0.6, -s * 0.9, -s * 0.5, 0, -s); ctx.fill(); ctx.restore();
}
function heart(x, y, s, a, col) {
  ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.35); ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.6, y - s * 0.1, x, y + s * 0.9); ctx.fill();
}
const PETAL_COL = ['#ffc4da', '#ffd9e6', '#f8a8c8', '#fff0f5'];
const ABYSS_T = [ // tendrils: root x,y (fraction of W,H), angle, length (fraction of W), thickness, sway phase
  [0, 0.26, 0.15, 0.30, 15, 0.3], [0, 0.62, -0.25, 0.34, 17, 1.7], [1, 0.40, Math.PI - 0.2, 0.32, 16, 2.4], [1, 0.78, Math.PI + 0.3, 0.36, 18, 4.0],
  [0.22, 1, -1.2, 0.30, 15, 5.1], [0.82, 1, -1.9, 0.28, 14, 0.9], [0.5, 1.02, -1.57, 0.2, 12, 3.3]];
const ABYSS_E = [[0.12, 0, 7, 11, 0], [0.88, 0, 6, 13, 3.1], [0.05, 0.965, 10, 9, 6.0], [0.95, 0.965, 9, 14, 1.4], [0.3, 0, 3.5, 8, 4.4]];
function eyeOpen(t, per, off) { const ph = (t + off) % per; return ph < 0.3 ? 1 - Math.sin(ph / 0.3 * Math.PI) : 1; }
function drawEye(x, y, rr, o, t) {
  if (o < 0.04) return;
  ctx.globalAlpha = 0.07; ctx.fillStyle = '#9be35a'; ctx.beginPath(); ctx.arc(x, y, rr * 1.9, 0, 6.28); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.fillStyle = '#c8e86a'; ctx.beginPath();
  ctx.moveTo(x - rr * 1.5, y); ctx.quadraticCurveTo(x, y - rr * 1.6 * o, x + rr * 1.5, y); ctx.quadraticCurveTo(x, y + rr * 1.6 * o, x - rr * 1.5, y); ctx.fill();
  ctx.fillStyle = '#7a0a1c'; ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 0.3 + x) * rr * 0.25, y, rr * 0.28, rr * 0.9 * o, 0, 0, 6.28); ctx.fill();
  ctx.globalAlpha = 1;
}
function drawTendril(x0, y0, a0, len, th, ph, t, N) {
  let x = x0, y = y0; const step = len / N;
  ctx.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const k = i / N, a = a0 + Math.sin(t * 0.5 + ph + i * 0.45) * 0.5 * k + Math.sin(t * 0.23 + ph * 2) * 0.25 * k;
    const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
    ctx.lineWidth = Math.max(1.2, th * (1 - k) * (1 - k * 0.3)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
    x = nx; y = ny;
  }
}
function glitchBackdrop(t) {
  const { W, H } = layout, gl = FX.gl;
  if (t < gl.until) {
    const hw = FX.tmpR.width, hh = FX.tmpR.height, a = FX.tmpR.getContext('2d'), c = FX.tmpC.getContext('2d');
    a.globalCompositeOperation = 'source-over'; c.globalCompositeOperation = 'source-over';
    a.drawImage(canvas, 0, 0, hw, hh); a.globalCompositeOperation = 'multiply'; a.fillStyle = '#ff0000'; a.fillRect(0, 0, hw, hh);
    c.drawImage(canvas, 0, 0, hw, hh); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#00ffff'; c.fillRect(0, 0, hw, hh);
    ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(FX.tmpR, -gl.dx, 0, W, H); ctx.drawImage(FX.tmpC, gl.dx, 0, W, H);
    for (let k = 0; k < 3; k++) {
      const y = gl.sl[k * 3] * H, h = gl.sl[k * 3 + 1] * H * 0.07 + 6, off = gl.sl[k * 3 + 2] * W * 0.16, sy = y / H * hh, sh = h / H * hh;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, y, W, h); ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(FX.tmpR, 0, sy, FX.tmpR.width, sh, off - gl.dx, y, W, h); ctx.drawImage(FX.tmpC, 0, sy, FX.tmpC.width, sh, off + gl.dx, y, W, h);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(80,255,220,0.10)'; ctx.fillRect(0, gl.sl[0] * H, W, 2);
    ctx.restore();
  } else if (t >= gl.next) {
    const rr = Math.random; gl.until = t + 0.14 + rr() * 0.16; gl.next = gl.until + 3.5 + rr() * 6; gl.dx = 3 + rr() * 6;
    for (let i = 0; i < 9; i += 3) { gl.sl[i] = 0.08 + rr() * 0.8; gl.sl[i + 1] = rr(); gl.sl[i + 2] = rr() * 2 - 1; }
  }
}
// Behind the grid: backdrop treatment + the board's moving scene.
function drawBoardFxBack(dt, t) {
  const b = curBoard; if (!b.fx) return;
  const { W, H, gx, gy, gs } = layout, d = REDUCED ? 0 : dt, tt = REDUCED ? 0 : t, acc = P.accRGB || [255, 255, 255];
  if (backdropImg() && FX.g.band) {
    ctx.fillStyle = FX.g.band; ctx.fillRect(0, gy - 26, W, gs + 52);
    ctx.fillStyle = FX.g.bot; ctx.fillRect(0, gy + gs + 10, W, H - gy - gs - 10); ctx.fillStyle = FX.g.top; ctx.fillRect(0, 0, W, layout.header + 20);
  }
  if (backdropImg()) return; // painted art loaded: show only the board's own background (no overlay effects)
  if (b.zodiac) {
    if (!FX.sky) fxInit();
    drawGlyphMark(b.glyph, W / 2, gy + gs * 0.5, gs * 0.95, acc, 0.055);
    drawZodiacSky(FX.sky, FX.skyX, FX.skyY, acc, 1, tt, !REDUCED);
    // ambient motes by element
    const el = b.fx, n = FX.n; ctx.fillStyle = P.acc;
    for (let i = 0; i < n; i++) {
      const s = FX.ps[i];
      if (el === 'fire') { FX.py[i] -= d * 26 * FX.pv[i]; FX.px[i] += Math.sin(tt * 1.3 + FX.pp[i]) * d * 14; if (FX.py[i] < -8) { FX.py[i] = H + 8; } ctx.globalAlpha = 0.10 + 0.32 * s * (FX.py[i] / H); ctx.beginPath(); ctx.arc(FX.px[i], FX.py[i], 0.8 + s * 1.5, 0, 6.28); ctx.fill(); }
      else if (el === 'earth') { FX.py[i] += Math.sin(tt * 0.4 + FX.pp[i]) * d * 8 - d * 3; FX.px[i] += Math.cos(tt * 0.3 + FX.pp[i]) * d * 7; if (FX.py[i] < -8) FX.py[i] = H + 8; if (FX.px[i] > W + 8) FX.px[i] = -8; if (FX.px[i] < -8) FX.px[i] = W + 8; ctx.globalAlpha = 0.14 + 0.3 * (0.5 + 0.5 * Math.sin(tt * 0.8 + FX.pp[i])); ctx.beginPath(); ctx.arc(FX.px[i], FX.py[i], 1.2 + s * 1.8, 0, 6.28); ctx.fill(); }
      else if (el === 'air') { FX.px[i] += d * 38 * FX.pv[i]; if (FX.px[i] > W + 60) { FX.px[i] = -60; FX.py[i] = Math.random() * H; } ctx.globalAlpha = 0.07 + 0.08 * s; ctx.fillRect(FX.px[i], FX.py[i] + Math.sin(tt * 0.6 + FX.pp[i]) * 6, 22 + s * 40, 1); }
      else { FX.py[i] -= d * 14 * FX.pv[i]; FX.px[i] += Math.sin(tt * 0.7 + FX.pp[i]) * d * 8; if (FX.py[i] < -10) FX.py[i] = H + 10; ctx.globalAlpha = 0.20 + 0.16 * s; ctx.strokeStyle = P.acc; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(FX.px[i], FX.py[i], 2 + s * 4, 0, 6.28); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  } else if (b.fx === 'abyss') {
    ctx.fillStyle = FX.g.vig; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.05 + 0.045 * Math.sin(tt * 0.9); ctx.fillStyle = FX.g.pulse; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(84,14,40,0.8)';
    for (const a of ABYSS_T) drawTendril(a[0] * W, a[1] * H, a[2], a[3] * W, a[4], a[5], tt, 11);
    ctx.strokeStyle = 'rgba(130,210,90,0.28)';
    for (const a of ABYSS_T) drawTendril(a[0] * W, a[1] * H, a[2], a[3] * W, a[4] * 0.12, a[5], tt, 11);
    for (let i = 0; i < ABYSS_E.length; i++) {
      const e = ABYSS_E[i], ex = e[0] * W, ey = e[1] === 0 ? layout.stripY + layout.stripSize * (0.2 + 0.12 * i) : e[1] * H;
      drawEye(ex, ey, e[2], REDUCED ? 1 : eyeOpen(t, e[3], e[4]), tt);
    }
  } else if (b.fx === 'blossom') {
    const n = FX.n;
    for (let i = 0; i < n; i++) {
      if (i % 5 === 0) continue; // every 5th petal is drawn in front, later
      FX.py[i] += d * 22 * FX.pv[i]; FX.px[i] += Math.sin(tt * 0.5 + FX.pp[i]) * d * 14 + d * 6; FX.pr[i] += d * 0.5 * FX.pv[i];
      if (FX.py[i] > H + 20) { FX.py[i] = -20; FX.px[i] = Math.random() * W; } if (FX.px[i] > W + 20) FX.px[i] = -20;
      petal(FX.px[i], FX.py[i], 5 + FX.ps[i] * 5, FX.pr[i], PETAL_COL[i & 3], 0.55);
    }
    for (let i = 0; i < 14; i++) {
      const x = (i * 97.3 % 1) * 0 + ((i * 0.6180339 + 0.1) % 1) * W, y = ((i * 0.7548776 + 0.05) % 1) * H, k = 0.5 + 0.5 * Math.sin(tt * 1.3 + i * 2.1);
      if (i % 4 === 3) heart(x, y, 4 + k * 2, 0.15 + 0.35 * k, '#ffc2da'); else spark(x, y, 3 + k * 4, 0.2 + 0.65 * k, i & 1 ? '#ffe7a8' : '#ffffff');
    }
    ctx.globalAlpha = 1;
  } else if (b.fx === 'signal') {
    if (!REDUCED) glitchBackdrop(t);
    const y = ((tt * 55) % (H + 180)) - 90; ctx.save(); ctx.translate(0, y); ctx.fillStyle = FX.g.roll; ctx.fillRect(0, 0, W, 90); ctx.restore();
    // signal strength readout (flickers)
    const f = REDUCED ? 0.8 : 0.55 + 0.45 * Math.sin(tt * 2.1) * Math.sin(tt * 5.3 + 1) , lvl = Math.max(1, Math.min(4, Math.round(2.4 + 2.2 * f)));
    const sx = layout.pad + 2, sy = layout.header + 22;
    ctx.fillStyle = 'rgba(90,255,200,0.55)'; ctx.font = `9px ${P.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('SIGNAL', sx, sy - 12);
    for (let k = 0; k < 4; k++) { ctx.globalAlpha = k < lvl ? 0.9 : 0.18; ctx.fillStyle = '#5cffc8'; ctx.fillRect(sx + k * 6, sy - 3 - k * 3, 4, 3 + k * 3); }
    ctx.globalAlpha = 1;
  }
}
// Over the grid and keypad: only things that leave numbers fully readable.
function drawBoardFxFront(dt, t) {
  const b = curBoard, { W, H } = layout;
  if (backdropImg()) return;
  if (b.fx === 'signal') { ctx.drawImage(FX.scan, 0, 0, W, H); }
  else if (b.fx === 'blossom') {
    const d = REDUCED ? 0 : dt, tt = REDUCED ? 0 : t;
    for (let i = 0; i < FX.n; i += 5) {
      FX.py[i] += d * 20 * FX.pv[i]; FX.px[i] += Math.sin(tt * 0.5 + FX.pp[i]) * d * 14 + d * 6; FX.pr[i] += d * 0.5 * FX.pv[i];
      if (FX.py[i] > H + 20) { FX.py[i] = -20; FX.px[i] = Math.random() * W; } if (FX.px[i] > W + 20) FX.px[i] = -20;
      petal(FX.px[i], FX.py[i], 7 + FX.ps[i] * 4, FX.pr[i], PETAL_COL[i & 3], 0.22);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------- main loop ----------------
function frame(now) {
  requestAnimationFrame(frame); // booked first, so one error can never freeze the whole game
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; const t = now / 1000;
  ctx.save();
  if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.86; if (shake < 0.3) shake = 0; }
  drawSky(dt, t); HELP.sync();
  if (view === 'title') drawTitle(t);
  else if (view === 'map') drawMap(t);
  else if (view === 'boards') drawBoards(t);
  else if (view === 'unlock') drawUnlock(t);
  else if (view === 'free') drawFree(t);
  else if (view === 'daily') drawDaily(t);
  else if (view === 'stats') drawStats(t);
  if (SHOP.msg && (view === 'boards' || view === 'unlock' || view === 'map')) drawShopMsg(dt);
  else if (view === 'play') { drawBoardFxBack(dt, t); drawHeader(); drawStrip(t); drawGrid(t); drawPad(); drawBoardFxFront(dt, t); drawAnims(dt); drawBack(); }
  else if (view === 'win') { drawWin(dt, t); drawAnims(dt); }
  ctx.restore();
}
function drawBack() { ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('Pause', layout.W / 2, layout.pauseY); }

// ---------------- input ----------------
let touchY0 = 0, dragged = false;
function hit(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
function onTap(x, y) {
  audio();
  if (view === 'title') { for (const b of mapButtons) if (hit(x, y, b)) return act(b); return; }
  if (view === 'map' || view === 'boards' || view === 'unlock' || view === 'free' || view === 'daily' || view === 'stats') { for (const b of mapButtons) if (hit(x, y, b)) return act(b); return; }
  if (view === 'win' && winState && winState.phase === 'reveal' && winState.buttons) { for (const b of winState.buttons) if (hit(x, y, b)) return act(b); if (winState.ending && winState.t < ENDT + 0.8) winState.t = ENDT + 0.8; return; }
  if (view !== 'play') return;
  const { gx, gy, gs, cell } = layout;
  // secret star in the constellation strip
  const sp = secretPos();
  if (sp) {
    const [sx, sy, sc] = sp;
    if (Math.hypot(x - sx, y - sy) < 26) {
      G.secretTaps++;
      if (sc.id === 'betelgeuse') {
        if (G.secretTaps >= sc.taps) { G.nova = 0.001; G.secretTaps = 0; SFX.hole(); shake = REDUCED ? 0 : 14; burst(sx, sy, '#ff8a5c', 26); }
        else { SFX.tap(); showToast(['Betelgeuse…', 'Betelgeuse……'][G.secretTaps - 1] || 'Betelgeuse', '#ff8a5c'); }
      } else if (sc.id === 'mizar') { if (!G.split) { G.split = 0.001; SFX.hint(); } }
      else if (sc.id === 'algol') { SFX.tap(); showToast('Algol, the Demon Star', P.cyan); }
      else if (sc.id === 'aldebaran') { SFX.tap(); showToast('Aldebaran, the eye of the bull', '#ffb27a'); }
      return;
    }
  }
  if (x >= gx && x < gx + gs && y >= gy && y < gy + gs) { const c = (x - gx) / cell | 0, r = (y - gy) / cell | 0; G.sel = r * 9 + c; SFX.tap(); return; }
  // keypad: nearest circle within a forgiving radius
  const R = layout.padR + 12;
  let bestN = -1, bestD = 1e9;
  for (let n = 1; n <= 9; n++) { const p = layout.padPos[n - 1], d = Math.hypot(x - p[0], y - p[1]); if (d < bestD) { bestD = d; bestN = n; } }
  if (bestD <= R) { place(bestN); return; }
  for (let k = 0; k < 5; k++) {
    const b = layout.tools[k];
    if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 4 && y <= b.y + b.h + 4) {
      if (k === 0) undo(); else if (k === 1) redo(); else if (k === 2) { G.notesMode = !G.notesMode; SFX.tap(); } else if (k === 3) erase(); else hint();
      return;
    }
  }
  if (y > layout.H - layout.safeB - 30) { save(); view = homeOf(); resize(); return; }
}
function act(b) {
  SFX.tap();
  if (b.act === 'one') { oneMode = true; breakDone = false; const sv = loadSave(); if (sv && levelOpen(sv.level)) resume(sv); else newGame(onePuzzleLevel()); view = 'play'; resize(); return; }
  if (b.act === 'donebreak') { oneMode = false; breakDone = true; view = 'title'; resize(); return; }
  if (['start', 'continue', 'level', 'next', 'again', 'argo'].includes(b.act)) { oneMode = false; breakDone = false; }
  if (b.act === 'start') { newGame(1); view = 'play'; }
  else if (b.act === 'continue') { const sv = loadSave(); if (sv) { resume(sv); view = 'play'; } }
  else if (b.act === 'map') { view = 'map'; }
  else if (b.act === 'title') { FREE.cancel(); DAILY.cancel(); view = 'title'; }
  else if (b.act === 'freeview') { view = 'free'; FREE.refill(); }
  else if (b.act === 'freego') { FREE.start(b.diff); }
  else if (b.act === 'freecont') { const sv = loadFreeSave(); if (sv) { oneMode = false; breakDone = false; resume(sv); view = 'play'; } }
  else if (b.act === 'freenew') { const d = G.diff; view = 'free'; FREE.start(d); }
  else if (b.act === 'dailyview') { view = 'daily'; calM = null; DAILY.prefetch(); }
  else if (b.act === 'dailyday') { DAILY.start(b.date); }
  else if (b.act === 'calprev') { calM--; }
  else if (b.act === 'calnext') { calM++; }
  else if (b.act === 'stats') { statsInit(); statsScroll = 0; view = 'stats'; }
  else if (b.act === 'share') { SHARE.go(); }
  else if (b.act === 'bug') { BUG.open(); }
  else if (b.act === 'book') { window.location.href = 'https://www.amazon.com/dp/B0HJT7T3L9'; }
  else if (b.act === 'sound') { progress.sound = !progress.sound; store.set('sus.progress', progress); }
  else if (b.act === 'level') { newGame(b.level); view = 'play'; }
  else if (b.act === 'next') { newGame(G.level + 1); view = 'play'; }
  else if (b.act === 'again') { newGame(G.level); view = 'play'; }
  else if (b.act === 'argo') { newGame(89); view = 'play'; }
  else if (b.act === 'boards') { shopBack = view === 'unlock' ? shopBack : view; view = 'boards'; SHOP.say(''); }
  else if (b.act === 'unlock') { unlockFrom = view; shopBack = view === 'boards' || view === 'unlock' ? shopBack : view; unlockFor = b.product; view = 'unlock'; SHOP.say(''); }
  else if (b.act === 'back') { if (view === 'unlock' && unlockFrom === 'boards') view = 'boards'; else view = shopBack === 'win' ? 'map' : (shopBack || 'title'); unlockFrom = ''; }
  else if (b.act === 'buy') { SHOP.buy(b.product); }
  else if (b.act === 'restore') { SHOP.restore(); }
  else if (b.act === 'useboard') { progress.board = b.board; store.set('sus.progress', progress); applyTheme(b.board); }
  resize();
}
canvas.addEventListener('pointerdown', e => { touchY0 = e.clientY; dragged = false; });
canvas.addEventListener('pointermove', e => { if ((view === 'map' || view === 'boards' || view === 'stats') && e.buttons) { const dy = e.clientY - touchY0; if (Math.abs(dy) > 4) { dragged = true; if (view === 'boards') boardScroll -= dy; else if (view === 'stats') statsScroll -= dy; else mapScroll -= dy; touchY0 = e.clientY; } } });
canvas.addEventListener('pointerup', e => { if (!dragged) onTap(e.clientX, e.clientY); });
canvas.addEventListener('wheel', e => { if (view === 'stats') statsScroll += e.deltaY; else if (view === 'map') mapScroll += e.deltaY; else if (view === 'boards') boardScroll += e.deltaY; }, { passive: true });
window.addEventListener('keydown', e => {
  if (view !== 'play') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.shiftKey ? redo() : undo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { redo(); return; }
  if (e.key >= '1' && e.key <= '9') place(+e.key);
  else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
  else if (e.key.toLowerCase() === 'n') G.notesMode = !G.notesMode;
  else if (e.key.toLowerCase() === 'h') hint();
  else if (e.key.startsWith('Arrow') && G.sel >= 0) { const r = G.sel / 9 | 0, c = G.sel % 9; const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; G.sel = Math.max(0, Math.min(8, r + d[0])) * 9 + Math.max(0, Math.min(8, c + d[1])); }
});
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => { setTimeout(resize, 150); setTimeout(resize, 500); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => setTimeout(resize, 100));
// Android Back: step out of the screen (a puzzle is saved and goes to the home screen, like Pause) instead of closing the game.
// Only on the home screen does a second Back press leave.
// ---------------- report a bug (v1.2.11) ----------------
// Opens the player's own email app with a pre-filled message. The app itself sends nothing, so "no data collected" stays true.
const APP_VERSION = '1.3.0';
const SUPPORT_EMAIL = 'facetofate@hotmail.com';
const BUG = (() => {
  let box = null;
  function info() {
    const ua = navigator.userAgent || ''; let os = 'unknown', dev = '';
    let m = ua.match(/Android ([\d.]+);\s*([^;)]+)?/); if (m) { os = 'Android ' + m[1]; dev = (m[2] || '').replace(/ Build.*$/, '').trim(); }
    m = ua.match(/(iPhone|iPad|iPod).*?OS ([\d_]+)/); if (m) { os = 'iOS ' + m[2].replace(/_/g, '.'); dev = m[1]; }
    else if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) { os = 'iPadOS'; dev = 'iPad'; }
    let plat = 'web'; try { const C = window.Capacitor; if (C && C.getPlatform) plat = C.getPlatform(); } catch (e) {}
    if (dev === 'K') dev = ''; return { os, dev: dev || 'not shown', plat };
  }
  function mail() {
    const d = info(), subject = 'Bug report: Sudoku Under the Stars v' + APP_VERSION;
    const body = 'What happened?\n\n\nWhat did you expect to happen?\n\n\nSteps to make it happen again (if you know them):\n\n\n---\nApp: Sudoku Under the Stars v' + APP_VERSION + '\nPlatform: ' + d.plat + '\nOS: ' + d.os + '\nDevice: ' + d.dev + '\n';
    return { subject, body, href: 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body) };
  }
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; return e; }
  const BTN = 'display:block;width:100%;box-sizing:border-box;margin-top:10px;padding:13px 14px;border-radius:12px;font:600 16px ' + SANS + ';cursor:pointer;';
  function btn(label, primary, fn) {
    const b = el('button', BTN + (primary ? 'background:' + P.gold + ';color:' + P.bg + ';border:0;' : 'background:rgba(238,242,255,0.07);color:' + P.ink + ';border:1px solid rgba(238,242,255,0.18);'), label);
    b.onclick = (e) => { e.stopPropagation(); SFX.tap(); fn(); }; return b;
  }
  function copy(t, b) {
    const ok = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy address'; }, 1800); };
    const old = () => { const a = el('textarea', 'position:fixed;opacity:0;'); a.value = t; document.body.appendChild(a); a.select(); let r = false; try { r = document.execCommand('copy'); } catch (e) {} a.remove(); if (r) ok(); else b.textContent = 'Press and hold the address'; };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, old); return; } } catch (e) {}
    old();
  }
  function show(fallback) {
    close(); clockPause(); // a puzzle's clock stands still while this is open (and while the email app is up)
    box = el('div', 'position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(3,6,14,0.72);touch-action:auto;');
    box.id = 'bugbox';
    const t0 = Date.now(); // the tap that opened the box also fires a click on it: ignore backdrop clicks for a moment
    box.onclick = (e) => { if (e.target === box && Date.now() - t0 > 500) close(); };
    const card = el('div', 'width:100%;max-width:340px;box-sizing:border-box;padding:22px 20px 18px;border-radius:16px;background:rgba(8,12,28,0.96);border:1px solid rgba(216,178,92,0.35);color:' + P.ink + ';text-align:center;font:15px/1.45 ' + SANS + ';user-select:text;-webkit-user-select:text;');
    card.appendChild(el('div', 'font:600 24px ' + SERIF + ';color:' + P.gold + ';margin-bottom:10px;', 'Report a bug'));
    if (!fallback) {
      card.appendChild(el('div', 'margin-bottom:6px;', 'This opens your email app with a message to us, already filled in with the app version and your device type. You can read and change it first. Nothing is sent unless you press send.'));
      card.appendChild(btn('Open email app', true, launch));
    } else card.appendChild(el('div', 'margin-bottom:8px;', 'No email app opened? Write to us at:'));
    const addr = el('div', 'margin:12px 0 2px;font:600 17px ' + SANS + ';color:' + P.gold + ';word-break:break-all;user-select:all;-webkit-user-select:all;', SUPPORT_EMAIL); addr.id = 'bugaddr';
    card.appendChild(addr);
    if (fallback) card.appendChild(el('div', 'font-size:13px;color:rgba(238,242,255,0.6);', 'Please say what happened, and include: Sudoku Under the Stars v' + APP_VERSION + ', ' + info().os + '.'));
    const cb = btn('Copy address', false, () => copy(SUPPORT_EMAIL, cb)); card.appendChild(cb);
    card.appendChild(btn('Close', false, close));
    box.appendChild(card); document.body.appendChild(box);
  }
  function launch() {
    let left = false; const hide = () => { left = true; };
    document.addEventListener('visibilitychange', hide, { once: true }); window.addEventListener('blur', hide, { once: true });
    try { window.location.href = mail().href; } catch (e) {}
    setTimeout(() => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('blur', hide); if (!left) show(true); else close(); }, 1500);
  }
  function close() { if (box) { box.remove(); box = null; if (!document.hidden) clockResume(); } }
  return { open: () => show(false), close, isOpen: () => !!box, mail, info };
})();
window.__bug = BUG;
// test hook (emulator checks only): move between screens the same way the buttons do
window.__sus = { get view() { return view; }, get G() { return G; }, get layout() { return layout; }, get progress() { return progress; }, get FREE() { return FREE; }, get DAILY() { return DAILY; }, get GEN() { return GEN; }, todayKey: () => todayKey(), statsScroll: (v) => { statsScroll = v; }, act: (a) => act({ act: a }), resize: () => resize() };
const HELP = (() => {
  const b = document.createElement('button'); b.id = 'helpbtn'; b.type = 'button';
  b.setAttribute('aria-label', 'Help and report a bug');
  b.style.cssText = 'position:fixed;z-index:40;top:calc(var(--sat) + 5px);left:calc(env(safe-area-inset-left, 0px) + 4px);width:48px;height:48px;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;';
  const c = document.createElement('span');
  c.style.cssText = 'display:block;box-sizing:border-box;width:26px;height:26px;border-radius:50%;border:1px solid rgba(216,178,92,0.45);background:rgba(8,12,28,0.35);color:rgba(238,242,255,0.62);font:600 15px/24px ' + SANS + ';text-align:center;pointer-events:none;';
  c.textContent = '?'; b.appendChild(c);
  b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); audio(); SFX.tap(); BUG.open(); });
  document.body.appendChild(b);
  let shown = true;
  return { sync() { const want = view !== 'win'; if (want !== shown) { shown = want; b.style.display = want ? 'flex' : 'none'; } } };
})();
// ================= v1.3: Free play, Daily puzzle + streak, Stats + achievements =================
const pad2 = (n) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function fmtT(ms) { if (!(ms > 0)) return '—'; const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}m ${pad2(s % 60)}s`; }
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); } // the phone's own calendar day
function dayNum(k) { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); }        // DST-proof day count
function keyOfDay(n) { const d = new Date(n * 86400000); return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); }
function dateLong(k) { const d = new Date(dayNum(k) * 86400000); return `${WDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; }
function dateShort(k) { const d = new Date(dayNum(k) * 86400000); return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`; }

// ---- puzzle maker: a Web Worker, so the screen never freezes; if a phone cannot run one, the same maker runs one try per tick
const GEN = (() => {
  let w = null, dead = false, seq = 0; const wait = {};
  function slow(seed, diff, cb) {
    let k = 0;
    (function step() {
      let p = null; try { p = window.Grade.attempt((seed + k * 104729) >>> 0, diff); } catch (e) { return cb(null); }
      if (p) { p.tries = k + 1; p.seed = seed; return cb(p); }
      if (++k >= 600) return cb(null);
      setTimeout(step, 0);
    })();
  }
  function fail() {
    dead = true; try { if (w) w.terminate(); } catch (e) {} w = null;
    const jobs = Object.keys(wait).map(id => { const j = wait[id]; delete wait[id]; clearTimeout(j.to); return j; });
    for (const j of jobs) slow(j.seed, j.diff, j.cb);
  }
  function make(seed, diff, cb) {
    if (!dead && !w) {
      try { w = new Worker('gen-worker.js'); w.onmessage = (e) => { const j = wait[e.data && e.data.id]; if (!j) return; delete wait[e.data.id]; clearTimeout(j.to); j.cb(e.data.p || null); }; w.onerror = fail; }
      catch (e) { dead = true; w = null; }
    }
    if (dead || !w) return slow(seed >>> 0, diff, cb);
    const id = ++seq; wait[id] = { seed: seed >>> 0, diff, cb, to: setTimeout(fail, 20000) }; w.postMessage({ id, seed: seed >>> 0, diff });
  }
  return { make, get mode() { return dead ? 'main' : w ? 'worker' : 'idle'; } };
})();
const puzOK = (p, d) => isObj(p) && Array.isArray(p.puzzle) && p.puzzle.length === 81 && Array.isArray(p.solution) && p.solution.length === 81 && p.diff === d && p.solution.every(v => v >= 1 && v <= 9);

// ---- Free play: a fresh puzzle each time, difficulty judged by the solving steps it needs
const FREE_DESC = { Easy: 'Every number can be found just by looking', Medium: 'Needs pairs and pointing numbers', Hard: 'Needs triples, X-Wings and XY-Wings', Expert: 'Needs Swordfish and longer chains' };
const FREE = {
  busy: null, tok: null, filling: false,
  q() { const q = store.get('sus.freeq', {}); return isObj(q) ? q : {}; },
  seed() { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { return (Math.random() * 4294967296) >>> 0; } },
  keep(p) { const q = this.q(); if (!puzOK(q[p.diff], p.diff)) { q[p.diff] = p; store.set('sus.freeq', q); } },
  refill() { // one ready puzzle per difficulty, made quietly in the background so the next start is instant
    if (this.filling) return;
    const q = this.q(), d = DIFFS.find(x => !puzOK(q[x], x)); if (!d) return;
    this.filling = true;
    GEN.make(this.seed(), d, (p) => { this.filling = false; if (p) { this.keep(p); setTimeout(() => this.refill(), 400); } });
  },
  start(d) {
    if (this.busy) return;
    const q = this.q();
    if (puzOK(q[d], d)) { const p = q[d]; delete q[d]; store.set('sus.freeq', q); this.begin(p); setTimeout(() => this.refill(), 1500); return; }
    this.busy = d; const tok = this.tok = {};
    GEN.make(this.seed(), d, (p) => {
      if (this.tok !== tok) { if (p) this.keep(p); return; } // player went back: keep it for next time
      this.busy = null; this.tok = null;
      if (!p) { showToast('Could not make a puzzle. Please try again.', P.tilt); return; }
      if (view === 'free') this.begin(p); else this.keep(p);
      setTimeout(() => this.refill(), 1500);
    });
  },
  cancel() { this.busy = null; this.tok = null; },
  begin(p) { oneMode = false; breakDone = false; newCustom('free', p, { abbr: ORDER[(p.seed >>> 0) % NLEVELS], factN: (p.seed >>> 4) }); view = 'play'; resize(); }
};

// ---- Daily puzzle: same date = same puzzle on every phone, made on the phone (works offline)
const LAUNCH_DAY = dayNum('2026-12-01');
const DAILY_DIFF = ['Easy', 'Easy', 'Medium', 'Medium', 'Hard', 'Medium', 'Hard']; // Sunday .. Saturday
let calM = null; // month on show: year * 12 + month index
const DAILY = {
  busy: null, tok: null,
  diff(k) { return DAILY_DIFF[new Date(dayNum(k) * 86400000).getUTCDay()]; },
  abbr(k) { return ORDER[((dayNum(k) % NLEVELS) + NLEVELS) % NLEVELS]; },
  seed(k) { return (Math.imul(dayNum(k), 2654435761) ^ 0x51A75) >>> 0; },
  cache() { const c = store.get('sus.dailyq', {}); return isObj(c) ? c : {}; },
  keep(k, p) { const c = this.cache(); c[k] = p; for (const x of Object.keys(c).sort().reverse().slice(8)) delete c[x]; store.set('sus.dailyq', c); },
  get(k, cb) { // cb(puzzle) — from the cache or freshly made
    const c = this.cache()[k]; if (puzOK(c, this.diff(k))) return cb(c);
    GEN.make(this.seed(k), this.diff(k), (p) => { if (p) this.keep(k, p); cb(p); });
  },
  prefetch() { const k = todayKey(); if (!puzOK(this.cache()[k], this.diff(k)) && !this.fetching) { this.fetching = true; this.get(k, () => { this.fetching = false; }); } },
  start(k) {
    if (this.busy) return;
    const sv = loadDailySave(k); if (sv) { oneMode = false; breakDone = false; resume(sv); view = 'play'; resize(); return; }
    this.busy = k; const tok = this.tok = {};
    this.get(k, (p) => {
      if (this.tok !== tok) return; this.busy = null; this.tok = null;
      if (!p) { showToast('Could not make the puzzle. Please try again.', P.tilt); return; }
      if (view === 'daily') this.begin(k, p);
    });
  },
  cancel() { this.busy = null; this.tok = null; },
  begin(k, p) { oneMode = false; breakDone = false; newCustom('daily', p, { abbr: this.abbr(k), date: k, factN: dayNum(k), openedOn: todayKey() }); view = 'play'; resize(); },
  recs() { return isObj(progress.daily) ? progress.daily : {}; },
  // a run counts days whose puzzle was opened on its own day and solved. Today not solved yet does not break it.
  streak() { const d = this.recs(); let n = dayNum(todayKey()); if (!(d[keyOfDay(n)] && d[keyOfDay(n)].on)) n--; let c = 0; while (c < 4000 && d[keyOfDay(n)] && d[keyOfDay(n)].on) { c++; n--; } return c; }
};

// ---- Stats (local only, never sent anywhere) + achievements
function statsInit() {
  if (isObj(progress.stats) && progress.stats.v === 1 && isObj(progress.stats.rows)) return;
  const rows = {}, bt = isObj(progress.bestTime) ? progress.bestTime : {}, cnt = { Easy: 0, Medium: 0, Hard: 0, Legend: 0 };
  for (const l in progress.done) { const L = +l, n = Number(progress.done[l]) || 0; if (L === 89) cnt.Legend += n; else if (L >= 1 && L <= NLEVELS) cnt[tierOf(L)] += n; }
  for (const t in cnt) rows['story.' + t] = { n: cnt[t], tn: 0, tt: 0, best: typeof bt[t] === 'number' && bt[t] > 0 ? bt[t] : 0 }; // imported from 1.2: solved counts + best times
  progress.stats = { v: 1, rows, flawless: 0, since: todayKey() };
  progress.ach = isObj(progress.ach) ? progress.ach : {};
  for (const a of ACH) if (!progress.ach[a[0]] && a[3](statsSummary())) progress.ach[a[0]] = todayKey(); // already earned before 1.3: quietly given
  store.set('sus.progress', progress);
}
function statsRecord(key, ms, flawless) {
  const r = progress.stats.rows[key] || (progress.stats.rows[key] = { n: 0, tn: 0, tt: 0, best: 0 });
  r.n++; r.tn++; r.tt += ms; if (!r.best || ms < r.best) r.best = ms;
  if (flawless) progress.stats.flawless++;
}
function statsSummary() {
  const rows = (progress.stats && progress.stats.rows) || {}; let total = 0, fastest = 0;
  for (const k in rows) { total += rows[k].n || 0; if (rows[k].best > 0 && (!fastest || rows[k].best < fastest)) fastest = rows[k].best; }
  let lit = 0; for (let l = 1; l <= NLEVELS; l++) if (progress.done[l]) lit++;
  return { total, fastest, lit, flawless: (progress.stats && progress.stats.flawless) || 0, bestRun: progress.dailyBest || 0,
    dailies: Object.keys(DAILY.recs()).length, expert: (rows['free.Expert'] || {}).n || 0, argo: !!progress.done[89] };
}
const ACH = [
  ['first', 'First Light', 'Solve your first puzzle', s => s.total >= 1],
  ['clear', 'Clear Night', 'Solve a puzzle with no mistakes', s => s.flawless >= 1],
  ['steady', 'Steady Hand', 'Solve 10 puzzles with no mistakes', s => s.flawless >= 10],
  ['meteor', 'Shooting Star', 'Solve a puzzle in under 5 minutes', s => s.fastest > 0 && s.fastest < 300000],
  ['gazer', 'Stargazer', 'Light 12 constellations', s => s.lit >= 12],
  ['sky', 'The Whole Sky', 'Light all 88 constellations', s => s.lit >= NLEVELS],
  ['seven', 'Seven Nights', 'Solve the daily puzzle 7 days in a row', s => s.bestRun >= 7],
  ['moon', 'Lunar Month', 'Solve 28 daily puzzles', s => s.dailies >= 28],
  ['deep', 'Deep Sky', 'Solve an Expert puzzle', s => s.expert >= 1],
  ['argo', 'The Ship Sails', 'Solve Argo Navis', s => s.argo]
];
function achCheck() { // returns names of achievements earned just now
  progress.ach = isObj(progress.ach) ? progress.ach : {}; const s = statsSummary(), out = [];
  for (const a of ACH) if (!progress.ach[a[0]] && a[3](s)) { progress.ach[a[0]] = todayKey(); out.push(a[1]); }
  return out;
}

// ---- screens
function pageHeader(title, sub) {
  const { W, safeT } = layout;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.ink; ctx.font = `600 24px ${SERIF}`; ctx.fillText(title, 20 + HX, safeT + 40);
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`; fitText(sub, 20 + HX, safeT + 60, W - 40 - HX - 60);
  ctx.textAlign = 'right'; ctx.fillStyle = P.gold; ctx.font = `13px ${SANS}`; ctx.fillText('Back', W - 20, safeT + 40);
  mapButtons = [{ x: W - 80, y: safeT + 14, w: 70, h: 37, act: 'title' }];
}
function spinner(cx, cy, r, t) { for (let k = 0; k < 8; k++) { const a = t * 3 + k * 0.785; ctx.globalAlpha = 0.2 + 0.8 * (k / 7); ctx.fillStyle = P.gold; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.2, 0, 6.28); ctx.fill(); } ctx.globalAlpha = 1; }
function card(x, y, w, h, on) {
  ctx.fillStyle = 'rgba(8,12,28,0.82)'; roundRect(x, y, w, h, 14); ctx.fill();
  ctx.fillStyle = on ? 'rgba(216,178,92,0.12)' : 'rgba(95,227,255,0.06)'; roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = on ? 'rgba(216,178,92,0.6)' : 'rgba(95,227,255,0.3)'; ctx.lineWidth = 1; roundRect(x, y, w, h, 14); ctx.stroke();
}
function drawFree(t) {
  const { W, H, safeT, safeB } = layout;
  pageHeader('Free play', 'A fresh puzzle every time. Always free.');
  const bw = Math.min(400, W - 40), x = (W - bw) / 2; let y = safeT + 84;
  const sv = loadFreeSave(), rows = (progress.stats && progress.stats.rows) || {};
  if (sv) { button(x, y, bw, 48, `Continue your ${sv.diff} puzzle`, true); mapButtons.push({ x, y, w: bw, h: 48, act: 'freecont' }); y += 60; }
  const ch = Math.max(56, Math.min(70, (H - safeB - y - 70) / 4 - 10));
  for (const d of DIFFS) {
    const busy = FREE.busy === d, r = rows['free.' + d];
    card(x, y, bw, ch, busy);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.ink; ctx.font = `600 20px ${SERIF}`; ctx.fillText(d, x + 16, y + ch / 2 - 3);
    ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; fitText(busy ? 'Finding a fresh puzzle…' : FREE_DESC[d], x + 16, y + ch / 2 + 15, bw - 32 - 70);
    ctx.textAlign = 'right';
    if (busy) spinner(x + bw - 34, y + ch / 2, 10, t);
    else if (r && r.n) { ctx.fillStyle = P.gold; ctx.font = `12px ${SANS}`; ctx.fillText(`best ${fmtT(r.best)}`, x + bw - 14, y + ch / 2 - 3); ctx.fillStyle = P.dim; ctx.fillText(`${r.n} solved`, x + bw - 14, y + ch / 2 + 14); }
    mapButtons.push({ x, y, w: bw, h: ch, act: 'freego', diff: d });
    y += ch + 10;
  }
  ctx.textAlign = 'center'; ctx.fillStyle = P.dim; ctx.font = `italic 12px ${SERIF}`;
  y = wrapText('Levels come from the solving steps a puzzle needs, not from how many numbers it starts with.', W / 2, y + 12, bw - 20, 16);
  if (sv) { ctx.font = `12px ${SANS}`; wrapText('Starting a new puzzle replaces the one in progress. Your story puzzle is kept apart.', W / 2, y + 4, bw - 20, 16); }
}
function drawDaily(t) {
  const { W, H, safeT, safeB } = layout;
  pageHeader('Daily puzzle', 'The same puzzle for everyone today');
  const k = todayKey(), tn = dayNum(k), recs = DAILY.recs(), rec = recs[k], sv = loadDailySave(k);
  // v1.3: short landscape screens put today's card on the left and the calendar on the right
  const side = H < 560 && W >= 700, colW = side ? Math.min(400, (W - 72) / 2) : Math.min(400, W - 40);
  const LC = side ? W / 2 - colW / 2 - 12 : W / 2, RC = side ? W / 2 + colW / 2 + 12 : W / 2;
  const bw = colW, x = LC - bw / 2; let y = safeT + (side ? 96 : 84);
  card(x, y, bw, 128, false);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.gold; ctx.font = `600 20px ${SERIF}`; ctx.fillText(dateLong(k), LC, y + 30);
  ctx.fillStyle = P.dim; ctx.font = `13px ${SANS}`; ctx.fillText(`${DAILY.diff(k)}  ·  ${SKY.C[DAILY.abbr(k)].name}`, LC, y + 50);
  const label = DAILY.busy === k ? 'Getting today’s puzzle…' : sv ? 'Continue today’s puzzle' : rec ? `Solved in ${fmtT(rec.t)} · play again` : 'Play today’s puzzle';
  button(x + 16, y + 64, bw - 32, 48, label, !rec || !!sv); mapButtons.push({ x: x + 16, y: y + 64, w: bw - 32, h: 48, act: 'dailyday', date: k });
  y += 146;
  const run = DAILY.streak(), best = Math.max(progress.dailyBest || 0, run);
  ctx.fillStyle = run ? P.gold : P.dim; ctx.font = run ? `600 14px ${SANS}` : `13px ${SANS}`;
  fitText(run ? `★ ${run} ${run === 1 ? 'day' : 'days'} in a row${best > run ? `  ·  best ${best}` : ''}` : best ? `Best run: ${best} ${best === 1 ? 'day' : 'days'}. Any day is a good day to start again.` : 'Solve a daily puzzle on its own day to start a run of stars.', LC, y, bw);
  y += 22;
  if (side) y = safeT + 64;
  // month calendar
  const now = new Date(tn * 86400000), curM = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const firstM = 2026 * 12 + 11;
  if (calM === null || calM > curM) calM = curM; if (calM < firstM) calM = firstM;
  const yy = Math.floor(calM / 12), mm = calM % 12;
  const cw = Math.min(54, bw / 7), gx = RC - cw * 7 / 2;
  const rowsN = Math.ceil((new Date(Date.UTC(yy, mm, 1)).getUTCDay() + new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate()) / 7);
  const chh = Math.max(side ? 24 : 30, Math.min(cw * 0.86, (H - safeB - y - (side ? 66 : 76)) / rowsN));
  ctx.fillStyle = P.ink; ctx.font = `600 16px ${SERIF}`; ctx.fillText(`${MONTHS[mm]} ${yy}`, RC, y + 16);
  ctx.font = `600 20px ${SANS}`;
  if (calM > firstM) { ctx.fillStyle = P.gold; ctx.fillText('‹', gx + cw / 2, y + 17); mapButtons.push({ x: gx - 6, y: y - 6, w: cw + 12, h: 32, act: 'calprev' }); }
  if (calM < curM) { ctx.fillStyle = P.gold; ctx.fillText('›', gx + cw * 6.5, y + 17); mapButtons.push({ x: gx + cw * 6 - 6, y: y - 6, w: cw + 12, h: 32, act: 'calnext' }); }
  y += side ? 30 : 34; ctx.fillStyle = P.dim; ctx.font = `11px ${SANS}`;
  'SMTWTFS'.split('').forEach((c, i) => ctx.fillText(c, gx + cw * i + cw / 2, y));
  y += 8;
  const first = new Date(Date.UTC(yy, mm, 1)), off = first.getUTCDay(), days = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate(), saves = dailySaves();
  ctx.textBaseline = 'middle';
  for (let d = 1; d <= days; d++) {
    const key = `${yy}-${pad2(mm + 1)}-${pad2(d)}`, n = dayNum(key), slot = off + d - 1, cx = gx + (slot % 7) * cw + cw / 2, cy = y + Math.floor(slot / 7) * chh + chh / 2;
    const future = n > tn, early = n < LAUNCH_DAY, r = recs[key];
    if (r) { ctx.fillStyle = P.gold; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(cx, cy, Math.min(cw, chh) * 0.38, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1; }
    if (n === tn) { ctx.strokeStyle = P.cyan; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, Math.min(cw, chh) * 0.4, 0, 6.28); ctx.stroke(); }
    ctx.fillStyle = r ? P.bg : future || early ? 'rgba(238,242,255,0.22)' : P.ink; ctx.font = `${r ? 700 : 500} 14px ${SANS}`; ctx.fillText(d, cx, cy + 1);
    if (!r && saves[key]) { ctx.fillStyle = P.cyan; ctx.beginPath(); ctx.arc(cx, cy + Math.min(11, chh / 2 - 2), 2, 0, 6.28); ctx.fill(); }
    if (!future && !early) mapButtons.push({ x: cx - cw / 2, y: cy - chh / 2, w: cw, h: chh, act: 'dailyday', date: key });
  }
  ctx.textBaseline = 'alphabetic'; y += rowsN * chh + 18;
  ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; ctx.fillText('Gold = solved    • = started    Tap a past day to play it', RC, Math.min(y, H - safeB - 8));
}
let statsScroll = 0;
function drawStats(t) {
  const { W, H, safeT, safeB } = layout;
  pageHeader('Stats', 'Kept on this phone only');
  statsInit();
  const top = safeT + 76, bw = Math.min(420, W - 32), x = (W - bw) / 2, s = statsSummary(), rows = progress.stats.rows;
  ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, H - top - safeB); ctx.clip();
  let y = top + 8 - statsScroll;
  const tiles = [[fmt(s.total), 'puzzles solved'], [`${s.lit} / ${NLEVELS}`, 'constellations lit'], [fmt(s.flawless), 'no-mistake wins'], [`${DAILY.streak()}`, `daily run · best ${Math.max(s.bestRun, DAILY.streak())}`]];
  const tw = (bw - 10) / 2;
  tiles.forEach(([v, l], i) => { const tx = x + (i % 2) * (tw + 10), ty = y + Math.floor(i / 2) * 74; card(tx, ty, tw, 64, false); ctx.textAlign = 'center'; ctx.fillStyle = P.gold; ctx.font = `700 22px ${SANS}`; ctx.fillText(v, tx + tw / 2, ty + 30); ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; fitText(l, tx + tw / 2, ty + 50, tw - 12); });
  y += 168;
  const table = (title, list) => {
    ctx.textAlign = 'left'; ctx.fillStyle = P.ink; ctx.font = `600 17px ${SERIF}`; ctx.fillText(title, x + 4, y); y += 10;
    const c1 = x + bw * 0.42, c2 = x + bw * 0.66, c3 = x + bw - 8;
    ctx.fillStyle = P.dim; ctx.font = `11px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText('solved', c1, y + 10); ctx.fillText('best', c2, y + 10); ctx.fillText('average', c3, y + 10); y += 16;
    for (const [label, key] of list) {
      const r = rows[key] || { n: 0, tn: 0, tt: 0, best: 0 };
      ctx.fillStyle = 'rgba(238,242,255,0.06)'; ctx.fillRect(x, y + 4, bw, 1);
      ctx.textAlign = 'left'; ctx.fillStyle = P.ink; ctx.font = `14px ${SANS}`; ctx.fillText(label, x + 4, y + 24);
      ctx.textAlign = 'right'; ctx.fillText(fmt(r.n), c1, y + 24); ctx.fillStyle = r.best ? P.gold : P.dim; ctx.fillText(fmtT(r.best), c2, y + 24);
      ctx.fillStyle = P.dim; ctx.fillText(r.tn ? fmtT(r.tt / r.tn) : '—', c3, y + 24); y += 32;
    }
    y += 22;
  };
  table('Story', [['Easy', 'story.Easy'], ['Medium', 'story.Medium'], ['Hard', 'story.Hard'], ['Legend', 'story.Legend']]);
  table('Free play', DIFFS.map(d => [d, 'free.' + d]));
  table('Daily puzzle', [['All days', 'daily']]);
  ctx.textAlign = 'center'; ctx.fillStyle = P.dim; ctx.font = `italic 12px ${SERIF}`; y = wrapText('Averages and no-mistake wins count from version 1.3 on.', W / 2, y - 8, bw, 16) + 18;
  ctx.textAlign = 'left'; ctx.fillStyle = P.ink; ctx.font = `600 17px ${SERIF}`; ctx.fillText('Achievements', x + 4, y); y += 14;
  const got = progress.ach || {};
  for (const a of ACH) {
    const on = !!got[a[0]];
    card(x, y, bw, 52, on);
    spark(x + 26, y + 26, 11, on ? 1 : 0.25, on ? P.gold : P.ink);
    ctx.textAlign = 'left'; ctx.fillStyle = on ? P.gold : P.ink; ctx.globalAlpha = on ? 1 : 0.7; ctx.font = `600 15px ${SERIF}`; ctx.fillText(a[1], x + 48, y + 22);
    ctx.fillStyle = P.dim; ctx.font = `12px ${SANS}`; fitText(a[2], x + 48, y + 40, bw - 60); ctx.globalAlpha = 1;
    y += 60;
  }
  const contentH = y + statsScroll - top + 20;
  ctx.restore();
  statsScroll = Math.max(0, Math.min(statsScroll, contentH - (H - top - safeB)));
}
function homeOf() { return G && G.mode === 'free' ? 'free' : G && G.mode === 'daily' ? 'daily' : 'title'; } // Pause/Back from a free or daily puzzle returns to its own page
function appBack() {
  // returns true when the press was used inside the game; false = home screen (the next Back press leaves)
  if (BUG.isOpen()) { BUG.close(); return true; }
  if (view === 'play') { save(); view = homeOf(); }
  else if (view === 'free' || view === 'daily' || view === 'stats') { FREE.cancel(); DAILY.cancel(); view = 'title'; }
  else if (view === 'win' && G && G.mode !== 'story') view = homeOf();
  else if (view === 'boards' || view === 'unlock') { if (view === 'unlock' && unlockFrom === 'boards') view = 'boards'; else view = shopBack === 'win' ? 'map' : (shopBack || 'title'); unlockFrom = ''; }
  else if (view === 'map' || view === 'win') view = 'title';
  else return false;
  resize(); return true;
}
// Android app: the native Back button asks here first (MainActivity). true = handled in the game (puzzle/map/boards -> back
// one screen); false = on the home screen, so Back leaves the app like any Android app.
window.susBack = () => appBack();
try {
  history.pushState({ sus: 1 }, '');
  window.addEventListener('popstate', () => {
    if (appBack()) { history.pushState({ sus: 1 }, ''); return; }
    // home screen: this press used up our extra history entry, so the next Back press leaves the app; put it back after a moment
    showToast('Press Back again to leave', P.cyan);
    setTimeout(() => { try { history.pushState({ sus: 1 }, ''); } catch (e) {} }, 2500);
  });
} catch (e) {}
// The clock stops while the app is in the background and picks up again when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clockPause(); save(); }
  else { if (!BUG.isOpen()) clockResume(); lastT = performance.now(); SHOP.resync(); }
});
window.addEventListener('pagehide', save);

resize();
if (!progress.board || !themeOf(progress.board).product || has(themeOf(progress.board).product)) applyTheme(progress.board || 'classic');
requestAnimationFrame(frame);
// deep link for a "5-minute reset" (e.g. from Night List): index.html?one or #one opens one puzzle
if (/[?&#]one\b/.test(location.search + location.hash)) act({ act: 'one' });
SHOP.init().catch(() => {});
statsInit();
setTimeout(() => { try { DAILY.prefetch(); FREE.refill(); } catch (e) {} }, 4000); // ready-made puzzles, made quietly in the background
})();
