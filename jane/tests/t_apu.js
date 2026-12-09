const fs=require('fs'); const {NES}=require('../src/core.js'); const D=(process.env.NTR||'/tmp/ntr')+'/apu_test/';
function run(f){ const n=new NES(fs.readFileSync(f)); let st=-1; for(let fr=0;fr<3000;fr++){ n.runFrame(); const r=n.map.prgRam; if(r[1]===0xde&&r[2]===0xb0&&r[3]===0x61&&r[0]!==0x80){ st=r[0]; break; } }
  let t=''; const r=n.map.prgRam; for(let i=4;i<600&&r[i];i++) t+=String.fromCharCode(r[i]); return {st,t:t.trim().replace(/\s+/g,' ').slice(0,110)}; }
const files=fs.readdirSync(D+'rom_singles').map(x=>'rom_singles/'+x); let pass=0;
for(const f of files){ const r=run(D+f); if(r.st===0) pass++; console.log((r.st===0?'PASS ':'FAIL ')+f.padEnd(30)+' code '+r.st+' · '+r.t); }
console.log(pass+'/'+files.length+' blargg APU ROMs pass');
