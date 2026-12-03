const {test} = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/selection.js');
const ctx = {save(){},restore(){},measureText(text){return {width:text.length*12};}};
test('horizontal and vertical arrows hit their line and resize one endpoint',()=>{
  const arrow={tool:'arrow',width:4,start:{x:20,y:40},end:{x:120,y:40}};
  assert.equal(G.hitTest(arrow,{x:60,y:42},ctx),true);
  assert.equal(G.hitTest(arrow,{x:60,y:80},ctx),false);
  const result=G.resizeItem(arrow,'end',{x:20,y:160},ctx);
  assert.deepEqual(result.start,arrow.start); assert.equal(result.end.y,160);
  assert.equal(G.hitTest(result,{x:21,y:100},ctx),true);
});
test('moving stays on image and leaves original coordinates unchanged',()=>{
  const rect={tool:'rect',start:{x:10,y:20},end:{x:100,y:80}};
  const result=G.moveItem(rect,-100,200,ctx,{width:200,height:150});
  assert.deepEqual(result.start,{x:0,y:90}); assert.deepEqual(result.end,{x:90,y:150});
  assert.equal(rect.start.x,10);
});
test('text resize changes font size with a fixed opposite corner',()=>{
  const text={tool:'text',width:4,text:'hello',start:{x:30,y:40}};
  const result=G.resizeItem(text,'se',{x:150,y:104.8},ctx);
  assert.ok(result.fontSize>24); assert.deepEqual(result.start,text.start);
  assert.equal(G.hitTest(text,{x:35,y:45},ctx),true);
});
test('freehand highlighter selects by its thick path and includes the brush in bounds',()=>{
  const stroke={tool:'highlight-pen',width:24,points:[{x:50,y:50},{x:100,y:100}],start:{x:50,y:50},end:{x:100,y:100}};
  assert.deepEqual(G.itemBounds(stroke,ctx),{x:38,y:38,width:74,height:74});
  assert.equal(G.hitTest(stroke,{x:75,y:82},ctx,1),true);
  assert.equal(G.hitTest(stroke,{x:50,y:100},ctx,1),false);
  const resized=G.resizeItem(stroke,'se',{x:186,y:186},ctx);
  assert.ok(resized.width>24); assert.ok(resized.points.at(-1).x>100);
  const moved=G.moveItem(stroke,20,10,ctx,{width:300,height:300});
  assert.deepEqual(moved.points[0],{x:70,y:60});
});
