// t_rays (v3.2): are Jane's rays {{x,y:z}} true? On the plain world cartridge the player is put on every open map square
// (by writing his cell to RAM: this is the TEST's hand, not Jane's), and her rays are cast from the middle of his sprite.
// Ground truth is the cartridge's own maze (make_maze.MAZE) and the level panel's known square (make_world.LEVEL = (11,3)):
//   walls:  each of the 4 straight rays stops within 5 px (one cell + 1) of the real wall edge (cell (cx,cy) spans x cx*16.., y cy*16+8..)
//   object: the level panel is found as an object, its {{x,y}} within 8 px of the panel's real middle
//   LOS:    CLEAR or BLOCKED to the panel agrees with the same line drawn over the maze grid
// Known-bad: rays cast from 40 px to the right of where he really is must FAIL the wall check.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {sceneRays}=require('../src/nav.js');
const ROM=path.join(os.tmpdir(),'jane_rays.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM]);
const MAZE=cp.execFileSync('python3',['-c','import sys; sys.path.insert(0,"'+__dirname+'"); import make_maze as M; print("\\n".join(M.MAZE))']).toString().trim().split('\n');
const wall=(cx,cy)=>cy<0||cy>=MAZE.length||cx<0||cx>=16||MAZE[cy][cx]==='#';
const LX=11, LY=3, PX=LX*16+8, PY=LY*16+16;   // the panel's middle in pixels
function run(shift){ const n=new core.NES(fs.readFileSync(ROM)); n.apu.synth=false; for(let i=0;i<30;i++) n.runFrame(); let prev=null;   // rays carry their floor votes from look to look, as on the page
  const S={wall:0,wallOK:0,found:0,foundOK:0,los:0,losOK:0,cells:0};
  for(let cy=1;cy<8;cy++) for(let cx=1;cx<15;cx++){ if(wall(cx,cy)) continue; S.cells++;
    n.ram[0]=cx; n.ram[1]=cy; n.ram[2]=cx*16; n.ram[3]=cy*16; n.runFrame(); n.runFrame();
    const sx=cx*16+7.5+shift, sy=cy*16+23.5, res0=sceneRays(n.frame,{x:sx,y:sy,exact:true},null,prev,0), R=res0.list; prev=res0;
    // walls, truth: count open cells each way; the edge of the first wall cell
    const edge={'→':()=>{ let k=cx+1; while(!wall(k,cy)) k++; return k*16-(cx*16+7.5); }, '←':()=>{ let k=cx-1; while(!wall(k,cy)) k--; return (cx*16+7.5)-(k*16+16); },
                '↓':()=>{ let k=cy+1; while(!wall(cx,k)) k++; return (k*16+8)-(cy*16+23.5); }, '↑':()=>{ let k=cy-1; while(!wall(cx,k)) k--; return (cy*16+23.5)-(k*16+24); }};
    for(const d of ['→','←','↓','↑']){ const r=R.find(o=>o.tag==='wall'&&o.dir===d); S.wall++; if(r&&Math.abs(r.z-edge[d]())<=5) S.wallOK++;   /* one 4-px cell, +1: where her sprite overlaps a wall she can't see the wall's edge under it */ else if(process.env.DEBUG&&!shift) console.log('miss',cx,cy,d,r&&r.z,edge[d]().toFixed(1)); }
    if(cx===LX&&cy===LY) continue;   // standing on the panel: it is under him
    const o=R.filter(o=>o.tag!=='wall').find(o=>Math.abs(o.dx+sx-PX)<=8&&Math.abs(o.dy+sy-PY)<=8); S.found++;
    if(o){ S.foundOK++; // LOS truth over the maze grid, 4 samples per pixel step from his middle to the panel's
      const n2=Math.ceil(Math.hypot(PX-sx,PY-sy))*4; let blocked=false; for(let k=1;k<n2;k++){ const x=sx+(PX-sx)*k/n2, y=sy+(PY-sy)*k/n2, gx=Math.floor(x/16), gy=Math.floor((y-8)/16); if(gx===LX&&gy===LY) break; if(wall(gx,gy)){ blocked=true; break; } }
      S.los++; if((o.los==='BLOCKED')===blocked) S.losOK++; } }
  return S; }
function snap(){ const n=new core.NES(fs.readFileSync(ROM)); n.apu.synth=false; for(let i=0;i<30;i++) n.runFrame(); let prev=null, ok=0, all=0, seed=11; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
  for(let cy=1;cy<8;cy++) for(let cx=1;cx<15;cx++){ if(wall(cx,cy)||(cx===LX&&cy===LY)) continue; n.ram[0]=cx; n.ram[1]=cy; n.ram[2]=cx*16; n.ram[3]=cy*16; n.runFrame(); n.runFrame();
    const tx=cx*16+7.5, ty=cy*16+23.5; // the sprite's middle (measured: 8x8 at x 20-27, y 36-43 when at (1,1))
    const R=sceneRays(n.frame,{x:tx+(rnd()*32-16),y:ty+(rnd()*32-16)},null,prev,0); prev=R; all++; if(Math.hypot(R.sx-tx,R.sy-ty)<=6) ok++; }
  return {ok,all}; }
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); }, pc=(a,b)=>(100*a/b).toFixed(1)+'%';
const good=run(0), bad=run(40); console.log(JSON.stringify({good,bad}));
chk(`walls: ${good.wallOK}/${good.wall} straight rays stop within 5 px of the real wall (one 4-px cell; she can't see under her own sprite) (${pc(good.wallOK,good.wall)}, need ≥95%), from ${good.cells} squares`, good.wallOK/good.wall>=.95);
chk(`object: the level panel found within 8 px from ${good.foundOK}/${good.found} squares (${pc(good.foundOK,good.found)}, need ≥95%)`, good.foundOK/good.found>=.95);
chk(`line of sight to the panel agrees with the maze ${good.losOK}/${good.los} (${pc(good.losOK,good.los)}, need ≥90%)`, good.los>=20&&good.losOK/good.los>=.9);
chk(`known-bad, rays cast 40 px off: the wall check FAILS (${bad.wallOK}/${bad.wall}, ${pc(bad.wallOK,bad.wall)})`, bad.wallOK/bad.wall<.5);
const sn=snap(); chk(`snap: from a guess up to 16 px off, the rays start within 6 px of the player's sprite middle (her cells are 4 px) ${sn.ok}/${sn.all} (need ≥95%)`, sn.ok/sn.all>=.95);
console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1);
