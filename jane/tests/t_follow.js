// t_follow (v4.12, the user on the SMB3 map: "you have jane labeled as a tree by world 2 lol, why not the moving sprite"). PathMap
// (jump_world.js) is that map in miniature: her colours are also the trees' colours, level panels flash in place, a wanderer roams,
// and she moves only one path node per push, only where a path goes. Truth: her place (w.x+8, w.y+8). 3 seeds, 12000 frames.
//   1  the orange dot is on the moving sprite (within 16 px) in most looks, and on a tree almost never
//   2  known-bad: the colour finder alone (janeBy:'colour', the v4.8-v4.11 way) sits on trees -- the bug as he saw it
const {SeeActReact}=require('../src/sar.js'), {PathMap}=require('./jump_world.js'), res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(seed,o){ const w=new PathMap(), J=new SeeActReact({seed,discover:false,understudy:false,...o}); let looks=0,on=0,tree=0,fol=0;
  for(let f=0;f<12000;f++){ w.pads[0]=J.frame(w); w.runFrame(); if(f>4000&&f%10===0){ J.follow=false; const O=J.objects(); looks++; if(J.follow) fol++;
    if(O.jane){ if(Math.hypot(O.jane.x-(w.x+8),O.jane.y-(w.y+8))<16) on++; else if(w.trees.some(([x,y])=>Math.abs(O.jane.x-(x+4))<8&&Math.abs(O.jane.y-(y+6))<8)) tree++; } } }
  return {on:Math.round(100*on/looks),tree:Math.round(100*tree/looks),fol:Math.round(100*fol/looks)}; }
const N=[1,2,3].map(s=>run(s,{})), K=[1,2,3].map(s=>run(s,{janeBy:'colour'})), p=A=>A.map(r=>r.on+'%').join(', '), t=A=>A.map(r=>r.tree+'%').join(', ');
console.log(`  (the follower's place was used in ${N.map(r=>r.fol+'%').join(', ')} of looks)`);
chk(`orange on the moving sprite in ${p(N)} of looks, on a tree in ${t(N)}`, N.every(r=>r.on>=75&&r.tree<=5));
chk(`known-bad: the colour finder alone is on her in ${p(K)}, on a tree in ${t(K)} -- the bug he saw`, K.every(r=>r.on<30)&&K.some(r=>r.tree>=30));
console.log(`  (DEAD, kept: following same-colour patches look to look put her on trees 30-59%: her patches got matched to the trees' patches)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
