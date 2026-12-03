function cropBounds(selection, viewport, image) {
  if (![selection.x, selection.y, selection.width, selection.height, viewport.width, viewport.height, image.width, image.height].every(Number.isFinite) || viewport.width <= 0 || viewport.height <= 0 || image.width <= 0 || image.height <= 0 || selection.width < 1 || selection.height < 1) {
    throw new Error('พื้นที่ที่เลือกไม่ถูกต้อง');
  }
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const x = clamp(Math.floor(selection.x * image.width / viewport.width), 0, image.width - 1);
  const y = clamp(Math.floor(selection.y * image.height / viewport.height), 0, image.height - 1);
  const right = clamp(Math.ceil((selection.x + selection.width) * image.width / viewport.width), x + 1, image.width);
  const bottom = clamp(Math.ceil((selection.y + selection.height) * image.height / viewport.height), y + 1, image.height);
  return { x, y, width: right - x, height: bottom - y };
}
module.exports = { cropBounds };
