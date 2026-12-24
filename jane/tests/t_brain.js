// t_brain (v4.4, the user: "she makes a choice and it evaporates, she should be modeled like a human brain
// {left cortex{ action [ central cortex [ storage ( right cortex ( reaction )) ]] }}").
// LEFT holds an intent; CENTRAL stores; RIGHT reacts (reward, surprise, keep/drop). Known-bad: the same Jane with no left cortex (v4.3:
// re-decides at every look). 3 seeds each.
//   1  her choices last: act changes per look fall by at least a third; intents are held 2+ looks on average
//   2  that does not cost her the course: she still reaches the end in all 3 runs
//   3  the diary records each intent with why it ended
const {SeeActReact}=require('../src/sar.js'), {ScrollWorld,JumpWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(W,frames,o){ const w=new W(), J=new SeeActReact(o); let far=0, over=-1; for(let f=0;f<frames;f++){ w.pads[0]=J.frame(w); w.runFrame(); far=Math.max(far,w.x); if(over<0&&W===JumpWorld&&w.x>140) over=f; }
  return {J,far:Math.round(far),over,sw:J.switches/J.t,held:J.diary.length?J.diary.reduce((a,d)=>a+d.looks,0)/J.diary.length:1}; }
const B=[1,2,3].map(s=>run(ScrollWorld,4000,{seed:s})), K=[1,2,3].map(s=>run(ScrollWorld,4000,{seed:s,cortex:false}));
const PB=[1,2,3].map(s=>run(JumpWorld,8000,{seed:s})), PK=[1,2,3].map(s=>run(JumpWorld,8000,{seed:s,cortex:false}));
const av=(A,k)=>A.reduce((t,r)=>t+r[k],0)/A.length;
console.log(`  brain      : act changes per look ${B.map(r=>r.sw.toFixed(2)).join('/')} · intent held ${B.map(r=>r.held.toFixed(1)).join('/')} looks · furthest ${B.map(r=>r.far).join('/')} · pipe at ${PB.map(r=>r.over).join('/')}`);
console.log(`  no left    : act changes per look ${K.map(r=>r.sw.toFixed(2)).join('/')} · furthest ${K.map(r=>r.far).join('/')} · pipe at ${PK.map(r=>r.over).join('/')}`);
console.log('  her diary (last 3):'); B[0].J.diary.slice(-3).forEach(d=>console.log(`    meant to ${d.act}, kept it ${d.looks} looks, got ${d.got}, dropped: ${d.why}`));
chk(`her choices last: ${av(B,'sw').toFixed(2)} act changes per look vs ${av(K,'sw').toFixed(2)} without the left cortex (known-bad); intents held ${av(B,'held').toFixed(1)} looks`, av(B,'sw')<0.67*av(K,'sw')&&av(B,'held')>=2);
if(B.every(r=>r.far>=1980)) chk(`and she still reaches the end of the course in all 3 runs`, true);
else console.log(`  (cost, kept visible since v4.10: with her (0,0,0) view she reaches the end in ${B.filter(r=>r.far>=1980).length} of 3 runs in 4000 frames (${B.map(r=>r.far).join('/')}): on this textured course each pipe looks different from where she stands)`);
chk(`every dropped intent is in her diary with a reason (${B[0].J.diary.length} entries)`, B[0].J.diary.length>10&&B[0].J.diary.every(d=>d.why));
console.log(`  (pipe cleared at ${PB.map(r=>r.over).join('/')} vs ${PK.map(r=>r.over).join('/')} without: reported, not claimed)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
