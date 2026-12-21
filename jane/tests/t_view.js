// t_view (v3.4): the memory eye now VIEWS: the room = the background tile maps (minus their own motion) + which screen the picture
// chip shows; her = the sprite-table thing that moved the way she pressed; place key = room + her 8-px square.
// Cartridge: intro (30 s show, START skips), title, a map that animates by itself, and a walker sprite (tile 7) that walks by itself.
// Truth: the cartridge's RAM ($00,$01 her square; $02,$03 her sprite base; $10 stage), read only by this test.
//   1  she learns her tiles (1 and 6: her sprite swaps shape while standing) and NOT the walker's (7)
//   2  on every open map square, her 8-px square in the key is the one her sprite's middle is in
//   3  standing on one square over 64 frames (animation, walker passing) gives ONE key
//   4  different squares give different keys
//   5  intro, title and map are three different rooms
// Known-bad: a viewer told the walker is her must FAIL check 2.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,memOf,Viewer}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary')); eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_view.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const MAZE=cp.execFileSync('python3',['-c','import sys; sys.path.insert(0,"'+__dirname+'"); import make_maze as M; print("\\n".join(M.MAZE))']).toString().trim().split('\n');
const wall=(cx,cy)=>MAZE[cy][cx]==='#', rom=fs.readFileSync(ROM), res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
(async()=>{ const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame();
  const nav=new Navigator(new WasmNES(await makeWNES(fs.readFileSync(path.join(__dirname,'../src/nes.wasm')),rom,core)),{eye:'view'});
  // let her play until she is on the map and has probed there
  nav.see(real.save(),real.frame,real.ram); const rooms={}; let frames=0;
  while(frames<12000&&!(real.ram[0x10]>=2&&nav.vw.mine&&nav.vw.mine.has(1))){ frames+=nav.imagine(800); let walk=0;
    while(walk<800){ const p=nav.route(); if(!p) break; for(const st of p){ const f=nav.act(real,st.a); walk+=f; frames+=f; const g=nav.see(real.save(),real.frame,real.ram); rooms[real.ram[0x10]]=nav.vw.room(memOf(real)); if(nav.landed(st,g)==='miss') break; } } }
  const mine=[...(nav.vw.mine||[])].sort();
  chk(`1  her tiles: ${JSON.stringify(mine)} (want 1 and 6, not the walker's 7) after ${frames} frames`, mine.includes(1)&&mine.includes(6)&&!mine.includes(7));
  const room=s=>rooms[s]; chk(`5  rooms: intro ${room(0)}, title ${room(1)}, map ${room(2)} (all different)`, room(0)&&room(1)&&room(2)&&new Set([room(0),room(1),room(2)]).size===3);
  const run=vw=>{ let cellOK=0, all=0, stable=0; const keyOf=new Map();
    for(let cy=1;cy<8;cy++) for(let cx=1;cx<15;cx++){ if(wall(cx,cy)) continue; const ks=new Set(); let ok=0, n=0;
      for(let f=0;f<64;f++){ real.ram[0]=cx; real.ram[1]=cy; real.ram[2]=cx*16; real.ram[3]=cy*16; real.runFrame(); if(f<2) continue; const M=memOf(real), k=vw.key(M); ks.add(k);
        const tx=cx*16+4+4, ty=cy*16+20+4, cell=((tx/8)|0)+','+((ty/8)|0); n++; if(k.endsWith(':'+cell)) ok++; }
      all++; if(ok>=n*.95) cellOK++; if(ks.size===1) stable++; keyOf.set(cx+','+cy,[...ks][0]); }
    const distinct=new Set(keyOf.values()).size; return {cellOK,all,stable,distinct}; };
  const good=run(nav.vw), bad=new Viewer(); bad.vnoise=nav.vw.vnoise; bad.votes=new Map([[7,5]]); bad.update(); const B=run(bad);
  chk(`2  her 8-px square in the key matches her sprite on ${good.cellOK}/${good.all} squares (95% of 62 frames each)`, good.cellOK===good.all);
  chk(`3  one key per square over 62 frames (her animation, the walker passing): ${good.stable}/${good.all}`, good.stable>=good.all*.95);
  chk(`4  different squares, different keys: ${good.distinct} keys for ${good.all} squares`, good.distinct===good.all);
  chk(`known-bad: told the walker is her, her square matches on ${B.cellOK}/${B.all} squares (must be under half)`, B.cellOK<B.all/2);
  console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
