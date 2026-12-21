// t_world (v2.6): "she still can't navigate to world 1 and enter". tests/make_world.py copies a world map: tap a direction and the player
// walks by himself for 16 frames; on the level panel, A blacks the screen out for 48 frames, then he is inside the level.
//   SCREEN / TRACK   v2.6: after each press, wait until the screen (or tracked memory) is still for 3 frames (max 48)
//   *-FIXED          known-bad: the v2.5 look, one frame after letting go (sees mid-walk, mid-blackout)
//   RANDOM           random buttons
// v2.7: KINDS=a,b,... picks agents; the default compares doorway-first (SCREEN, TRACK) with v2.6 (-NODOOR). -FIXED and RANDOM still work.
// RAM $00/$01/$08 are read by the TEST only. usage: node t_world.js [seeds=2] [total=36000]
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,NAV_ACTIONS}=require(process.env.NAVJS||'../src/nav.js');   /* NAVJS=/path/to/old/nav.js: run an older Jane on the same cart */
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_world.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM].concat((process.env.WORLD||'').split(' ').filter(x=>x)));   /* v2.9: WORLD='--alive --intro' builds the SMB3-like cart */
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), SEEDS=+(process.argv[2]||2), TOTAL=+(process.argv[3]||36000), BUDGET=800;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
async function run(kind,seed){ const r=rng(seed), S={pos:new Set(),inside:new Set(),frames:0,landed:0,missed:0,enteredAt:-1,mapAt:-1,live:0};
  const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame(); const mk=async()=>new WasmNES(await makeWNES(wasm,rom,core));
  const track=n=>{ if(n.ram[7]||n.ram[0x10]<2) return; if(S.mapAt<0) S.mapAt=S.frames; const p=n.ram[0]+','+n.ram[1]; S.pos.add(p); if(n.ram[8]){ S.inside.add(p); if(S.enteredAt<0) S.enteredAt=S.frames; } };
  if(kind==='RANDOM'){ const n=await mk(); n.load(real.save()); let a=0; while(S.frames<TOTAL){ if(r()>.75) a=NAV_ACTIONS[Math.floor(r()*NAV_ACTIONS.length)]; n.pads[0]=a; for(let i=0;i<8;i++){ n.runFrame(); S.frames++; track(n); } } return S; }
  const nav=new Navigator(await mk(),{rng:r,eye:kind.startsWith('SCREEN')?'screen':kind.startsWith('VIEW')?'view':'track',fixedLook:kind.endsWith('FIXED'),noDoor:kind.endsWith('NODOOR'),noOrder:kind.endsWith('NODOOR'),noLive:kind.endsWith('NOLIVE'),noReach:kind.includes('NOREACH'),noFeel:kind.includes('NOFEEL'),noMoment:kind.includes('NOMOMENT')});   /* -NODOOR = the v2.6 agent: no doorways, no duplicate-button learning */ nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; nav.extra=0;
  while(S.frames<TOTAL){ S.frames+=nav.imagine(Math.min(BUDGET,TOTAL-S.frames)); let walk=0;
    if(nav.eye==='track'&&!nav.tr.T.length){ nav.tr.probes=0; nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; nav.extra=0; }
    while(walk<BUDGET&&S.frames<TOTAL){ const p=nav.route(); if(!p) break; if(process.env.DEBUG2&&real.ram[0x10]>=2&&p[0].live&&Math.random()<.05){ const R=nav.reach(), c=nav.map.get(nav.here); console.log('live at',real.ram[0],real.ram[1],'out',c.out.size,'reach',R&&R.size,'unwalked in reach',R&&[...R].filter(k=>!nav.walked.has(k)).length,'map',nav.map.size,'outs',JSON.stringify([...c.out].map(([a,t])=>[a,t===nav.here?'self':nav.walked.has(t)?'w':'new']))); }
      for(const st of p){ if(S.frames>=TOTAL) break; const f=nav.act(real,st.a); S.frames+=f; walk+=f; track(real);
        const got=nav.see(real.save(),real.frame,real.ram), r=nav.landed?nav.landed(st,got):(got===st.to?'land':(nav.noteMiss(st.to,got),'miss')); if(r==='land') S.landed++; else if(r==='live') S.live++; else { S.missed++; if(process.env.DEBUG3&&S.missed<14) console.log('miss',st.a,st.to,got,real.ram[0],real.ram[1],nav.vwSelf&&[nav.vwSelf.cx,nav.vwSelf.cy,nav.vwSelf.sig],nav.vw&&nav.vw.mine&&[...nav.vw.mine]); break; } } } }   /* v2.9: live presses */
  S.doors=nav.doors||0; if(process.env.DEBUG3&&nav.vw) console.log('vnoise',nav.vw.vnoise.reduce((a,b)=>a+b,0),'probes',nav.vw.probes,'mine',[...(nav.vw.mine||[])],'ver',nav.vw.ver); if(process.env.DEBUG) console.log(kind,seed,'mask',nav.scr.mask.reduce((a,b)=>a+b,0),'struck',nav.scr.struck.size,'probes',nav.scr.probes,'noise>0',nav.scr.noise.filter(x=>x).length,'map',nav.map.size,'doorN',JSON.stringify([...nav.doorN])); S.dupes=[...(nav._dup||[])]; return S; }
