// blargg instr_test-v5: the ROM writes status to $6000 (0x80 = running, then the result code; 0 = passed), signature DE B0 61 at $6001, text from $6004.
const fs=require('fs'); const {NES}=require('../src/core.js');
function run(f,maxFrames=6000){ const n=new NES(fs.readFileSync(f)); let st=-1;
  for(let fr=0;fr<maxFrames;fr++){ n.runFrame(); const r=n.map.prgRam; if(r[1]===0xde&&r[2]===0xb0&&r[3]===0x61&&r[0]!==0x80){ st=r[0]; break; } if(r[0]===0x81&&fr%60===0){ n.reset(); } }
  let txt=''; const r=n.map.prgRam; for(let i=4;i<1000&&r[i];i++) txt+=String.fromCharCode(r[i]); return {st,txt:txt.trim().replace(/\s+/g,' ').slice(0,120)}; }
const files=['official_only.nes',...fs.readdirSync((process.env.NTR||'/tmp/ntr')+'/instr_test-v5/rom_singles').map(x=>'rom_singles/'+x)];
let pass=0; for(const f of files){ const r=run((process.env.NTR||'/tmp/ntr')+'/instr_test-v5/'+f); if(r.st===0) pass++; console.log((r.st===0?'PASS ':'FAIL ')+f.padEnd(28)+' code '+r.st+' · '+r.txt); }
console.log(pass+'/'+files.length+' blargg ROMs pass');
