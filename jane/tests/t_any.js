// t_any (v2.4): "Jane should be able to play any game". The test cartridge now behaves like a real one: a TITLE screen that waits for START,
// and an animated backdrop. Nothing about it is given to her: no reward, no addresses, no "press START" rule.
//   NAV       v2.4 buttons (adds START, SELECT, B+direction)
//   NAV-V23   v2.3 buttons (no START)                        known-bad: must stay on the title screen
//   RANDOM    random v2.4 buttons                           baseline
//   NAV-PLAIN v2.4 buttons on the animated maze with no title, to see what the bigger button set costs
// RAM $00/$01/$10 are read by the TEST only. usage: node t_any.js [seeds=2] [total=36000]
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,NAV_ACTIONS,NAV_ACTIONS_V23}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROMS={title:path.join(os.tmpdir(),'jane_maze_title.nes'),plain:path.join(os.tmpdir(),'jane_maze_anim.nes')};
cp.execFileSync('python3',[path.join(__dirname,'make_maze.py'),ROMS.title,'--animate','--title']); cp.execFileSync('python3',[path.join(__dirname,'make_maze.py'),ROMS.plain,'--animate']);
const wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), SEEDS=+(process.argv[2]||2), TOTAL=+(process.argv[3]||36000), BUDGET=800, R=8;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
async function run(kind,seed){ const rom=fs.readFileSync(kind==='NAV-PLAIN'?ROMS.plain:ROMS.title), r=rng(seed), S={pos:new Set(),frames:0,landed:0,missed:0,startedAt:-1};
  const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame(); const mk=async()=>new WasmNES(await makeWNES(wasm,rom,core));
  const track=n=>{ if(kind==='NAV-PLAIN'||n.ram[0x10]){ S.pos.add(n.ram[0]+','+n.ram[1]); if(S.startedAt<0) S.startedAt=S.frames; } };
  if(kind==='RANDOM'){ const n=await mk(); n.load(real.save()); let a=0; while(S.frames<TOTAL){ if(r()>.75) a=NAV_ACTIONS[Math.floor(r()*NAV_ACTIONS.length)]; n.pads[0]=a; for(let i=0;i<R;i++){ n.runFrame(); S.frames++; track(n); } } return S; }
  const nav=new Navigator(await mk(),{rng:r,repeat:R,actions:kind==='NAV-V23'?NAV_ACTIONS_V23:NAV_ACTIONS}); nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0;
  while(S.frames<TOTAL){ S.frames+=nav.imagine(Math.min(BUDGET,TOTAL-S.frames)); let walk=0;
    if(!nav.tr.T.length){ nav.tr.probes=0; nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; nav.extra=0; }   // as the page does
    while(walk<BUDGET&&S.frames<TOTAL){ const p=nav.route(); if(!p) break;
      for(const st of p){ if(S.frames>=TOTAL) break; real.pads[0]=st.a; for(let i=0;i<R;i++){ real.runFrame(); S.frames++; track(real); } real.pads[0]=0; for(let i=0;i<nav.S;i++){ real.runFrame(); S.frames++; track(real); } walk+=R+nav.S;
        const got=nav.see(real.save(),real.frame,real.ram); if(got===st.to) S.landed++; else { S.missed++; nav.noteMiss(st.to,got); break; } } } }
  S.tracked=nav.tr.T.slice(); S.struck=nav.struck||[]; return S; }
(async()=>{ const t0=Date.now(), out={}, mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  for(const kind of ['NAV','NAV-V23','RANDOM','NAV-PLAIN']){ const rs=[]; for(let s=1;s<=SEEDS;s++) rs.push(await run(kind,s)); out[kind]=rs; const P=rs.map(x=>x.pos.size);
    console.log(`${kind.padEnd(10)} places ${mean(P).toFixed(1).padStart(5)} (min ${Math.min(...P)})  got past the title in ${rs.filter(x=>x.startedAt>=0).length}/${SEEDS} (frame ${rs.map(x=>x.startedAt).join(', ')})  steps ${rs.reduce((x,y)=>x+y.landed,0)}/${rs.reduce((x,y)=>x+y.landed+y.missed,0)}`+(rs[0].tracked?`  tracking ${rs[0].tracked.map(i=>'$'+i.toString(16).padStart(2,'0')).join(' ')}  struck out ${rs[0].struck.map(i=>'$'+i.toString(16).padStart(2,'0')).join(' ')}`:'')); }
  const P=k=>out[k].map(x=>x.pos.size), res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); };
  chk('she gets past the title screen by herself in every seed (nobody told her about START)', out.NAV.every(s=>s.startedAt>=0));
  chk(`KNOWN-BAD without START she never leaves the title screen (${mean(P('NAV-V23'))} places)`, out['NAV-V23'].every(s=>s.startedAt<0));
  chk(`with a title screen she still explores the maze (${mean(P('NAV')).toFixed(1)} places)`, mean(P('NAV'))>=30);
  chk(`she tracks the "game started" byte $10 she found herself`, out.NAV.every(s=>s.tracked.includes(0x10)));
  chk('steps land as predicted (at least 99%)', ['NAV','NAV-PLAIN'].every(k=>{ const l=out[k].reduce((x,y)=>x+y.landed,0), m=out[k].reduce((x,y)=>x+y.missed,0); return l>0&&m<=0.01*(l+m); }));
  console.log(`  NAV vs RANDOM on the title maze: ${mean(P('NAV')).toFixed(1)} vs ${mean(P('RANDOM')).toFixed(1)}  ·  bigger button set on the plain animated maze: ${mean(P('NAV-PLAIN')).toFixed(1)} (v2.3 set measured 65.0)`);
  console.log(JSON.stringify({seeds:SEEDS,total:TOTAL,sec:Math.round((Date.now()-t0)/1000)})); console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
