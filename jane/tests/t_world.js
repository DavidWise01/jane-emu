// t_world (v2.6): "she still can't navigate to world 1 and enter". tests/make_world.py copies a world map: tap a direction and the player
// walks by himself for 16 frames; on the level panel, A blacks the screen out for 48 frames, then he is inside the level.
//   SCREEN / TRACK   v2.6: after each press, wait until the screen (or tracked memory) is still for 3 frames (max 48)
//   *-FIXED          known-bad: the v2.5 look, one frame after letting go (sees mid-walk, mid-blackout)
//   RANDOM           random buttons
// RAM $00/$01/$08 are read by the TEST only. usage: node t_world.js [seeds=2] [total=36000]
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,NAV_ACTIONS}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_world.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM]);
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), SEEDS=+(process.argv[2]||2), TOTAL=+(process.argv[3]||36000), BUDGET=800;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
async function run(kind,seed){ const r=rng(seed), S={pos:new Set(),inside:new Set(),frames:0,landed:0,missed:0,enteredAt:-1};
  const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame(); const mk=async()=>new WasmNES(await makeWNES(wasm,rom,core));
  const track=n=>{ if(n.ram[7]) return; const p=n.ram[0]+','+n.ram[1]; S.pos.add(p); if(n.ram[8]){ S.inside.add(p); if(S.enteredAt<0) S.enteredAt=S.frames; } };
  if(kind==='RANDOM'){ const n=await mk(); n.load(real.save()); let a=0; while(S.frames<TOTAL){ if(r()>.75) a=NAV_ACTIONS[Math.floor(r()*NAV_ACTIONS.length)]; n.pads[0]=a; for(let i=0;i<8;i++){ n.runFrame(); S.frames++; track(n); } } return S; }
  const nav=new Navigator(await mk(),{rng:r,eye:kind.startsWith('SCREEN')?'screen':'track',fixedLook:kind.endsWith('FIXED')}); nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; nav.extra=0;
  while(S.frames<TOTAL){ S.frames+=nav.imagine(Math.min(BUDGET,TOTAL-S.frames)); let walk=0;
    if(nav.eye==='track'&&!nav.tr.T.length){ nav.tr.probes=0; nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; nav.extra=0; }
    while(walk<BUDGET&&S.frames<TOTAL){ const p=nav.route(); if(!p) break;
      for(const st of p){ if(S.frames>=TOTAL) break; const f=nav.act(real,st.a); S.frames+=f; walk+=f; track(real);
        const got=nav.see(real.save(),real.frame,real.ram); if(got===st.to) S.landed++; else { S.missed++; nav.noteMiss(st.to,got); break; } } } }
  return S; }
(async()=>{ const t0=Date.now(), out={}, mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  for(const kind of ['SCREEN','SCREEN-FIXED','TRACK','TRACK-FIXED','RANDOM']){ const rs=[]; for(let s=1;s<=SEEDS;s++) rs.push(await run(kind,s)); out[kind]=rs;
    console.log(`${kind.padEnd(13)} entered the level ${rs.filter(x=>x.enteredAt>=0).length}/${SEEDS} (frame ${rs.map(x=>x.enteredAt).join(', ')})  places ${mean(rs.map(x=>x.pos.size)).toFixed(1)}  inside ${mean(rs.map(x=>x.inside.size)).toFixed(1)}/37  steps ${rs.reduce((x,y)=>x+y.landed,0)}/${rs.reduce((x,y)=>x+y.landed+y.missed,0)}`); }
  const E=k=>out[k].filter(x=>x.enteredAt>=0).length, L=k=>{ const l=out[k].reduce((x,y)=>x+y.landed,0), m=out[k].reduce((x,y)=>x+y.missed,0); return [l,l+m]; }, res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); };
  chk(`SCREEN walks to the level panel and enters it, every seed (${E('SCREEN')}/${SEEDS})`, E('SCREEN')===SEEDS);
  chk(`TRACK walks to the level panel and enters it, every seed (${E('TRACK')}/${SEEDS})`, E('TRACK')===SEEDS);
  chk(`waiting until still makes steps land: SCREEN ${L('SCREEN').join('/')} vs fixed look ${L('SCREEN-FIXED').join('/')}`, L('SCREEN')[0]/L('SCREEN')[1] > L('SCREEN-FIXED')[0]/Math.max(1,L('SCREEN-FIXED')[1]));
  chk(`inside the level she keeps exploring (SCREEN ${mean(out.SCREEN.map(x=>x.inside.size)).toFixed(1)}/37 places)`, mean(out.SCREEN.map(x=>x.inside.size))>=10);
  console.log(JSON.stringify({seeds:SEEDS,total:TOTAL,sec:Math.round((Date.now()-t0)/1000)})); console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
