(function (root) {
  const clone = item => JSON.parse(JSON.stringify(item));
  function itemBounds(item, ctx) {
    if (item.tool === 'text') {
      const size = item.fontSize || Math.max(18, item.width * 6);
      ctx.save(); ctx.font = `${size}px "Segoe UI", Tahoma, sans-serif`;
      const width = Math.max(8, ctx.measureText(item.text).width); ctx.restore();
      return { x: item.start.x, y: item.start.y, width, height: size * 1.35 };
    }
    const points = item.tool === 'pen' || item.tool === 'highlight-pen' ? item.points : [item.start, item.end];
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    const pad = item.tool === 'highlight-pen' ? item.width/2 : 0;
    return { x:x-pad, y:y-pad, width: Math.max(...xs)-x+pad*2, height: Math.max(...ys)-y+pad*2 };
  }
  function handles(item, ctx) {
    if (item.tool === 'arrow') return [{ name: 'start', ...item.start }, { name: 'end', ...item.end }];
    const b = itemBounds(item, ctx);
    return [{ name: 'nw', x: b.x, y: b.y }, { name: 'ne', x: b.x + b.width, y: b.y }, { name: 'se', x: b.x + b.width, y: b.y + b.height }, { name: 'sw', x: b.x, y: b.y + b.height }];
  }
  function segmentDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((p.x-a.x)*dx+(p.y-a.y)*dy)/length)) : 0;
    return Math.hypot(p.x-a.x-t*dx, p.y-a.y-t*dy);
  }
  function hitTest(item, point, ctx, tolerance = 8) {
    if (item.tool === 'arrow') return segmentDistance(point, item.start, item.end) <= Math.max(tolerance, item.width * 2);
    if (item.tool === 'pen' || item.tool === 'highlight-pen') return item.points.some((p, i) => segmentDistance(point, p, item.points[Math.max(0, i-1)]) <= tolerance + item.width/2);
    const b = itemBounds(item, ctx);
    return point.x >= b.x-tolerance && point.x <= b.x+b.width+tolerance && point.y >= b.y-tolerance && point.y <= b.y+b.height+tolerance;
  }
  function moveItem(item, dx, dy, ctx, canvas) {
    const b = itemBounds(item, ctx), result = clone(item);
    dx = Math.max(-b.x, Math.min(canvas.width-b.x-b.width, dx));
    dy = Math.max(-b.y, Math.min(canvas.height-b.y-b.height, dy));
    const move = p => ({ x: p.x+dx, y: p.y+dy });
    if (result.points) result.points = result.points.map(move);
    if (result.start) result.start = move(result.start);
    if (result.end) result.end = move(result.end);
    return result;
  }
  function resizeItem(item, handle, point, ctx) {
    const result = clone(item);
    if (item.tool === 'arrow') { result[handle] = point; return result; }
    const b = itemBounds(item, ctx);
    const anchor = { x: handle.includes('w') ? b.x+b.width : b.x, y: handle.includes('n') ? b.y+b.height : b.y };
    let width = Math.max(4, Math.abs(point.x-anchor.x)), height = Math.max(4, Math.abs(point.y-anchor.y));
    if (item.tool === 'text') {
      const font = item.fontSize || Math.max(18, item.width*6);
      const scale = Math.hypot(width,height)/Math.max(1,Math.hypot(b.width,b.height));
      result.fontSize = Math.max(8, Math.min(512,font*scale));
      const ratio = result.fontSize/font; width = b.width*ratio; height = b.height*ratio;
      result.start = { x: handle.includes('w') ? anchor.x-width : anchor.x, y: handle.includes('n') ? anchor.y-height : anchor.y };
    } else {
      const x = handle.includes('w') ? anchor.x-width : anchor.x, y = handle.includes('n') ? anchor.y-height : anchor.y;
      if (item.tool === 'pen' || item.tool === 'highlight-pen') {
        result.points = item.points.map(p => ({ x: x+(p.x-b.x)/Math.max(1,b.width)*width, y: y+(p.y-b.y)/Math.max(1,b.height)*height }));
        if(item.tool==='highlight-pen') result.width=Math.max(4,Math.min(256,item.width*Math.sqrt(width/Math.max(1,b.width)*height/Math.max(1,b.height))));
      }
      else { result.start = {x,y}; result.end = {x:x+width,y:y+height}; }
    }
    return result;
  }
  const api = { itemBounds, handles, hitTest, moveItem, resizeItem };
  if (typeof module !== 'undefined') module.exports = api;
  else root.SelectionGeometry = api;
})(globalThis);
