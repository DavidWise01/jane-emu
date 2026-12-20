// t_nav: hand Jane a game she has never seen and measure how much of it she reaches.
// Game: tests/make_maze.py (60 cells before a locked gate, 37 behind it; the key is a button press, not a place).
// The agent sees pixels only. The TEST reads RAM ($00 x, $01 y, $08 gate) as ground truth and never shows it to her.
// Same total emulated frames for every agent (imagined + real). Agents:
//   NAV       the four-quad loop: explore in an imagined console (WASM), replay the route on the real one (JS core)
//   RANDOM    random buttons on the real console, same stickiness and hold time            (baseline)
//   BLIND     NAV with a blind eye: every screen is the same cell                          (known-bad: must reach less)
//   CORRUPT   NAV walking with every button in the map shifted by one                     (known-bad: steps must miss)
//   NORETURN  NAV whose imagination never jumps back to a remembered cell                 (ablation, reported)
// v2.3: this test keeps the PIXEL eye (it measures the v2.1 loop); t_track.js measures the tracking eye.
// usage: node t_nav.js [seeds=6] [total=36000] [budget=800]
const fs=require('fs'), path=require('path'), cp=require('child_process');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,navSee,NAV_ACTIONS}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(require('os').tmpdir(),'jane_maze.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_maze.py'),ROM]);
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm'));
const SEEDS=+(process.argv[2]||6), TOTAL=+(process.argv[3]||36000), BUDGET=+(process.argv[4]||800), R=8;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
function track(n,S){ S.pos.add(n.ram[0]+','+n.ram[1]); if(n.ram[8]&&S.gateAt<0) S.gateAt=S.frames; if(n.ram[1]>=9) S.behind.add(n.ram[0]+','+n.ram[1]); }
async function wnes(){ return new WasmNES(await makeWNES(wasm,rom,core)); }
async function run(kind,seed){
  const r=rng(seed), S={pos:new Set(),behind:new Set(),gateAt:-1,frames:0,landed:0,missed:0,cycles:0,cells:0};
  if(kind==='RANDOM'){ const ref=new core.NES(rom); ref.apu.synth=false; const n=await wnes(); n.load(ref.save()); for(let i=0;i<10;i++) n.runFrame();
    let a=0; while(S.frames<TOTAL){ if(r()>.75) a=NAV_ACTIONS[Math.floor(r()*NAV_ACTIONS.length)]; n.pads[0]=a; for(let i=0;i<R;i++){ n.runFrame(); S.frames++; track(n,S); } }
    return S; }
  const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame();
  const nav=new Navigator(await wnes(),{rng:r,repeat:R,blind:kind==='BLIND',noReturn:kind==='NORETURN',eye:'pixel'});
  nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0;
  while(S.frames<TOTAL){
    S.frames+=nav.imagine(Math.min(BUDGET,TOTAL-S.frames)); S.cycles++;
    let walk=0;   // then walk as many frames as were imagined: to the nearest new cell, again and again
    while(walk<BUDGET&&S.frames<TOTAL){ let path=nav.route(); if(!path) break;
      if(kind==='CORRUPT') path=path.map(st=>({a:NAV_ACTIONS[(NAV_ACTIONS.indexOf(st.a)+1)%NAV_ACTIONS.length],to:st.to}));   // known-bad: the map's buttons are wrong
      let off=false;
      for(const st of path){ if(S.frames>=TOTAL) break; real.pads[0]=st.a; for(let i=0;i<R;i++){ real.runFrame(); S.frames++; track(real,S); } real.pads[0]=0; for(let i=0;i<nav.S;i++){ real.runFrame(); S.frames++; track(real,S); } walk+=R+nav.S;
        const sig=nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; if(sig===st.to) S.landed++; else { S.missed++; off=true; break; } }   // a·1 after every step; off the map = re-plan
      if(off&&kind==='CORRUPT'&&S.missed>200) break; } }
  S.cells=nav.map.size; return S; }
(async()=>{ const kinds=['NAV','RANDOM','BLIND','CORRUPT','NORETURN'], R_={}; const t0=Date.now();
  for(const k of kinds){ R_[k]=[]; for(let s=1;s<=SEEDS;s++) R_[k].push(await run(k,s)); }
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length, sd=a=>{ const m=mean(a); return Math.sqrt(mean(a.map(x=>(x-m)**2))); };
  const row=k=>{ const P=R_[k].map(s=>s.pos.size), B=R_[k].map(s=>s.behind.size), G=R_[k].filter(s=>s.gateAt>=0).length, L=R_[k].reduce((x,s)=>x+s.landed,0), M=R_[k].reduce((x,s)=>x+s.missed,0);
    return {k,places:mean(P),sd:sd(P),min:Math.min(...P),behind:mean(B),gate:G,landed:L,missed:M,gateFrames:R_[k].filter(s=>s.gateAt>=0).map(s=>s.gateAt)}; };
  const T=kinds.map(row); for(const t of T) console.log(`${t.k.padEnd(9)} places ${t.places.toFixed(1).padStart(5)} ± ${t.sd.toFixed(1).padStart(4)} (min ${t.min})  behind gate ${t.behind.toFixed(1).padStart(4)}  gate opened ${t.gate}/${SEEDS}  steps landed ${t.landed}/${t.landed+t.missed}`);
  const [N,Rn,Bl,Co,Nr]=T, res=[];
  const chk=(name,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+name); };
  chk(`NAV reaches more places than RANDOM in every seed (min ${N.min} vs max ${Math.max(...R_.RANDOM.map(s=>s.pos.size))})`, N.min>Math.max(...R_.RANDOM.map(s=>s.pos.size)));
  chk(`NAV opens the gate in at least ${Math.ceil(SEEDS/2)} of ${SEEDS} seeds (${N.gate})`, N.gate>=Math.ceil(SEEDS/2));
  chk(`every NAV step lands on the cell the map predicted, imagined on WASM and walked on the JS core (${N.landed}/${N.landed+N.missed})`, N.missed===0&&N.landed>0);
  chk(`KNOWN-BAD blind eye reaches less than NAV (${Bl.places.toFixed(1)} vs ${N.places.toFixed(1)})`, Bl.places<N.places);
  chk(`KNOWN-BAD corrupted map: steps stop landing (${Co.missed} of ${Co.landed+Co.missed} missed)`, Co.missed>0);
  console.log(JSON.stringify({seeds:SEEDS,total:TOTAL,budget:BUDGET,sec:Math.round((Date.now()-t0)/1000),rows:T}));
  console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
