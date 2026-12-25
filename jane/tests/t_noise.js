// t_noise (v4.3, the user: "thats just random noise lol"). Is she distinguishable from a masher? Three worlds' worth of numbers, 3 seeds:
//   1  on the scrolling course she reaches the end (1990 px) in 4000 frames; random does not get near (known-bad: random policy)
//   2  she lets go of the pad about half as often as before (v4.2 let go after every act: walk-stop-walk-stop, which reads as noise)
//   3  START/SELECT (which do nothing here) are a small share of her acts vs random's ~16%
const {SeeActReact}=require('../src/sar.js'), {ScrollWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(frames,o){ const w=new ScrollWorld(), J=new SeeActReact(o); let far=0, stops=0, pp=0, useless=0, n=0;
  for(let f=0;f<frames;f++){ const p=J.frame(w); if(pp&&!p) stops++; pp=p; w.pads[0]=p; w.runFrame(); far=Math.max(far,w.x); if(J.ph===1&&!J.lead){ n++; if(/START|SELECT/.test(J.acts[J.b].name)) useless++; } }
  return {far:Math.round(far),stops:stops/frames*100,useless:useless/Math.max(1,n)*100}; }
const F=4000, S=[1,2,3].map(s=>run(F,{seed:s,cortex:false,ego:false,discover:false,understudy:false})), O=[1,2,3].map(s=>run(F,{seed:s,smooth:false,cortex:false,ego:false,discover:false,understudy:false})), R=[1,2,3].map(s=>run(F,{seed:s,policy:'random',smooth:false,cortex:false,discover:false,understudy:false}));
const av=(A,k)=>A.reduce((t,r)=>t+r[k],0)/A.length;
for(const [nm,A] of [['v4.3',S],['v4.2 (let go every act)',O],['random',R]]) console.log(`  ${nm.padEnd(24)} furthest ${A.map(r=>r.far).join('/')} · let-go per 100 frames ${av(A,'stops').toFixed(1)} · START/SELECT ${av(A,'useless').toFixed(1)}%`);
chk(`she reaches the end of the course in all 3 runs (${S.map(r=>r.far).join(', ')}); random at best ${Math.max(...R.map(r=>r.far))}`, S.every(r=>r.far>=1980)&&Math.max(...R.map(r=>r.far))<1000);
chk(`she lets go ${av(S,'stops').toFixed(1)} times per 100 frames vs ${av(O,'stops').toFixed(1)} before`, av(S,'stops')<0.7*av(O,'stops'));
chk(`useless buttons are ${av(S,'useless').toFixed(1)}% of her acts vs ${av(R,'useless').toFixed(1)}% for random`, av(S,'useless')<0.4*av(R,'useless'));
console.log(`  (still true: she changes act 7 times in 10 -- in a picture she has never seen, an untried act is still the most promising one)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
