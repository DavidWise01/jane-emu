const fs=require('fs'); global.atob=s=>Buffer.from(s,'base64').toString('binary');
const core=require('/home/claude/jane-build/core.js'); const {Jane}=require('/home/claude/jane-build/jane.js'); const {makeWNES}=require('/home/claude/jane-build/wnes.js');
eval(fs.readFileSync('/home/claude/jane-build/wasm_adapter.js','utf8').replace('class WasmNES','global.WasmNES=class WasmNES'));
const rom=fs.readFileSync('/tmp/roms/punchout_e.nes'); const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]);
const G=JSON.parse(fs.readFileSync('/tmp/goals.json'));
(async()=>{
  const js=new core.NES(rom); js.apu.synth=false; js.load(S); const w=new WasmNES(await makeWNES(fs.readFileSync('/home/claude/jane-build/nes.wasm'),rom,core)); w.load(js.save());
  for(const [name,n] of [['JS',js],['WASM',w]]){ const j=new Jane(n); j.goals=G.goals; j.span=G.span;
    let t=Date.now(); let picks=[]; for(let i=0;i<20;i++){ picks.push(j.plan()); } const planMs=(Date.now()-t)/20;
    t=Date.now(); j.discover(); const discMs=Date.now()-t;
    console.log(name.padEnd(5),'one plan',planMs.toFixed(0),'ms · picks',picks.slice(0,6).join(','),'· discovery',(discMs/1000).toFixed(1),'s · theirs',j.goals.theirs.length); }
})();
