// t_reflex (v3.6): ROBUSTIFY. Jane explores the SMB3-like cartridge (intro, title, a map that moves, a walker) with the memory eye until
// she has been into the level; then a small network is trained from her map (DAgger) and plays ALONE from power-on: no map to choose,
// no save states, no imagining. Truth (read only here): RAM $08 = inside the level.
//   1  a goal is chosen from her map without being told (the deepest doorway reachable from power-on) and it IS the level
//   2  the reflex alone gets into the level on >= 80% of 20 runs from power-on, each after a random 0-30 frame wait, 5% sticky presses
//   3  it is fast: it plays in real time (a decision costs well under a frame)
// Known-bad: an untrained network (same shape, random weights) must get in on <= 10% of the same 20 runs.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,Robustify,Reflex,reflexObs,REFLEX_IN}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary')); eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_reflex.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), SEED=+(process.argv[2]||1);
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
(async()=>{ const t0=Date.now(); const real=new core.NES(rom); real.apu.synth=false; const sim=new WasmNES(await makeWNES(wasm,rom,core)); sim.load(real.save());
  const nav=new Navigator(sim,{rng:rng(SEED),eye:'view'}); nav.see(real.save(),real.frame,real.ram); let frames=0;
  while(frames<40000&&!real.ram[8]){ frames+=nav.imagine(800); let walk=0; while(walk<800&&!real.ram[8]){ const p=nav.route(); if(!p) break; for(const st of p){ const f=nav.act(real,st.a); walk+=f; frames+=f; const g=nav.see(real.save(),real.frame,real.ram); const r=nav.landed(st,g); if(real.ram[8]) break; if(r==='miss') break; } } }   // the step into the level is seen and written down like any other
  console.log(`  explored: into the level at frame ${frames}, map ${nav.map.size} places`);
  const R=new Robustify(nav,{rng:rng(SEED+9),rounds:5,episodes:12,epochs:25});
  if(process.env.DEBUG){ let got=0; for(let i=0;i<8;i++){ const n=sim; n.load(R.start); const w=i*4; for(let f=0;f<w;f++) n.runFrame(); const path=[]; let ok=false;
      for(let st=0;st<80;st++){ const k=nav.look(n); if(k===R.goal){ ok=true; break; } const t=R.T.get(k)||R.R.get(k.split(':')[0]); path.push((t?'d'+t.d:'?')+'@'+k.slice(-12)+'/st'+n.ram[0x10]); if(!t||t.a==null) break; nav.act(n,t.a); }
      if(ok) got++; console.log('  teacher run wait',w,ok?'GOT':'lost',path.slice(-4).join(' ')); } console.log('  teacher alone',got,'/8; start key',nav.startKeyNow(),'in T',R.T.has(nav.startKeyNow())); process.exit(0); }
  let inLevel=false; if(R.goal){ sim.load(nav.map.get(R.goal).s); inLevel=!!sim.ram[8]; }
  chk(`1  goal chosen from her map: ${R.goal} (inside the level: ${inLevel})${R.why?' · '+R.why:''}`, inLevel);
  const tt=Date.now(); while(!R.tick(1e9)); console.log('  training:',JSON.stringify(R.log),'·',((Date.now()-tt)/1000).toFixed(1)+' s');
  // evaluate on the REAL core (JS), from power-on: no save states, no map choosing; RAM $08 = truth
  const play=async(net,n)=>{ let ok=0, steps=[], ms=0, dec=0; const r=rng(77);
    for(let e=0;e<n;e++){ const c=new core.NES(rom); c.apu.synth=false; const w=Math.floor(r()*31); for(let f=0;f<10+w;f++) c.runFrame(); let prev=0;
      for(let s=0;s<200&&!c.ram[8];s++){ const t=performance.now(), {p}=net.forward(reflexObs(c,nav.vw)); let bi=0; for(let i=1;i<p.length;i++) if(p[i]>p[bi]) bi=i; ms+=performance.now()-t; dec++;
        let a=nav.A[bi]; if(r()<.05) a=prev; prev=a; nav.act(c,a); if(c.ram[8]){ ok++; steps.push(s+1); } } }
    return {ok,n,steps,msPerDecision:ms/dec}; };
  if(process.env.DEBUG2){ const c=new core.NES(rom); c.apu.synth=false; for(let f=0;f<10;f++) c.runFrame(); const tr=[];
    for(let st=0;st<60&&!c.ram[8];st++){ const {p}=R.net.forward(reflexObs(c,nav.vw)); let bi=0; for(let i=1;i<p.length;i++) if(p[i]>p[bi]) bi=i; const k=nav.look(c), t=R.T.get(k)||R.R.get(k.split(':')[0]);
      tr.push(`st${c.ram[0x10]}(${c.ram[0]},${c.ram[1]}) net:${nav.A[bi]}(${p[bi].toFixed(2)}) teacher:${t?t.a:'?'}`); nav.act(c,nav.A[bi]); } console.log(tr.join('\n')); process.exit(0); }
  const good=await play(R.net,20), bad=await play(new Reflex(REFLEX_IN,64,nav.A.length,rng(5)),20);
  chk(`2  the reflex ALONE got into the level ${good.ok}/20 times from power-on (random 0-30 frame wait, 5% sticky presses) · steps ${JSON.stringify(good.steps)}`, good.ok>=16);
  chk(`3  a decision costs ${good.msPerDecision.toFixed(3)} ms (a frame is 16.7 ms)`, good.msPerDecision<2);
  chk(`known-bad: an untrained network got in ${bad.ok}/20 times (must be <= 2)`, bad.ok<=2);
  console.log(`  ${(Date.now()-t0)/1000|0} s · ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
