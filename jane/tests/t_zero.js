// t_zero (v4.9, the user: "now triangulate the orange as pinned to zero"). Jane is the origin; everything is given from her.
// MapWorld (a walker on the bottom row y 200..208). Truth here only: her centre (w.x+8, w.y+8), the walker's (w.ex+8, 204).
//   1  the green offsets are the walker as seen from her (within 24 px) in most looks
//   2  range and bearing agree exactly with the offsets (r = sqrt(dx^2+dy^2), bearing = atan2(-dy, dx), 0 deg right, 90 up)
//   3  triangulation: her place recomputed from her bearings to two landmarks lands back on her
// Known-bad: the same offsets taken from the middle of the screen instead of from her are wrong (most looks off by over 24 px)
const {SeeActReact}=require('../src/sar.js'), {MapWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const w=new MapWorld(), J=new SeeActReact({seed:1,understudy:false})   /* v4.14: measured without the understudy, which changes where she goes (with it she reached no spot with 2 landmarks) */; let ok=0, n=0, mathBad=0, fx=0, fn=0, wrong=0;
for(let f=0;f<15000;f++){ w.pads[0]=J.frame(w); w.runFrame(); if(f>6000&&f%10===0){ const O=J.objects(); if(!O.jane) continue;
  for(const m of O.moving){ n++; const tdx=w.ex+8-O.jane.x, tdy=204-O.jane.y; if(Math.hypot(m.dx-tdx,m.dy-tdy)<24) ok++;
    if(Math.abs(m.r-Math.round(Math.hypot(m.dx,m.dy)))>1||Math.abs(((m.deg-(Math.atan2(-m.dy,m.dx)*180/Math.PI+360)%360)+540)%360-180)>1) mathBad++;
    const sdx=m.x-128, sdy=m.y-120; if(Math.hypot(sdx-(w.ex+8-(w.x+8)),sdy-(204-(w.y+8)))>24) wrong++; }
  const F=J.fix(); if(F){ fn++; if(Math.hypot(F.x-O.jane.x,F.y-O.jane.y)<2) fx++; } } }
const O=J.objects(); console.log(`  last look: Jane (0,0) · ${O.moving.slice(0,3).map(m=>m.r+'px ∠'+m.deg+'° ('+m.dx+','+m.dy+')').join(' · ')}`);
chk(`green offsets are the walker as seen from her in ${ok} of ${n} looks (${Math.round(100*ok/n)}%)`, ok>=0.6*n);
chk(`range and bearing agree with the offsets in every case (${mathBad} disagreements)`, n>0&&mathBad===0);
chk(`triangulation from two landmarks puts her back on herself in ${fx} of ${fn} fixes`, fn>0&&fx===fn);
chk(`known-bad: offsets from the middle of the screen instead of from her are wrong in ${wrong} of ${n} (${Math.round(100*wrong/n)}%)`, wrong>=0.5*n);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
