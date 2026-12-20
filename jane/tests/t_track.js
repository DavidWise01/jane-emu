// t_track (v2.3): explore and track with NO reward. The agent is told nothing about the game: no goal, no score, no addresses.
// It finds the memory it controls by itself (press nothing vs press each button) and calls that "where am I".
// Two mazes from make_maze.py: plain, and ANIMATED (the backdrop colour changes every frame, as a real game's map shimmers).
//   TRACK   the tracking eye (memory it moves itself)
//   PIXEL   the v2.2 eye (pixels)        known-bad on the animated maze: standing still looks like 16 places
//   RANDOM  random buttons                baseline
// Same total emulated frames for every agent, probes included. RAM $00/$01 are read by the TEST only, as ground truth.
// usage: node t_track.js [seeds=2] [total=20000] [budget=800]
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,NAV_ACTIONS}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROMS={plain:path.join(os.tmpdir(),'jane_maze.nes'),animated:path.join(os.tmpdir(),'jane_maze_anim.nes')};
cp.execFileSync('python3',[path.join(__dirname,'make_maze.py'),ROMS.plain]); cp.execFileSync('python3',[path.join(__dirname,'make_maze.py'),ROMS.animated,'--animate']);
const wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm'));
const SEEDS=+(process.argv[2]||2), TOTAL=+(process.argv[3]||20000), BUDGET=+(process.argv[4]||800), R=8;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
async function run(maze,kind,seed){ const rom=fs.readFileSync(ROMS[maze]), r=rng(seed), S={pos:new Set(),frames:0,landed:0,missed:0};
  const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame(); const mk=async()=>new WasmNES(await makeWNES(wasm,rom,core));
  if(kind==='RANDOM'){ const n=await mk(); n.load(real.save()); let a=0; while(S.frames<TOTAL){ if(r()>.75) a=NAV_ACTIONS[Math.floor(r()*NAV_ACTIONS.length)]; n.pads[0]=a; for(let i=0;i<R;i++){ n.runFrame(); S.frames++; S.pos.add(n.ram[0]+','+n.ram[1]); } } return S; }
  const nav=new Navigator(await mk(),{rng:r,repeat:R,eye:kind==='PIXEL'?'pixel':'track'}); nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0;
  while(S.frames<TOTAL){ S.frames+=nav.imagine(Math.min(BUDGET,TOTAL-S.frames)); let walk=0;
    while(walk<BUDGET&&S.frames<TOTAL){ const p=nav.route(); if(!p) break;
      for(const st of p){ if(S.frames>=TOTAL) break; real.pads[0]=st.a; for(let i=0;i<R;i++){ real.runFrame(); S.frames++; S.pos.add(real.ram[0]+','+real.ram[1]); } real.pads[0]=0; for(let i=0;i<nav.S;i++){ real.runFrame(); S.frames++; } walk+=R+nav.S;
        if(nav.see(real.save(),real.frame,real.ram)===st.to) S.landed++; else { S.missed++; break; } } } }
  S.map=nav.map.size; S.tracked=nav.tr.T.slice(); S.dropped=nav.dropped||[]; S.surprises=nav.surprises||0; S.probes=nav.tr.probes; return S; }
(async()=>{ const t0=Date.now(), out={}; const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  for(const maze of ['plain','animated']) for(const kind of ['TRACK','PIXEL','RANDOM']){ const rs=[]; for(let s=1;s<=SEEDS;s++) rs.push(await run(maze,kind,s)); out[maze+'/'+kind]=rs;
    const P=rs.map(x=>x.pos.size); console.log(`${(maze+' '+kind).padEnd(16)} places ${mean(P).toFixed(1).padStart(5)} (min ${Math.min(...P)})  map ${kind==='RANDOM'?'-':mean(rs.map(x=>x.map)).toFixed(0)}  steps as predicted ${rs.reduce((x,y)=>x+y.landed,0)}/${rs.reduce((x,y)=>x+y.landed+y.missed,0)}`+(kind==='TRACK'?`  tracking ${rs[0].tracked.map(i=>'$'+i.toString(16).padStart(2,'0')).join(' ')}  surprises ${rs[0].surprises}  dropped as scratch ${rs[0].dropped.map(i=>'$'+i.toString(16).padStart(2,'0')).join(' ')}`:'')); }
  const P=k=>out[k].map(x=>x.pos.size), res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); };
  chk(`it found the position bytes on its own ($00 x and $01 y tracked; the frame counter $09 not)`, ['plain/TRACK','animated/TRACK'].every(k=>out[k].every(s=>s.tracked.includes(0)&&s.tracked.includes(1)&&!s.tracked.includes(9))));
  chk(`animated maze: TRACK beats RANDOM in every seed (min ${Math.min(...P('animated/TRACK'))} vs max ${Math.max(...P('animated/RANDOM'))})`, Math.min(...P('animated/TRACK'))>Math.max(...P('animated/RANDOM')));
  chk(`KNOWN-BAD animated maze: the pixel eye falls apart (${mean(P('animated/PIXEL')).toFixed(1)} places vs TRACK ${mean(P('animated/TRACK')).toFixed(1)})`, mean(P('animated/PIXEL'))<mean(P('animated/TRACK')));
  chk(`plain maze: TRACK beats RANDOM in every seed (min ${Math.min(...P('plain/TRACK'))} vs max ${Math.max(...P('plain/RANDOM'))})`, Math.min(...P('plain/TRACK'))>Math.max(...P('plain/RANDOM')));
  chk(`TRACK steps land as predicted on both mazes`, ['plain/TRACK','animated/TRACK'].every(k=>out[k].every(s=>s.missed===0&&s.landed>0)));
  console.log(JSON.stringify({seeds:SEEDS,total:TOTAL,budget:BUDGET,sec:Math.round((Date.now()-t0)/1000)}));
  console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
