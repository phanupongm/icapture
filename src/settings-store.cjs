const fs=require('node:fs/promises');
const path=require('node:path');
function createSettingsStore(file) {
  let writes=Promise.resolve();
  async function read() {
    try { const value=JSON.parse(await fs.readFile(file,'utf8'));return value&&typeof value==='object'&&!Array.isArray(value)?value:{}; }
    catch(error){if(error.code==='ENOENT'||error instanceof SyntaxError)return {};throw error;}
  }
  function update(patch) {
    const write=writes.then(async()=>{
      const next={...await read(),...patch};
      await fs.mkdir(path.dirname(file),{recursive:true});
      await fs.writeFile(`${file}.tmp`,JSON.stringify(next),'utf8');
      await fs.rename(`${file}.tmp`,file);return next;
    });
    writes=write.catch(()=>{});return write;
  }
  return {read,update};
}
module.exports={createSettingsStore};
