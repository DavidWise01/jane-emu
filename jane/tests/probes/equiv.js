const fs=require('fs'); const core=require('/home/claude/jane-build/core.js'); const {makeWNES}=require('./wnes.js');
const rom=fs.readFileSync('/tmp/roms/punchout_e.nes'), wasm=fs.readFileSync('./nes.wasm');
const live=()=>{ const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]); return S; };
function cmp(js,w){ const r=w.ram, f=w.frame; for(let i=0;i<2048;i++) if(js.ram[i]!==r[i]) return 'ram $'+i.toString(16)+' js '+js.ram[i]+' wasm '+r[i];
  for(let i=0;i<61440;i++) if(js.frame[i]!==f[i]) return 'pixel '+i+' js '+js.frame[i]+' wasm '+f[i];
  const v=w.ints(); for(const [k,i] of [['A',0],['X',1],['Y',2],['S',3],['P',4],['PC',5],['cyc',6]]) if(js[k]!==v[i]) return k+' js '+js[k]+' wasm '+v[i]; if(js.frames!==w.frames) return 'frames'; return null; }
(async()=>{
  for(const [name,setup,N] of [['live fight',n=>n.load(live()),3000],['power-on',n=>{},6000]]){
    const js=new core.NES(rom); js.apu.synth=false; setup(js); const w=await makeWNES(wasm,rom,core); w.load(js.save());
    let bad=null, f=0; for(;f<N;f++){ const p=name==='power-on'?((f%90<6)?8:[1,0,2,0,16|1,0,64][Math.floor(f/10)%7]):[1,0,2,0,16|1,0,64,128,32][Math.floor(f/10)%9];
      js.pads[0]=p; w.setPad(p); js.runFrame(); w.runFrame(); bad=cmp(js,w); if(bad) break; }
    console.log((bad?'DEAD':'LIT ').padEnd(5),name+':',bad?('first difference at frame '+f+': '+bad):(N+' frames, RAM + every pixel + CPU registers identical'),'· wasm trap',w.x.get_trap());
    if(name==='live fight'){ const t=Date.now(); for(let i=0;i<3000;i++) js.runFrame(); const tj=(Date.now()-t)/1000; const t2=Date.now(); for(let i=0;i<3000;i++) w.runFrame(); const tw=(Date.now()-t2)/1000;
      console.log('      speed: JS',Math.round(3000/tj),'fps · WASM',Math.round(3000/tw),'fps · ',(tj/tw).toFixed(1)+'x');
      w.ram[0x100]^=1; console.log((cmp(js,w)?'LIT ':'DEAD')+'  KNOWN-BAD: one RAM byte flipped in the WASM copy is caught:',cmp(js,w)); }
  }
})();
