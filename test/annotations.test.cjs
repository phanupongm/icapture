const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AnnotationDocument } = require('../src/annotations.js');
test('undo and redo preserve drawing order and a new drawing drops the redo branch', () => {
  const doc = new AnnotationDocument();
  doc.add({ tool: 'rect' }); doc.add({ tool: 'pen' }); doc.undo();
  assert.deepEqual(doc.items.map(i => i.tool), ['rect']);
  doc.redo(); assert.deepEqual(doc.items.map(i => i.tool), ['rect', 'pen']);
  doc.undo(); doc.add({ tool: 'text' }); doc.redo();
  assert.deepEqual(doc.items.map(i => i.tool), ['rect', 'text']);
});
test('clearing can be undone without losing existing annotations', () => {
  const doc = new AnnotationDocument(); doc.add({ tool: 'pen' }); doc.clear();
  assert.equal(doc.items.at(-1).tool, 'clear');
  doc.undo(); assert.equal(doc.items.at(-1).tool, 'pen');
  doc.redo(); assert.equal(doc.items.at(-1).tool, 'clear');
});
test('moving, deleting and undoing preserve identity, layer order and original geometry', () => {
  const doc = new AnnotationDocument();
  const original = { tool:'rect', start:{x:10,y:20}, end:{x:100,y:80} };
  const id = doc.add(original); const textId = doc.add({tool:'text',text:'hello'});
  doc.update(id,{...doc.activeItems[0],start:{x:40,y:50}});
  assert.deepEqual(doc.activeItems.map(i=>i.id),[id,textId]);
  assert.equal(doc.activeItems[0].start.x,40); assert.equal(original.start.x,10);
  doc.remove(id); assert.deepEqual(doc.activeItems.map(i=>i.id),[textId]);
  doc.undo(); assert.equal(doc.activeItems[0].start.x,40);
  doc.undo(); assert.equal(doc.activeItems[0].start.x,10);
  doc.redo(); assert.equal(doc.activeItems[0].start.x,40);
  doc.clear(); assert.equal(doc.activeItems.length,0);
  doc.undo(); assert.equal(doc.activeItems.length,2);
});
