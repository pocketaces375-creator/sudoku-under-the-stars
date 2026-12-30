// Makes free-play and daily puzzles off the main thread, so the screen never freezes while a puzzle is found.
importScripts('engine.js', 'grade.js');
self.onmessage = (e) => {
  const { id, seed, diff } = e.data || {};
  let p = null; try { p = self.Grade.make(seed >>> 0, diff, 600); } catch (err) {}
  self.postMessage({ id, p });
};
