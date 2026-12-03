const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
let start = null, current = null, busy = false, imageSize;
function rect() { return { x: Math.min(start.x, current.x), y: Math.min(start.y, current.y), width: Math.abs(current.x - start.x), height: Math.abs(current.y - start.y) }; }
function position(event) { return { x: Math.max(0, Math.min(innerWidth, event.clientX)), y: Math.max(0, Math.min(innerHeight, event.clientY)) }; }
function draw() {
  canvas.width = Math.round(innerWidth * devicePixelRatio);
  canvas.height = Math.round(innerHeight * devicePixelRatio);
  ctx.scale(devicePixelRatio, devicePixelRatio);
  ctx.fillStyle = '#08120e88'; ctx.fillRect(0, 0, innerWidth, innerHeight);
  if (!start || !current) return;
  const r = rect();
  ctx.clearRect(r.x, r.y, r.width, r.height);
  ctx.strokeStyle = '#b5ffcb'; ctx.lineWidth = 1.5; ctx.strokeRect(r.x, r.y, r.width, r.height);
  ctx.fillStyle = '#b5ffcb';
  for (const [x, y] of [[r.x, r.y], [r.x + r.width, r.y], [r.x, r.y + r.height], [r.x + r.width, r.y + r.height]]) ctx.fillRect(x - 3, y - 3, 6, 6);
  const label = document.querySelector('#size'); label.hidden = false;
  label.textContent = `${Math.round(r.width * imageSize.width / innerWidth)} × ${Math.round(r.height * imageSize.height / innerHeight)} px`;
}
canvas.addEventListener('pointerdown', event => {
  if (busy || !imageSize || event.button !== 0) return;
  start = current = position(event); canvas.setPointerCapture(event.pointerId); draw();
});
canvas.addEventListener('pointermove', event => { if (start && !busy) { current = position(event); draw(); } });
canvas.addEventListener('pointerup', async event => {
  if (!start || busy || event.button !== 0) return;
  current = position(event);
  const r = rect();
  if (r.width < 3 || r.height < 3) { start = current = null; document.querySelector('#size').hidden = true; draw(); return; }
  busy = true;
  try { await window.icapture.selection(r); } catch { busy = false; await window.icapture.cancel(); }
});
canvas.addEventListener('pointercancel', () => { start = current = null; document.querySelector('#size').hidden = true; draw(); });
window.addEventListener('keydown', event => { if (event.key === 'Escape') window.icapture.cancel(); });
window.addEventListener('contextmenu', event => { event.preventDefault(); window.icapture.cancel(); });
window.icapture.overlay().then(({ image, size }) => { imageSize = size; document.querySelector('#screen').src = image; draw(); }).catch(() => window.icapture.cancel());
