// t_understudy (v4.14, the user: "i meant like a under study who watches and adds to the pool"). The Understudy notes every act she makes
// and, between acts, works 16 old moments out again with what is true now, writing into the pool she chooses from (experience replay).
// RepeatWorld (12 identical pipes, plain ground): what is learned at one pipe pays at the next. 5 seeds, 12000 frames, digging off (this
// is about learning, not searching). Measure: mean frames to clear a pipe after the 4th. Known-bad: the same studying with each moment's
// outcome swapped for another's at random (understudyMode:'shuffle'): it adds noise to the pool, not knowledge.
//   1  with the understudy she clears pipes faster than alone, on average and in most seeds
//   2  it is the knowledge, not the extra updates: studying the shuffled notebook does no better than alone
const {SeeActReact}=require('../src/sar.js'), {RepeatWorld}=require('./jump_world.js'), res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(seed,o){ const w=new RepeatWorld(), J=new SeeActReact({seed,discover:false,...o}), T=[]; let cur=-1,t0=0;
  for(let f=0;f<12000;f++){ w.pads[0]=J.frame(w); w.runFrame(); const i=w.pipes.findIndex(([px])=>w.x>px-40&&w.x<px+16); if(i>=0&&i!==cur&&T[i]===undefined){ cur=i; t0=f; } if(cur>=0&&w.x>w.pipes[cur][0]+16){ T[cur]=f-t0; cur=-1; } }
  const L=T.slice(4).filter(x=>x!==undefined); return {late:L.length?L.reduce((a,b)=>a+b)/L.length:1e9, U:J.under}; }
const U=[1,2,3,4,5].map(s=>run(s,{})), A=[1,2,3,4,5].map(s=>run(s,{understudy:false})), X=[1,2,3,4,5].map(s=>run(s,{understudyMode:'shuffle'}));
const m=R=>R.reduce((t,r)=>t+r.late,0)/R.length, f=R=>R.map(r=>Math.round(r.late)).join(' / ');
console.log(`  with understudy : ${f(U)}  (it studied ${U.map(r=>Math.round(r.U.studied/r.U.watched)).join('/')} old moments per act lived)`);
console.log(`  alone           : ${f(A)}`); console.log(`  shuffled notes  : ${f(X)}`);
const wins=U.filter((r,i)=>r.late<A[i].late).length;
chk(`with the understudy ${Math.round(m(U))} frames per pipe vs ${Math.round(m(A))} alone (${Math.round(100-100*m(U)/m(A))}% faster), better in ${wins} of 5 seeds`, m(U)<0.9*m(A)&&wins>=3);
chk(`known-bad: the shuffled notebook gives ${Math.round(m(X))}, no better than alone (${Math.round(m(A))}): the gain is what it learned`, m(X)>=0.95*m(A));
console.log(`  (AMBER, kept: on the textured scrolling course (4000 frames, 5 seeds) there was no clear effect: furthest point 1641 px on average`);
console.log(`   with the understudy vs 1774 alone, finishing 1/5 vs 2/5; within the spread of 5 seeds, and slightly the wrong way)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
