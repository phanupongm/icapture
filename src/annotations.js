(function (root) {
  class AnnotationDocument {
    constructor() { this.items = []; this.redoItems = []; this.nextId = 1; }
    add(item) { const value = { ...item, id: this.nextId++ }; this.items.push(value); this.redoItems = []; return value.id; }
    update(id, value) { if (this.activeItems.some(item => item.id === id)) this.add({ tool: 'update', target: id, value: { ...value, id } }); }
    remove(id) { if (this.activeItems.some(item => item.id === id)) this.add({ tool: 'delete', target: id }); }
    resolve(operations) {
      const visible = new Map();
      for (const item of operations) {
        if (item.tool === 'clear') visible.clear();
        else if (item.tool === 'delete') visible.delete(item.target);
        else if (item.tool === 'update') { if (visible.has(item.target)) visible.set(item.target, item.value); }
        else visible.set(item.id ?? 'draft', item);
      }
      return [...visible.values()];
    }
    get activeItems() { return this.resolve(this.items); }
    undo() { if (this.items.length) this.redoItems.push(this.items.pop()); }
    redo() { if (this.redoItems.length) this.items.push(this.redoItems.pop()); }
    clear() { if (this.items.length) this.add({ tool: 'clear' }); }
    draw(ctx, image, draft) {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.drawImage(image, 0, 0);
      const items = draft ? [...this.items, draft] : this.items;
      for (const item of this.resolve(items)) {
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle = item.color;
        ctx.lineWidth = item.width; ctx.lineCap = ctx.lineJoin = 'round';
        if (item.tool === 'pen' || item.tool === 'highlight-pen') {
          if (item.tool === 'highlight-pen') {
            ctx.globalAlpha = Math.max(0,Math.min(1,item.opacity ?? .4));
            ctx.globalCompositeOperation = 'multiply';
          }
          const [first, ...rest] = item.points;
          if (!rest.some(p=>Math.hypot(p.x-first.x,p.y-first.y)>.01)) { ctx.beginPath(); ctx.arc(first.x, first.y, item.width / 2, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(first.x, first.y); for (const p of rest) ctx.lineTo(p.x, p.y); ctx.stroke(); }
        } else if (item.tool === 'highlight') {
          ctx.globalAlpha = Math.max(0, Math.min(1, item.opacity ?? .4));
          ctx.globalCompositeOperation = 'multiply';
          ctx.fillRect(Math.min(item.start.x,item.end.x),Math.min(item.start.y,item.end.y),Math.abs(item.end.x-item.start.x),Math.abs(item.end.y-item.start.y));
        } else if (item.tool === 'rect') {
          ctx.strokeRect(Math.min(item.start.x, item.end.x), Math.min(item.start.y, item.end.y), Math.abs(item.end.x - item.start.x), Math.abs(item.end.y - item.start.y));
        } else if (item.tool === 'arrow') {
          const dx = item.end.x - item.start.x, dy = item.end.y - item.start.y;
          const length = Math.hypot(dx, dy);
          if (length) {
            const angle = Math.atan2(dy, dx), head = Math.min(length * 0.5, Math.max(12, item.width * 4));
            ctx.beginPath(); ctx.moveTo(item.start.x, item.start.y); ctx.lineTo(item.end.x, item.end.y); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(item.end.x, item.end.y);
            ctx.lineTo(item.end.x - head * Math.cos(angle - Math.PI / 6), item.end.y - head * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(item.end.x - head * Math.cos(angle + Math.PI / 6), item.end.y - head * Math.sin(angle + Math.PI / 6));
            ctx.closePath(); ctx.fill();
          }
        } else if (item.tool === 'blur') {
          const x = Math.floor(Math.min(item.start.x, item.end.x)), y = Math.floor(Math.min(item.start.y, item.end.y));
          const width = Math.ceil(Math.max(item.start.x, item.end.x)) - x, height = Math.ceil(Math.max(item.start.y, item.end.y)) - y;
          if (width > 0 && height > 0) {
            this.blurCanvas ||= ctx.canvas.ownerDocument.createElement('canvas');
            const buffer = this.blurCanvas;
            if (buffer.width !== ctx.canvas.width || buffer.height !== ctx.canvas.height) { buffer.width = ctx.canvas.width; buffer.height = ctx.canvas.height; }
            const source = buffer.getContext('2d');
            source.clearRect(0, 0, buffer.width, buffer.height); source.drawImage(ctx.canvas, 0, 0);
            ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip();
            ctx.clearRect(x, y, width, height);
            ctx.filter = `blur(${item.blur || 16}px)`; ctx.drawImage(buffer, 0, 0);
          }
        } else if (item.tool === 'text') {
          ctx.font = `${item.fontSize || Math.max(18, item.width * 6)}px "Segoe UI", Tahoma, sans-serif`;
          ctx.textBaseline = 'top'; ctx.fillText(item.text, item.start.x, item.start.y);
        }
        ctx.restore();
      }
    }
  }
  if (typeof module !== 'undefined') module.exports = { AnnotationDocument };
  else root.AnnotationDocument = AnnotationDocument;
})(globalThis);
