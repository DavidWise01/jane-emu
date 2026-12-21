// t_memory (v3.3): Jane's live view of the emulator's running memory. Truth is the cartridge's own RAM bytes for the player ($00,$01
// = his square, $02,$03 = his sprite's x,y base) and the walker ($15 = its x; it walks row y=132), read only by this test.
//   1  both cores give the SAME memory: the WASM core (one flat block at offsets) loads a moment from the JS core, then both run
//      the same presses for 300 frames (from power-on they are about a frame apart, and Jane never compares them that way); RAM, OAM, VRAM and palette views must match byte for byte every frame
//   2  self from the sprite table: from guesses up to 16 px off, her middle lands within 1 px of the player's sprite, on all squares
//   3  the walker, which moves by itself, is a MOVER, its {{x,y}} within 1 px, and d/dt has the sign of the real change in distance
// Known-bad: a WASM view read 1 byte off must fail check 1; a sprite table read 1 byte off must fail check 2.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {sceneRays,memOf}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary')); eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_mem.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--walker']);
const MAZE=cp.execFileSync('python3',['-c','import sys; sys.path.insert(0,"'+__dirname+'"); import make_maze as M; print("\\n".join(M.MAZE))']).toString().trim().split('\n');
const wall=(cx,cy)=>MAZE[cy][cx]==='#', rom=fs.readFileSync(ROM);
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
(async()=>{ // 1: both cores
  const j=new core.NES(rom); j.apu.synth=false; const w=new WasmNES(await makeWNES(fs.readFileSync(path.join(__dirname,'../src/nes.wasm')),rom,core));
  const off=(n)=>{ const b=n.w.mem(), o=n.w.base+1; return {ram:b.subarray(o,o+2048),vram:b.subarray(o+2048,o+6144),pal:b.subarray(o+6144,o+6176),oam:b.subarray(o+6176,o+6432)}; };
  for(let f=0;f<30;f++) j.runFrame(); w.load(j.save());   // as Jane uses them: the imagining console loads a moment from the real one, then both run
  let same=0, sameBad=0, F=300; const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  for(let f=0;f<F;f++){ const pad=[0,128,32,0,64,16][(f>>5)%6]; j.pads[0]=pad; w.pads[0]=pad; j.runFrame(); w.runFrame(); const A=memOf(j), B=memOf(w), C=off(w);
    if(['ram','oam','vram','pal'].every(k=>eq(A[k],B[k]))) same++; if(['ram','oam','vram','pal'].every(k=>eq(A[k],C[k]))) sameBad++; }
  chk(`1  both cores' running memory identical (RAM, OAM, VRAM, palette) on ${same}/${F} frames`, same===F);
  chk(`1  known-bad: the WASM view read 1 byte off matches on ${sameBad}/${F} frames (must be 0)`, sameBad===0);
  // 2: self from the sprite table, on every open square, from rough guesses
  const n=new core.NES(rom); n.apu.synth=false; for(let i=0;i<30;i++) n.runFrame(); let seed=5; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
  let ok=0, okBad=0, all=0, prev=null, prevB=null;
  for(let cy=1;cy<8;cy++) for(let cx=1;cx<15;cx++){ if(wall(cx,cy)) continue; n.ram[0]=cx; n.ram[1]=cy; n.ram[2]=cx*16; n.ram[3]=cy*16; n.runFrame(); n.runFrame();
    const tx=n.ram[2]+4+4, ty=n.ram[3]+20+4, g={x:tx+rnd()*32-16,y:ty+rnd()*32-16}, M=memOf(n); all++;
    const R=sceneRays(n.frame,g,null,prev,0,M); prev=R; if(R.snapped==='oam'&&Math.hypot(R.sx-tx,R.sy-ty)<=1) ok++; else if(process.env.DEBUG) console.log('miss',cx,cy,R.snapped,R.sx,R.sy,tx,ty,g.x.toFixed(1),g.y.toFixed(1),JSON.stringify(R.things.map(T=>[T.cx,T.cy,T.sig])));
    const Mb=Object.assign({},M,{oam:Uint8Array.from(M.oam.slice(1)).subarray(0)}); const Rb=sceneRays(n.frame,g,null,prevB,0,Mb); prevB=Rb; if(Rb.snapped==='oam'&&Math.hypot(Rb.sx-tx,Rb.sy-ty)<=1) okBad++; }
  chk(`2  self from the sprite table within 1 px of the player's sprite: ${ok}/${all}`, ok===all);
  chk(`2  known-bad: the sprite table read 1 byte off: ${okBad}/${all} (must be under half)`, okBad<all/2);
  // 3: the walker, from a still player at (1,7) and at (12,7), 120 frames each
  let mv=0, pos=0, sign=0, signN=0, fr=0;
  for(const [cx,cy] of [[1,7],[12,7]]){ prev=null; let z0=null;
    for(let f=0;f<120;f++){ n.ram[0]=cx; n.ram[1]=cy; n.ram[2]=cx*16; n.ram[3]=cy*16; n.runFrame(); const sx=cx*16+8, sy=cy*16+24, wx=n.ram[0x15]+4, wy=132+4;
      const R=sceneRays(n.frame,{x:sx+3,y:sy-3},null,prev,f,memOf(n)); prev=R; if(f<2) continue; fr++;
      const o=R.list.find(o=>o.from==='oam'); if(!o) continue; if(o.tag==='mover') mv++; if(Math.abs(o.dx-(wx-R.sx))<=1&&Math.abs(o.dy-(wy-R.sy))<=1) pos++;
      const z=Math.hypot(wx-R.sx,wy-R.sy); if(z0!=null&&o.dzdt!=null&&Math.abs(z-z0)>.05){ signN++; if(Math.sign(o.dzdt)===Math.sign(z-z0)) sign++; } z0=z; } }
  chk(`3  the walker tagged MOVER on ${mv}/${fr} frames (need ≥95%)`, mv>=fr*.95);
  chk(`3  the walker's {{x,y}} within 1 px of its RAM position on ${pos}/${fr} frames (need ≥95%)`, pos>=fr*.95);
  chk(`3  d/dt has the sign of the real change in distance on ${sign}/${signN} frames (need ≥95%)`, signN>=50&&sign>=signN*.95);
  console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
