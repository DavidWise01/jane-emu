// t_ego (v4.10, the user: "that did nothing, but have jane use the 0,0,0 as her perspective to see the sprite"). RepeatWorld: 12 identical
// pipes, plain ground, so the situation at every pipe looks the same from where she stands. Her values (what to do) are keyed by her view
// from (0,0,0): the 15 x 11 squares around her. Truth here only: her x and the pipes. 5 seeds, 12000 frames.
//   1  she learns from her own view: most of her looks are egocentric once she has found herself
//   2  what she learns carries pipe to pipe: after the 4th pipe she clears each one faster than the same Jane seeing the whole screen
//      (known-bad: ego:false), on average and in most seeds
const {SeeActReact}=require('../src/sar.js'), {RepeatWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(o,seed){ const w=new RepeatWorld(), J=new SeeActReact({seed,...o}); const T=[]; let cur=-1,t0=0;
  for(let f=0;f<12000;f++){ w.pads[0]=J.frame(w); w.runFrame(); const i=w.pipes.findIndex(([px])=>w.x>px-40&&w.x<px+16); if(i>=0&&i!==cur&&T[i]===undefined){ cur=i; t0=f; } if(cur>=0&&w.x>w.pipes[cur][0]+16){ T[cur]=f-t0; cur=-1; } }
  const late=T.slice(4).filter(x=>x!==undefined); return {J,T,late:late.length?late.reduce((a,b)=>a+b)/late.length:1e9,egoShare:J.egoLooks/J.t}; }
const E=[1,2,3,4,5].map(s=>run({discover:false},s)), S=[1,2,3,4,5].map(s=>run({ego:false,discover:false},s));   /* v4.11: measured without the dig, which this test is not about (with it the run took over an hour) */ const av=A=>A.reduce((t,r)=>t+r.late,0)/A.length;
console.log(`  her own view : frames per pipe after the 4th ${E.map(r=>Math.round(r.late)).join(' / ')} · share of looks from (0,0,0) ${E.map(r=>Math.round(100*r.egoShare)+'%').join(' / ')}`);
console.log(`  whole screen : frames per pipe after the 4th ${S.map(r=>Math.round(r.late)).join(' / ')}`);
chk(`she learns from her own view in most looks (${E.map(r=>Math.round(100*r.egoShare)+'%').join(', ')})`, E.every(r=>r.egoShare>0.5));
const wins=E.filter((r,i)=>r.late<S[i].late).length;
chk(`learning carries pipe to pipe: ${Math.round(av(E))} vs ${Math.round(av(S))} frames per pipe after the 4th (${Math.round(100-100*av(E)/av(S))}% faster), better in ${wins} of 5 seeds`, av(E)<0.9*av(S)&&wins>=3);
console.log(`  (DEAD, kept: judging NEWNESS from her view too -- identical pipes all looked "seen before" and newness stopped pulling her on: 605 vs 391)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
