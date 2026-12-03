const {test}=require('node:test');
const assert=require('node:assert/strict');
const V=require('../src/viewport.js');
const image={width:4000,height:3000}, viewport={width:1000,height:700};
test('large image fits with padding and small images remain at native size',()=>{
  const fit=V.fit(image,viewport);
  assert.equal(fit.scale,.22); assert.equal(fit.y,20);
  const small=V.fit({width:100,height:80},viewport);
  assert.equal(small.scale,1); assert.equal(small.x,450);
});
test('zoom preserves image coordinate underneath the pointer',()=>{
  const old={scale:.5,x:-200,y:-200,fit:false}, anchor={x:420,y:260};
  const next=V.zoom(old,1.5,anchor,image,viewport);
  assert.ok(Math.abs((anchor.x-old.x)/old.scale-(anchor.x-next.x)/next.scale)<.0001);
  assert.ok(Math.abs((anchor.y-old.y)/old.scale-(anchor.y-next.y)/next.scale)<.0001);
});
test('zoom limits and panning keep the image reachable',()=>{
  const view=V.zoom({scale:1,x:0,y:0},100,{x:500,y:350},image,viewport);
  assert.equal(view.scale,8);
  const pan=V.constrain({...view,x:99999,y:-99999},image,viewport);
  assert.equal(pan.x,20); assert.equal(pan.y,viewport.height-image.height*8-20);
  const small=V.zoom(view,.000001,{x:500,y:350},image,viewport);
  assert.equal(small.scale,.05); assert.equal(small.x,400);
});
