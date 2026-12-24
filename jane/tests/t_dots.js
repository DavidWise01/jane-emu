// t_dots (v4.7, the user: "{x: orange dot: jane || y: green dot(s) other things in motion relative to jane || z: blue dot(s) active
// environmental objects}"). A one-screen ring with a crowd and clock along the top and a PATROLLER walking on its own (PatrolRing).
// Truth (here only): her box (w.x, w.y), the patroller (w.ex, y 120..136), the crowd rows (y < 16).
//   1  ORANGE is on her (within 16 px of her centre) in 85%+ of looks after warm-up, 3 seeds
//   2  GREEN: most green dots are the patroller, never her
//   3  BLUE: every blue dot is in the crowd/clock rows
// Known-bad: no blinks (blink:0, never doing nothing): she cannot tell her colour from the patroller's, and no orange dot is found
const {SeeActReact}=require('../src/sar.js'), {PatrolRing}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(seed,o={}){ const w=new PatrolRing(), J=new SeeActReact({seed,...o}); const s={looks:0,jane:0,janeOn:0,green:0,greenPat:0,greenJane:0,blue:0,blueTop:0};
  for(let f=0;f<15000;f++){ w.pads[0]=J.frame(w); w.runFrame(); if(f>6000&&f%10===0){ const O=J.objects(); s.looks++;
    if(O.jane){ s.jane++; if(Math.hypot(O.jane.x-(w.x+4),O.jane.y-(w.y+8))<16) s.janeOn++; }
    for(const m of O.moving){ s.green++; if(Math.hypot(m.x-(w.ex+8),m.y-128)<24) s.greenPat++; if(Math.hypot(m.x-(w.x+4),m.y-(w.y+8))<12) s.greenJane++; }
    for(const a of O.active){ s.blue++; if(a.y<24) s.blueTop++; } } } return {J,s}; }
const R=[1,2,3].map(s=>run(s)), K=run(1,{blink:0});
R.forEach((r,i)=>{ const s=r.s; console.log(`  seed ${i+1}: orange on her ${s.janeOn}/${s.looks} · green ${s.green} (patroller ${s.greenPat}, on her ${s.greenJane}) · blue ${s.blue} (crowd/clock ${s.blueTop}) · her colours [${r.J.janeColours}]`); });
console.log(`  no blinks: orange found in ${K.s.jane}/${K.s.looks} looks`);
chk(`orange is on Jane in ${R.map(r=>Math.round(100*r.s.janeOn/r.s.looks)+'%').join(', ')} of looks`, R.every(r=>r.s.janeOn>=0.85*r.s.looks));
chk(`green is mostly the patroller (${R.map(r=>Math.round(100*r.s.greenPat/r.s.green)+'%').join(', ')}) and almost never her (${R.map(r=>r.s.greenJane).join(', ')} of ${R.map(r=>r.s.green).join(', ')})`, R.every(r=>r.s.greenPat>0.5*r.s.green&&r.s.greenJane<0.05*r.s.green));
chk(`blue is the crowd and clock: ${R.map(r=>r.s.blueTop+'/'+r.s.blue).join(', ')}`, R.every(r=>r.s.blueTop===r.s.blue&&r.s.blue>0));
chk(`known-bad: never blinking, she cannot single out her colour: orange in ${K.s.jane} of ${K.s.looks} looks`, K.s.jane===0);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
