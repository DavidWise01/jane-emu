// one bout, headless, on the WASM core: node grid.js CONFIG START  ->  one JSON line. Truth (test-only): Joe's health $398.
const fs=require('fs'); global.atob=s=>Buffer.from(s,'base64').toString('binary');
const B='/home/claude/jane-build/'; const core=require(B+'core.js'); const {makeWNES}=require(B+'wnes.js');
eval(fs.readFileSync(B+'wasm_adapter.js','utf8').replace('class WasmNES','global.WasmNES=class WasmNES'));
const cfg=process.argv[2], start=+process.argv[3], GAME=2700;
const {Jane}=require(/^(OLD|FAST|H24|NOMASH)/.test(cfg)?B+'jane_v16.js':B+'jane.js');
(async()=>{
  const rom=fs.readFileSync('/tmp/roms/punchout_e.nes'); const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]);
  const js=new core.NES(rom); js.apu.synth=false; js.load(S); for(let i=0;i<start*180;i++){ js.pads[0]=0; js.runFrame(); }   // starting point: 3 s apart
  const n=new WasmNES(await makeWNES(fs.readFileSync(B+'nes.wasm'),rom,core)); n.load(js.save());
  const G=JSON.parse(fs.readFileSync('/tmp/goals.json')); const j=new Jane(n); j.goals=G.goals; j.span=G.span;
  const W=cfg==='OLD'?16:+cfg.split('-')[1]; if(!/^(OLD|FAST|H24|NOMASH)/.test(cfg)) j.every=W;
  if(cfg.startsWith('FAST')){ j.H=24; j.P=j.P.filter(m=>m.name!=='mash'); }
  if(cfg.startsWith('H24')){ j.H=24; } if(cfg.startsWith('NOMASH')){ j.P=j.P.filter(m=>m.name!=='mash'); }   /* lighter thinking: 24 frames ahead, no mash */
  { const t1=Date.now(); for(let i=0;i<10;i++) j.plan(); n.load(js.save()); global.PLANMS=(Date.now()-t1)/10; }
  let cur=0,t0=0,next=0, dmg=0, kd=0, zero=0, prev=n.ram[0x398], picks={}; const t=Date.now();
  for(let f=0;f<GAME;f++){
    if(f>=next){ const best=j.plan(); cur=best; t0=f; picks[j.P[best].name]=(picks[j.P[best].name]||0)+1; next=f+Math.max(W,j.P[best].pat.length); }
    const pat=j.P[cur].pat; n.pads[0]=pat[(f-t0)%pat.length]; n.runFrame();
    const joe=n.ram[0x398]; if(joe<prev&&prev-joe<60) dmg+=prev-joe; prev=joe; if(joe===0){ if(++zero===48) kd++; } else zero=0; }
  console.log(JSON.stringify({cfg,start,dmg,kd,planMs:Math.round(PLANMS),picks,s:Math.round((Date.now()-t)/1000)}));
})();
