// t_pool (v3.0): "start a memory pool". Session 1 explores the SMB3-like cartridge (intro, title, moving map) and stops part way;
// its pool is put through structuredClone (what IndexedDB does to it); session 2 starts from POWER-ON with that pool.
//   LIT if: the pool comes back whole and passes its own check; session 2 gets into the level, sooner than a session with no pool;
//   known-bad: a pool whose presses were tampered with, and a pool from the other eye, must both be REFUSED (a pool that lies must make noise).
// usage: node t_pool.js [seeds=2] [first=9000] [total=36000]
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_pool.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro']);
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), SEEDS=+(process.argv[2]||2), FIRST=+(process.argv[3]||9000), TOTAL=+(process.argv[4]||36000), BUDGET=800;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const mk=async()=>new WasmNES(await makeWNES(wasm,rom,core));
async function session(seed,eye,pool,limit){ const real=new core.NES(rom); real.apu.synth=false; const nav=new Navigator(await mk(),{rng:rng(seed),eye});
  let got=null; if(pool) got=nav.poolIn(pool,6); let frames=0, entered=-1;
  nav.see(real.save(),real.frame,real.ram); frames+=nav.extra||0; nav.extra=0;
  while(frames<limit&&entered<0){ frames+=nav.imagine(Math.min(BUDGET,limit-frames)); let walk=0;
    while(walk<BUDGET&&frames<limit&&entered<0){ const p=nav.route(); if(!p) break;
      for(const st of p){ const f=nav.act(real,st.a); frames+=f; walk+=f; if(real.ram[8]){ entered=frames; break; }
        const g=nav.see(real.save(),real.frame,real.ram); if(nav.landed(st,g)==='miss') break; } } }
  if(process.env.DEBUG) console.log('  session',eye,'pool',!!pool,'entered',entered,'stage',real.ram[0x10],'map',nav.map.size,'walked',nav.walked.size,'lives',nav.lives,'probes',nav.scr.probes,'mask',nav.scr.mask.reduce((a,b)=>a+b,0),'struck',nav.scr.struck.size,'misses',nav.missRun);
  return {nav,entered,frames,got}; }
(async()=>{ const t0=Date.now(), res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); }; const rows=[];
  for(const eye of ['screen','track']) for(let seed=1;seed<=SEEDS;seed++){ if(process.env.ONLY&&process.env.ONLY!==eye+':'+seed) continue;
    const s1=await session(seed,eye,null,FIRST); const pool=structuredClone(s1.nav.poolOut(1500));
    const bytes=pool.cells.reduce((a,c)=>a+(c.s.raw?c.s.raw.length:30000),0);
    const s2=await session(seed+100,eye,pool,TOTAL), s0=await session(seed+100,eye,null,TOTAL);
    const bad=structuredClone(pool), sigs=bad.cells.map(c=>c.sig); for(const c of bad.cells) c.out=c.out.map(([a])=>[a,sigs[Math.floor(Math.random()*sigs.length)]]);
    const sb=await session(seed+200,eye,bad,1), so=await session(seed+300,eye==='screen'?'track':'screen',pool,1);
    rows.push({eye,seed,s1Entered:s1.entered,poolPlaces:pool.cells.length,poolMB:+(bytes/1e6).toFixed(1),in:s2.got,withPool:s2.entered,noPool:s0.entered,tampered:sb.got,otherEye:so.got});
    console.log(JSON.stringify(rows[rows.length-1])); }
  for(const r of rows){ chk(`${r.eye} seed ${r.seed}: the pool came back and passed its check (${r.in.ok?r.in.places+' places, '+r.in.checked+' presses re-checked':r.in.why})`, r.in.ok);
    chk(`${r.eye} seed ${r.seed}: from power-on WITH the pool she got into the level at frame ${r.withPool}, without it ${r.noPool}`, r.withPool>=0&&(r.noPool<0||r.withPool<r.noPool));
    chk(`${r.eye} seed ${r.seed}: known-bad, tampered pool refused (${r.tampered.why})`, !r.tampered.ok);
    chk(`${r.eye} seed ${r.seed}: known-bad, the other eye's pool refused (${r.otherEye.why})`, !r.otherEye.ok); }
  console.log(JSON.stringify({sec:Math.round((Date.now()-t0)/1000)})); console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
