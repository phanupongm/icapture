const REPOSITORY='https://github.com/phanupongm/icapture';
const UPDATE_ENDPOINT='https://api.github.com/repos/phanupongm/icapture/releases/latest';
const CHECK_INTERVAL=6*60*60*1000;
function versionParts(version) {
  if(typeof version!=='string')return null;
  const match=/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  if(!match)return null;
  const parts=match.slice(1).map(Number);return parts.every(Number.isSafeInteger)?parts:null;
}
function isNewerVersion(latest,current) {
  const a=versionParts(latest),b=versionParts(current);if(!a||!b)return false;
  for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]>b[i];}return false;
}
function releaseInfo(data,current,platform,arch) {
  if(!data||data.draft||data.prerelease||!versionParts(data.tag_name))return null;
  const version=versionParts(data.tag_name).join('.'),tag=data.tag_name;
  const name=platform==='win32'?`iCapture-Setup-${version}-Windows-x64.exe`:platform==='darwin'?`iCapture-${version}-macOS-${arch==='arm64'?'arm64':'x64'}.dmg`:null;
  const asset=Array.isArray(data.assets)?data.assets.find(a=>a.name===name&&a.state==='uploaded'&&a.size>1024*1024):null;
  const expected=name?`${REPOSITORY}/releases/download/${encodeURIComponent(tag)}/${name}`:null;
  return {latestVersion:version,available:isNewerVersion(version,current),releaseUrl:`${REPOSITORY}/releases/tag/${encodeURIComponent(tag)}`,downloadUrl:asset?.browser_download_url===expected?expected:null};
}
async function fetchRelease(fetcher,current) {
  const response=await fetcher(UPDATE_ENDPOINT,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{Accept:'application/vnd.github+json','User-Agent':`iCapture/${current}`,'X-GitHub-Api-Version':'2022-11-28'}});
  if(!response.ok)throw Error(response.status===403||response.status===429?'GitHub จำกัดการตรวจชั่วคราว กรุณาลองใหม่ภายหลัง':'ตรวจสอบไม่ได้ กรุณาลองใหม่เมื่อเชื่อมต่ออินเทอร์เน็ต');
  const limit=1024*1024;let text='';
  if(response.body?.getReader){
    const reader=response.body.getReader(),decoder=new TextDecoder();let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('ข้อมูลอัปเดตมีขนาดไม่ถูกต้อง');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();
  }else{text=await response.text();if(text.length>limit)throw Error('ข้อมูลอัปเดตมีขนาดไม่ถูกต้อง');}
  return JSON.parse(text);
}
function createUpdateController({currentVersion,platform,arch,autoCheckUpdates=true,fetcher,persist=async()=>{},onState=()=>{},onAvailable=()=>{},clock=Date.now}) {
  let state={status:'idle',currentVersion,latestVersion:null,releaseUrl:null,downloadUrl:null,lastChecked:null,error:'',autoCheckUpdates};
  let pending=null,lastSuccess=-Infinity,lastAttempt=-Infinity;
  const notified=new Set();
  const getState=()=>({...state});
  const emit=()=>onState(getState());
  function check({manual=false}={}) {
    if(!manual&&!state.autoCheckUpdates)return Promise.resolve(getState());
    if(pending)return pending;
    const now=clock();
    if(now-lastSuccess<(manual?60000:CHECK_INTERVAL)||state.error&&now-lastAttempt<10000)return Promise.resolve(getState());
    const previous=getState();lastAttempt=now;state={...state,status:'checking',error:''};emit();
    pending=(async()=>{
      try {
        const data=await fetchRelease(fetcher,currentVersion),info=releaseInfo(data,currentVersion,platform,arch);
        if(!info)throw Error('ยังไม่มีข้อมูล Release รุ่นเสถียรที่ตรวจสอบได้');
        lastSuccess=clock();
        state={...state,...info,status:info.available?'available':'current',lastChecked:new Date(lastSuccess).toISOString(),error:''};
        if(info.available&&!manual&&!notified.has(info.latestVersion)){notified.add(info.latestVersion);try{onAvailable(getState());}catch{/* Notifications must not break update checks. */}}
      }catch(error){
        state={...state,status:previous.status==='available'?'available':'error',lastChecked:new Date(clock()).toISOString(),error:error.name==='TimeoutError'||error.name==='AbortError'?'ตรวจสอบใช้เวลานานเกินไป กรุณาลองใหม่':error instanceof SyntaxError?'ข้อมูลอัปเดตไม่ถูกต้อง กรุณาลองใหม่ภายหลัง':error.message||'ตรวจสอบอัปเดตไม่ได้'};
      }finally{pending=null;emit();}
      return getState();
    })();return pending;
  }
  async function setAutoCheck(enabled) {
    if(typeof enabled!=='boolean')throw Error('Invalid update preference');
    await persist({autoCheckUpdates:enabled});state={...state,autoCheckUpdates:enabled};emit();return getState();
  }
  return {getState,check,setAutoCheck};
}
module.exports={REPOSITORY,UPDATE_ENDPOINT,CHECK_INTERVAL,versionParts,isNewerVersion,releaseInfo,createUpdateController};
