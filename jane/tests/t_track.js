// t_track (v3.9): TRACK1PX. Jane explores the world cartridge with the memory eye until she has found herself, then the real console is
// played for 3000 frames with random held directions (a fixed seed), and every frame her position is marked on the 256x240 grid.
// Truth (read only here, never by Jane): RAM $02,$03 = her sprite's x,y in pixels.
//   1  where she marks herself matches the truth within 2 px on >= 95% of the frames she was found (after one constant offset:
//      the grid marks her centre, the truth is her corner)
//   2  she was found on >= 80% of the frames
//   3  per-button speeds measured from her OWN marks: RIGHT moves her +x, LEFT -x, DOWN +y, UP -y
// Known-bad: mark the WALKER (the other moving sprite) instead of her, same run: it must NOT match the truth.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,Track1px,Reason13,memOf,oamThings}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary')); eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
(async()=>{ const ROM=path.join(os.tmpdir(),'jane_track.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
  const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm'));
  const real=new core.NES(rom); real.apu.synth=false; const sim=new WasmNES(await makeWNES(wasm,rom,core)); sim.load(real.save());
  const nav=new Navigator(sim,{rng:rng(1),eye:'view'}); nav.see(real.save(),real.frame,real.ram); let frames=0;
  while(frames<20000&&!(real.ram[0x10]===2&&nav.vw.mine)){ frames+=nav.imagine(800); let walk=0; while(walk<800){ const p=nav.route(); if(!p) break; for(const st of p){ const f=nav.act(real,st.a); walk+=f; frames+=f; const g=nav.see(real.save(),real.frame,real.ram); if(nav.landed(st,g)==='miss') break; } } }
  console.log(`  explored ${frames} frames; on the map: ${real.ram[0x10]===2}; her tiles known: ${nav.vw.mine?[...nav.vw.mine].join(','):'no'}`);
  const r=rng(9), T=new Track1px(), W=new Track1px(), err=[], werr=[]; let pad=0, found=0;
  const DIRS=[0x80,0x40,0x20,0x10]; // RIGHT LEFT DOWN UP (bit order R L D U)
  for(let f=0;f<3000;f++){ if(f%24===0) pad=r()<.2?0:DIRS[Math.floor(r()*4)]; real.pads[0]=pad; real.runFrame();
    const M=memOf(real), room=Reason13.roomOf(nav.look(real)), me=nav.vw.self(M); const p=T.step(room,me,pad);
    const others=oamThings(M.oam,M.tall).filter(t=>!me||Math.abs(t.cx-me.cx)+Math.abs(t.cy-me.cy)>12); const q=W.step(room,others[0]||null,pad);
    const tx=real.ram[2], ty=real.ram[3]; if(p){ found++; err.push([p[0]-tx,p[1]-ty,p[2]-tx]); } if(q) werr.push([q[0]-tx,q[1]-ty]); }
  const med=a=>{ const s=a.slice().sort((x,y)=>x-y); return s[s.length>>1]; }, ox=med(err.map(e=>e[0])), oy=med(err.map(e=>e[1]));
  const within=err.filter(e=>Math.abs(e[0]-ox)<=2&&Math.abs(e[1]-oy)<=2).length;
  chk(`her marks match the truth within 2 px on ${within}/${err.length} found frames (constant offset centre-to-corner: ${ox},${oy})`, err.length&&within>=.95*err.length);
  chk(`she found herself on ${found}/3000 frames`, found>=2400);
  const S=T.speeds(), sp=b=>S.find(s=>s.pad===b)||{dx:0,dy:0,n:0}; const R_=sp(0x80),L_=sp(0x40),D_=sp(0x20),U_=sp(0x10);
  console.log('  speeds from her own marks (px/frame): '+[['RIGHT',R_],['LEFT',L_],['DOWN',D_],['UP',U_],['none',sp(0)]].map(([n,s])=>`${n} ${s.dx.toFixed(2)},${s.dy.toFixed(2)} (n=${s.n})`).join(' · '));
  chk('RIGHT moves her +x, LEFT -x, DOWN +y, UP -y (measured from her marks, not told)', R_.dx>.2&&L_.dx<-.2&&D_.dy>.2&&U_.dy<-.2);
  const room=[...T.rooms.keys()][0]; console.log(`  grid: ${T.rooms.size} room(s); visited ${T.visited(room)} of ${256*240} pixels in ${room}; ${T.moves.size} distinct 1-px moves kept sparse (of 256*240*256*240 = ${(256*240*256*240).toExponential(2)} cells)`);
  const wox=med(werr.map(e=>e[0])), woy=med(werr.map(e=>e[1])), wwithin=werr.filter(e=>Math.abs(e[0]-wox)<=2&&Math.abs(e[1]-woy)<=2).length;
  chk(`known-bad: marking the walker instead of her matches the truth on only ${wwithin}/${werr.length} frames (must be under half)`, werr.length>100&&wwithin<.5*werr.length);
  // v3.9.1 the three layers and the 1/3 px
  const G=T.visited(room,'G'), B=T.visited(room,'B'); console.log(`  layers: R ${T.visited(room,'R')} px been · G ${G} px moved-by-press · B ${B} px moved-with-nothing-down`);
  chk(`B is real: this cartridge finishes a step by itself after you let go, and ${B} pixels were reached with nothing pressed`, B>0&&G>0);
  { const T2=new Track1px(); const r2=rng(9); let pd=0; const rr=new core.NES(rom); rr.apu.synth=false; rr.load(real.save()); for(let f=0;f<600;f++){ if(f%24===0) pd=r2()<.2?0:DIRS[Math.floor(r2()*4)]; rr.pads[0]=pd; rr.runFrame(); T2.step('x',nav.vw.self(memOf(rr)),0); }
    chk(`known-bad: the same kind of run with every frame labelled 'nothing pressed' puts nothing in G (${T2.visited('x','G')} px)`, T2.visited('x','G')===0&&T2.visited('x','B')>0); }
  const e1=err.reduce((s,e)=>s+Math.abs(e[0]-ox),0)/err.length, e3=err.reduce((s,e)=>s+Math.abs(e[2]-ox),0)/err.length;
  console.log('  (expected DEAD, kept visible: the NES draws sprites on whole pixels; a 1/3-px position can only be guessed from motion)'); chk(`the 1/3-px guess adds position information on this cartridge: whole-pixel marks miss the truth by ${e1.toFixed(3)} px, the 1/3-px guess by ${e3.toFixed(3)} px (must be smaller)`, e3<e1);
  console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1); })();
