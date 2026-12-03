(function(root) {
  function fitScale(image, viewport) { return Math.max(.001, Math.min(1,(viewport.width-40)/image.width,(viewport.height-40)/image.height)); }
  function constrain(view, image, viewport) {
    const width=image.width*view.scale, height=image.height*view.scale;
    const axis=(position,size,available) => size<=available-40 ? (available-size)/2 : Math.max(available-size-20,Math.min(20,position));
    return {...view,x:axis(view.x,width,viewport.width),y:axis(view.y,height,viewport.height)};
  }
  function fit(image, viewport) {
    return constrain({scale:fitScale(image,viewport),x:0,y:0,fit:true},image,viewport);
  }
  function zoom(view, factor, anchor, image, viewport) {
    const scale=Math.max(Math.min(.05,fitScale(image,viewport)),Math.min(8,view.scale*factor));
    return constrain({scale,x:anchor.x-(anchor.x-view.x)*scale/view.scale,y:anchor.y-(anchor.y-view.y)*scale/view.scale,fit:false},image,viewport);
  }
  const api={fitScale,constrain,fit,zoom};
  if(typeof module!=='undefined') module.exports=api; else root.ViewportGeometry=api;
})(globalThis);