(async()=>{ const t0=Date.now(), out={}, mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  for(const kind of (process.env.KINDS||'SCREEN,SCREEN-NODOOR,TRACK,TRACK-NODOOR').split(',')){ const rs=[]; for(let s=1;s<=SEEDS;s++) rs.push(await run(kind,s)); out[kind]=rs;
    console.log(`${kind.padEnd(13)} entered the level ${rs.filter(x=>x.enteredAt>=0).length}/${SEEDS} (frame ${rs.map(x=>x.enteredAt).join(', ')}; reached the map at ${rs.map(x=>x.mapAt).join(', ')})  places ${mean(rs.map(x=>x.pos.size)).toFixed(1)}  inside ${mean(rs.map(x=>x.inside.size)).toFixed(1)}/37  steps ${rs.reduce((x,y)=>x+y.landed,0)}/${rs.reduce((x,y)=>x+y.landed+y.missed,0)}  doorways ${rs.map(x=>x.doors).join(',')}  duplicates found ${rs[0].dupes.length}  live presses ${rs.map(x=>x.live).join(',')}`); }
  const E=k=>out[k].filter(x=>x.enteredAt>=0).length, L=k=>{ const l=out[k].reduce((x,y)=>x+y.landed,0), m=out[k].reduce((x,y)=>x+y.missed,0); return [l,l+m]; }, res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); };
  const T=k=>out[k].map(x=>x.enteredAt<0?Infinity:x.enteredAt), med=a=>{ const b=a.slice().sort((x,y)=>x-y); return b[(b.length-1)>>1]; };
  if(process.env.KINDS){ for(const k of Object.keys(out)) chk(`${k}: enters every seed (${E(k)}/${SEEDS})`, E(k)===SEEDS); } else {
  chk(`v2.7 doorway-first, SCREEN: enters every seed (${E('SCREEN')}/${SEEDS})`, E('SCREEN')===SEEDS);
  chk(`v2.7 doorway-first, TRACK: enters every seed (${E('TRACK')}/${SEEDS})`, E('TRACK')===SEEDS);
  chk(`SCREEN gets in faster (doorways + duplicate buttons): median frame ${med(T('SCREEN'))} vs ${med(T('SCREEN-NODOOR'))}`, med(T('SCREEN'))<med(T('SCREEN-NODOOR')));
  chk(`TRACK gets in faster (doorways + duplicate buttons): median frame ${med(T('TRACK'))} vs ${med(T('TRACK-NODOOR'))}`, med(T('TRACK'))<med(T('TRACK-NODOOR')));
  chk(`doorways found (SCREEN ${out.SCREEN.map(x=>x.doors).join(',')})`, out.SCREEN.every(x=>x.doors>0));
  }
  console.log(JSON.stringify({seeds:SEEDS,total:TOTAL,sec:Math.round((Date.now()-t0)/1000)})); console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
