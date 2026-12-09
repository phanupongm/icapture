const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { version } = require('../package.json');
const directory = path.resolve(process.argv[2] || 'release-assets');
const expected = [
  `iCapture-Setup-${version}-Windows-x64.exe`,
  `iCapture-Portable-${version}-Windows-x64.exe`,
  `iCapture-${version}-macOS-arm64.dmg`,
  `iCapture-${version}-macOS-x64.dmg`,
  'icapture-demo.gif'
].sort();
async function main() {
  if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `v${version}`) throw new Error('Release tag must match package.json version');
  const checksums = [];
  for (const name of expected) {
    const file = path.join(directory, name);
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size < 1024 * 1024) throw new Error(`Missing or incomplete installer: ${name}`);
    const handle = await fs.promises.open(file, 'r');
    try {
      const magic = Buffer.alloc(6),isGif=name.endsWith('.gif'),isExe=name.endsWith('.exe');
      await handle.read(magic, 0, isGif?6:isExe?2:4, isGif||isExe?0:stat.size-512);
      if (isGif ? !/^GIF8[79]a$/.test(magic.toString()) : isExe ? magic.subarray(0,2).toString() !== 'MZ' : magic.subarray(0,4).toString() !== 'koly') throw new Error(`Invalid release asset format: ${name}`);
    } finally { await handle.close(); }
    const hash = createHash('sha256');
    for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
    checksums.push(`${hash.digest('hex')}  ${name}`);
    console.log(`Verified ${name} (${stat.size} bytes)`);
  }
  await fs.promises.writeFile(path.join(directory, 'SHA256SUMS.txt'), checksums.join('\n') + '\n');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
