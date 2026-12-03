const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cropBounds } = require('../src/geometry.cjs');
test('maps a logical selection to Retina pixels', () => {
  assert.deepEqual(cropBounds({ x: 30, y: 20, width: 200, height: 100 }, { width: 1440, height: 900 }, { width: 2880, height: 1800 }), { x: 60, y: 40, width: 400, height: 200 });
});
test('uses actual source size with mixed DPI and rounded thumbnail dimensions', () => {
  assert.deepEqual(cropBounds({ x: 10, y: 10, width: 100, height: 100 }, { width: 1536, height: 864 }, { width: 1920, height: 1080 }), { x: 12, y: 12, width: 126, height: 126 });
});
test('clamps selection at screen edges', () => {
  assert.deepEqual(cropBounds({ x: -2, y: -4, width: 120, height: 120 }, { width: 100, height: 100 }, { width: 200, height: 200 }), { x: 0, y: 0, width: 200, height: 200 });
});
test('rejects non-finite and empty selections', () => {
  for (const width of [NaN, Infinity, 0, -1]) assert.throws(() => cropBounds({ x: 0, y: 0, width, height: 20 }, { width: 100, height: 100 }, { width: 200, height: 200 }));
});
