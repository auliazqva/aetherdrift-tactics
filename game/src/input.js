// input.js — mouse + keyboard plumbing: canvas coordinate scaling,
// tile picking from board geometry, and region hit-testing.
export function attachInput(canvas, handlers) {
  const toView = (ev) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * 1280,
      y: ((ev.clientY - r.top) / r.height) * 720,
    };
  };
  canvas.addEventListener('mousemove', (ev) => handlers.onMove?.(toView(ev)));
  canvas.addEventListener('mousedown', (ev) => {
    ev.preventDefault();
    handlers.onClick?.(toView(ev), ev.button);
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
    handlers.onKey?.(k, ev);
  });
}
export function tileAt(geom, state, p) {
  if (!geom) return null;
  const x = Math.floor((p.x - geom.x) / geom.tile);
  const y = Math.floor((p.y - geom.y) / geom.tile);
  return x >= 0 && y >= 0 && x < state.W && y < state.H ? { x, y } : null;
}
export function hitRegion(regions, p) {
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i];
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r;
  }
  return null;
}
