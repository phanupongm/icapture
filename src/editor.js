const editorCanvas = document.querySelector('#editor-canvas');
const editorContext = editorCanvas.getContext('2d');
const selectionCanvas = document.querySelector('#selection-canvas');
const selectionContext = selectionCanvas.getContext('2d');
const G = SelectionGeometry;
let editorDocument = new AnnotationDocument();
let editorBase = null, editorDraft = null, editorTool = 'select', editorId = null, editorLoad = 0;
let selectedId = null, editorTransform = null;
let highlightColor = '#ffe45c', drawingColor = '#ff3b45';
let colorOwner = 'drawing';
const isHighlight = tool => tool === 'highlight' || tool === 'highlight-pen';
const isFreehand = tool => tool === 'pen' || tool === 'highlight-pen';
const previewElement = document.querySelector('#preview');
const canvasWrap = document.querySelector('#canvas-wrap');
let editorView = {scale:1,x:0,y:0,fit:true}, viewSize = {width:0,height:0};
let spaceHeld = false, editorPan = null;
function imageSize() { return {width:editorCanvas.width,height:editorCanvas.height}; }
function viewportSize() { return {width:previewElement.clientWidth,height:previewElement.clientHeight}; }
function applyView() {
  editorCanvas.style.width = `${editorCanvas.width*editorView.scale}px`;
  editorCanvas.style.height = `${editorCanvas.height*editorView.scale}px`;
  canvasWrap.style.width = `${editorCanvas.width*editorView.scale}px`;
  canvasWrap.style.height = `${editorCanvas.height*editorView.scale}px`;
  canvasWrap.style.transform = `translate(${editorView.x}px,${editorView.y}px)`;
  document.querySelector('#zoom-level').textContent = `${Math.round(editorView.scale*100)}%`;
  document.querySelector('#zoom-out').disabled = editorView.scale <= Math.min(.05,ViewportGeometry.fitScale(imageSize(),viewportSize()))+.00001;
  document.querySelector('#zoom-in').disabled = editorView.scale >= 8;
  renderSelection();
}
function selectedItem() { return editorDraft?.tool === 'update' ? editorDraft.value : editorDocument.activeItems.find(item => item.id === selectedId); }
function canvasScale() { return editorCanvas.width / Math.max(1, editorCanvas.getBoundingClientRect().width); }
function fitEditor() {
  if (!editorBase) return;
  const size = viewportSize();
  editorView = editorView.fit ? ViewportGeometry.fit(imageSize(),size) : ViewportGeometry.constrain({...editorView,x:editorView.x+(size.width-viewSize.width)/2,y:editorView.y+(size.height-viewSize.height)/2},imageSize(),size);
  viewSize = size; applyView();
}
new ResizeObserver(fitEditor).observe(document.querySelector('#preview'));
function resetEditorView() {
  if (!editorBase || editorDraft || editorTransform || editorPan) return;
  editorView.fit=true; fitEditor();
}
function zoomEditor(factor, client) {
  if (!editorBase || editorDraft || editorTransform || editorPan) return;
  const bounds=previewElement.getBoundingClientRect(), size=viewportSize();
  const anchor=client ? {x:client.x-bounds.left,y:client.y-bounds.top} : {x:size.width/2,y:size.height/2};
  editorView=ViewportGeometry.zoom(editorView,factor,anchor,imageSize(),size); applyView();
}
previewElement.addEventListener('wheel',event=>{
  if(!editorBase || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? previewElement.clientHeight : 1;
  zoomEditor(Math.exp(-Math.max(-180,Math.min(180,event.deltaY*unit))*.002),{x:event.clientX,y:event.clientY});
},{passive:false});
document.querySelector('#zoom-in').addEventListener('click',()=>zoomEditor(1.25));
document.querySelector('#zoom-out').addEventListener('click',()=>zoomEditor(.8));
document.querySelector('#zoom-fit').addEventListener('click',resetEditorView);
document.querySelector('#zoom-level').addEventListener('click',()=>{ if(editorBase) zoomEditor(1/editorView.scale); });
function panCursor() {
  previewElement.classList.toggle('space-held',spaceHeld);
  previewElement.classList.toggle('panning',Boolean(editorPan));
  if(!spaceHeld && !editorPan) editorCanvas.style.cursor=editorTool==='select'?'default':'crosshair';
}
function finishPan() {
  if(editorPan) { const id=editorPan.pointerId; editorPan=null; if(previewElement.hasPointerCapture(id)) previewElement.releasePointerCapture(id); }
  panCursor();
}
previewElement.addEventListener('pointerdown',event=>{
  if(!editorBase || !spaceHeld || event.button!==0 || editorDraft || editorTransform) return;
  event.preventDefault(); event.stopImmediatePropagation(); editorCanvas.focus({preventScroll:true});
  editorPan={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:editorView.x,y:editorView.y};
  previewElement.setPointerCapture(event.pointerId); panCursor();
},{capture:true});
previewElement.addEventListener('pointermove',event=>{
  if(!editorPan || editorPan.pointerId!==event.pointerId) return;
  event.preventDefault(); event.stopImmediatePropagation();
  editorView=ViewportGeometry.constrain({...editorView,fit:false,x:editorPan.x+event.clientX-editorPan.startX,y:editorPan.y+event.clientY-editorPan.startY},imageSize(),viewportSize()); applyView();
},{capture:true});
for(const type of ['pointerup','pointercancel']) previewElement.addEventListener(type,event=>{
  if(editorPan?.pointerId===event.pointerId) { event.preventDefault(); event.stopImmediatePropagation(); finishPan(); }
},{capture:true});
previewElement.addEventListener('lostpointercapture',event=>{ if(event.target===previewElement && editorPan?.pointerId===event.pointerId) finishPan(); });
window.addEventListener('keydown',event=>{
  if(document.querySelector('#settings-dialog')?.open || !editorBase || event.code!=='Space' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  event.preventDefault(); spaceHeld=true; panCursor();
});
window.addEventListener('keyup',event=>{ if(event.code==='Space') { spaceHeld=false; finishPan(); } });
window.addEventListener('blur',()=>{ spaceHeld=false; finishPan(); });
function renderSelection() {
  selectionContext.clearRect(0,0,selectionCanvas.width,selectionCanvas.height);
  const item = selectedItem(); if (!item) return;
  const scale = canvasScale(), b = G.itemBounds(item, editorContext), pad = 5*scale;
  selectionContext.save(); selectionContext.strokeStyle = '#3975ed'; selectionContext.lineWidth = 1.3*scale;
  selectionContext.setLineDash([4*scale,3*scale]);
  selectionContext.strokeRect(b.x-pad,b.y-pad,b.width+pad*2,b.height+pad*2);
  selectionContext.setLineDash([]); selectionContext.fillStyle = '#ffffff';
  for (const handle of G.handles(item,editorContext)) {
    const radius = 4*scale;
    selectionContext.beginPath(); selectionContext.roundRect(handle.x-radius,handle.y-radius,radius*2,radius*2,2*scale); selectionContext.fill(); selectionContext.stroke();
  }
  selectionContext.restore();
}
function syncProperties() {
  const item = selectedItem(); document.querySelector('#delete-object').disabled = !item;
  const textVisible = editorTool === 'text' || editorTool === 'select' && item?.tool === 'text';
  document.querySelector('#text-options').hidden = document.querySelector('#editor-text').hidden = !textVisible;
  document.querySelector('#blur-options').hidden = editorTool !== 'blur' && item?.tool !== 'blur';
  const highlightActive = editorTool === 'highlight' || isHighlight(item?.tool);
  document.querySelector('#highlight-options').hidden = document.querySelector('#highlight-mode-options').hidden = !highlightActive;
  document.querySelector('#highlight-size-options').hidden = !highlightActive || !(item?.tool === 'highlight-pen' || editorTool === 'highlight' && document.querySelector('#highlight-mode').value === 'pen');
  document.querySelector('#stroke-size-options').hidden = highlightActive;
  document.querySelector('#highlight-value').textContent = `${document.querySelector('#highlight-transparency').value}%`;
  document.querySelector('#highlight-size-value').textContent = `${document.querySelector('#highlight-size').value} px`;
  document.querySelector('#selection-label').textContent = item ? ({rect:'กรอบ',arrow:'ลูกศร',text:'ข้อความ',pen:'ปากกา',blur:'เบลอ',highlight:'ไฮไลท์','highlight-pen':'ปากกาไฮไลท์'}[item.tool]+' • ลากเพื่อย้าย / ลากจุดจับเพื่อปรับขนาด') : 'เลือกวัตถุเพื่อย้าย ปรับขนาด หรือลบ';
}
function selectItem(id) {
  selectedId = id; const item = selectedItem();
  if (item) {
    colorOwner = isHighlight(item.tool) ? 'highlight' : 'drawing';
    document.querySelector('#draw-color').value = item.color;
    if (!isHighlight(item.tool)) document.querySelector('#draw-width').value = String(item.width);
    if (item.tool === 'text') document.querySelector('#editor-text').value = item.text;
    if (item.tool === 'blur') document.querySelector('#blur-strength').value = String(item.blur);
    if (isHighlight(item.tool)) {
      document.querySelector('#highlight-transparency').value = String(Math.round((1-(item.opacity ?? .4))*100));
      document.querySelector('#highlight-mode').value = item.tool === 'highlight-pen' ? 'pen' : 'area';
      if(item.tool === 'highlight-pen') document.querySelector('#highlight-size').value=String(Math.round(item.width));
    }
  }
  syncProperties(); renderSelection();
}
function setTool(tool) {
  const color = document.querySelector('#draw-color').value;
  if (colorOwner === 'highlight') highlightColor = color;
  else drawingColor = color;
  editorTool = tool;
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.tool === tool)));
  if (tool !== 'select') selectedId = null;
  if (tool === 'highlight') { document.querySelector('#draw-color').value = highlightColor; colorOwner = 'highlight'; }
  else if (tool !== 'select') { document.querySelector('#draw-color').value = drawingColor; colorOwner = 'drawing'; }
  editorCanvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
  syncProperties(); renderSelection();
}
function renderEditor() {
  if (!editorBase) return;
  editorDocument.draw(editorContext,editorBase,editorDraft);
  document.querySelector('#undo').disabled = !editorDocument.items.length;
  document.querySelector('#redo').disabled = !editorDocument.redoItems.length;
  document.querySelector('#clear-drawing').disabled = !editorDocument.activeItems.length;
  document.querySelector('#image-state').textContent = editorDocument.items.length ? 'พร้อมคัดลอก • การแก้ไขอยู่บนเครื่องคุณ' : 'ภาพต้นฉบับอยู่ใน Clipboard';
  syncProperties(); renderSelection();
}
async function openEditor({url,id}) {
  const load = ++editorLoad;
  document.querySelector('#copy').disabled = document.querySelector('#save').disabled = true;
  const image = new Image(); image.src = url; await image.decode();
  if (load !== editorLoad) return false;
  editorBase = image; editorId = id; editorDraft = editorTransform = null; selectedId = null;
  spaceHeld=false; finishPan(); editorView={scale:1,x:0,y:0,fit:true};
  editorDocument = new AnnotationDocument();
  editorCanvas.width = selectionCanvas.width = image.naturalWidth;
  editorCanvas.height = selectionCanvas.height = image.naturalHeight;
  document.body.classList.add('editing'); document.querySelector('#empty').hidden = true;
  document.querySelector('#editor-toolbar').hidden = false;
  document.querySelector('#canvas-wrap').hidden = editorCanvas.hidden = false;
  document.querySelector('#copy').disabled = document.querySelector('#save').disabled = false;
  setTool('select'); renderEditor(); fitEditor(); return true;
}
function editorPayload() {
  if (!editorBase) throw new Error('ยังไม่มีภาพ');
  editorDocument.draw(editorContext,editorBase);
  const payload = {url:editorCanvas.toDataURL('image/png'),id:editorId}; renderEditor(); return payload;
}
function editorPoint(event) {
  const b = editorCanvas.getBoundingClientRect();
  return {x:Math.max(0,Math.min(editorCanvas.width,(event.clientX-b.left)*editorCanvas.width/b.width)),y:Math.max(0,Math.min(editorCanvas.height,(event.clientY-b.top)*editorCanvas.height/b.height))};
}
function handleAt(item,point) { return G.handles(item,editorContext).find(h => Math.hypot(h.x-point.x,h.y-point.y) <= 9*canvasScale()); }
function itemAt(point) { return editorDocument.activeItems.toReversed().find(item => G.hitTest(item,point,editorContext,6*canvasScale())); }
document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click',() => {
  cancelDrawing(); setTool(button.dataset.tool); if (editorTool === 'text') document.querySelector('#editor-text').focus();
}));
editorCanvas.addEventListener('pointerdown',event => {
  if (!editorBase || spaceHeld || event.button !== 0 || editorDraft || editorTransform) return;
  event.preventDefault(); const point = editorPoint(event);
  if (editorTool === 'select') {
    editorCanvas.focus({preventScroll:true});
    const item = selectedItem(), handle = item && handleAt(item,point);
    const hit = handle ? item : itemAt(point); selectItem(hit?.id ?? null);
    if (hit) { editorTransform = {item:JSON.parse(JSON.stringify(hit)),start:point,handle:handle?.name,pointerId:event.pointerId}; editorCanvas.setPointerCapture(event.pointerId); }
    return;
  }
  const highlightPen = editorTool === 'highlight' && document.querySelector('#highlight-mode').value === 'pen';
  const style = {tool:highlightPen?'highlight-pen':editorTool,color:document.querySelector('#draw-color').value,width:Number(document.querySelector(highlightPen?'#highlight-size':'#draw-width').value),blur:Number(document.querySelector('#blur-strength').value),opacity:1-Number(document.querySelector('#highlight-transparency').value)/100};
  if (editorTool === 'text') {
    const text = document.querySelector('#editor-text').value.trim();
    if (!text) { document.querySelector('#editor-text').focus(); return; }
    const id = editorDocument.add({...style,text,start:point});
    setTool('select'); selectItem(id); editorCanvas.focus({preventScroll:true}); renderEditor(); return;
  }
  editorCanvas.focus({preventScroll:true}); editorCanvas.setPointerCapture(event.pointerId);
  editorDraft = {...style,pointerId:event.pointerId,start:point,end:point,points:[point]}; renderEditor();
});
function extendDrawing(event) {
  if(spaceHeld && !editorTransform && !editorDraft) return;
  const point = editorPoint(event);
  if (editorTransform && editorTransform.pointerId === event.pointerId) {
    const t = editorTransform;
    const value = t.handle ? G.resizeItem(t.item,t.handle,point,editorContext) : G.moveItem(t.item,point.x-t.start.x,point.y-t.start.y,editorContext,editorCanvas);
    editorDraft = {tool:'update',target:t.item.id,value}; renderEditor(); return;
  }
  if (editorDraft && editorDraft.pointerId === event.pointerId) {
    editorDraft.end = point; if (isFreehand(editorDraft.tool)) editorDraft.points.push(point); renderEditor(); return;
  }
  if (editorTool === 'select') {
    const handle = selectedItem() && handleAt(selectedItem(),point);
    editorCanvas.style.cursor = handle ? ({nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize'}[handle.name] || 'crosshair') : itemAt(point) ? 'move' : 'default';
  }
}
editorCanvas.addEventListener('pointermove',extendDrawing);
editorCanvas.addEventListener('pointerup',event => {
  if (editorTransform?.pointerId === event.pointerId) {
    extendDrawing(event);
    const point = editorPoint(event);
    if (Math.hypot(point.x-editorTransform.start.x,point.y-editorTransform.start.y) > .2 && editorDraft?.tool === 'update' && JSON.stringify(editorDraft.value) !== JSON.stringify(editorTransform.item)) editorDocument.update(editorTransform.item.id,editorDraft.value);
    editorDraft = editorTransform = null; renderEditor(); return;
  }
  if (!editorDraft || editorDraft.pointerId !== event.pointerId) return;
  extendDrawing(event); const dx = Math.abs(editorDraft.end.x-editorDraft.start.x), dy = Math.abs(editorDraft.end.y-editorDraft.start.y);
  let id = null;
  if (isFreehand(editorDraft.tool) || (editorDraft.tool === 'arrow' ? Math.hypot(dx,dy)>=2 : dx>=1 && dy>=1)) id = editorDocument.add(editorDraft);
  const tool = editorDraft.tool;
  editorDraft = null;
  if (id && !isFreehand(tool)) { setTool('select'); selectItem(id); }
  else if (isFreehand(tool)) selectedId = null;
  renderEditor();
});
function cancelDrawing() { editorDraft = editorTransform = null; renderEditor(); }
editorCanvas.addEventListener('pointercancel',cancelDrawing);
editorCanvas.addEventListener('lostpointercapture',() => { if (editorTransform || editorDraft) cancelDrawing(); });
editorCanvas.addEventListener('dblclick',() => { if (selectedItem()?.tool === 'text') { document.querySelector('#editor-text').focus(); document.querySelector('#editor-text').select(); } });
document.querySelector('#editor-text').addEventListener('keydown',event => { if (event.key === 'Enter') { event.preventDefault(); editorCanvas.focus(); } });
function deleteSelection() { if (selectedId !== null) { cancelDrawing(); editorDocument.remove(selectedId); selectedId = null; renderEditor(); } }
document.querySelector('#delete-object').addEventListener('click',deleteSelection);
const highlightTransparency = document.querySelector('#highlight-transparency');
highlightTransparency.addEventListener('input',() => {
  document.querySelector('#highlight-value').textContent = `${highlightTransparency.value}%`;
  const item = selectedItem();
  if (editorTool === 'select' && isHighlight(item?.tool)) {
    editorDraft = {tool:'update',target:item.id,value:{...item,opacity:1-Number(highlightTransparency.value)/100}};
    renderEditor();
  }
});
highlightTransparency.addEventListener('change',() => {
  const item = selectedItem();
  if (editorTool !== 'select' || !isHighlight(item?.tool)) return;
  const value = {...item,opacity:1-Number(highlightTransparency.value)/100};
  const original = editorDocument.activeItems.find(i=>i.id===item.id);
  editorDraft = null;
  if (value.opacity !== original?.opacity) editorDocument.update(item.id,value);
  renderEditor();
});
document.querySelector('#highlight-mode').addEventListener('change',()=>{ cancelDrawing(); setTool('highlight'); });
document.querySelector('#highlight-size').addEventListener('input',()=>{
  document.querySelector('#highlight-size-value').textContent=`${document.querySelector('#highlight-size').value} px`;
});
for (const [selector,property] of [['#draw-color','color'],['#draw-width','width'],['#highlight-size','width'],['#blur-strength','blur'],['#editor-text','text']]) {
  document.querySelector(selector).addEventListener('change',event => {
    const item = selectedItem(); if (editorTool !== 'select' || !item || property === 'text' && item.tool !== 'text') return;
    const value = ['width','blur'].includes(property) ? Number(event.target.value) : event.target.value;
    if (property === 'text' && !value.trim()) return;
    editorDocument.update(item.id,{...item,[property]:value}); renderEditor();
  });
}
document.querySelector('#undo').addEventListener('click',() => { cancelDrawing(); editorDocument.undo(); selectedId=null; renderEditor(); });
document.querySelector('#redo').addEventListener('click',() => { cancelDrawing(); editorDocument.redo(); selectedId=null; renderEditor(); });
document.querySelector('#clear-drawing').addEventListener('click',() => { cancelDrawing(); editorDocument.clear(); selectedId=null; renderEditor(); });
document.querySelector('#new-capture').addEventListener('click',() => document.querySelector('#capture').click());
window.addEventListener('keydown',event => {
  if (document.querySelector('#settings-dialog')?.open || !editorBase || event.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  if (event.key === 'Escape') { cancelDrawing(); selectItem(null); }
  if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteSelection(); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault(); cancelDrawing(); selectedId=null;
    if (event.shiftKey) editorDocument.redo(); else editorDocument.undo(); renderEditor();
  }
});
