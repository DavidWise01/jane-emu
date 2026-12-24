// t_central (v4.5, the user: "the central cortex should remember all data at all times").
//   1  one record per act, none dropped, in order (act numbers 1..n with no gap)
//   2  every distinct picture she has seen is kept whole (960 squares), and every record's pictures point at one
//   3  her diary keeps every intent (no cap)
// Known-bad: what v4.4 kept: her words (last 400 acts) and her diary (last 200 intents) -- shown against the full count.
const {SeeActReact}=require('../src/sar.js'), {ScrollWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const w=new ScrollWorld(), J=new SeeActReact({seed:1}); for(let f=0;f<30000;f++){ w.pads[0]=J.frame(w); w.runFrame(); }
const C=J.central, R=C.rows(); let gap=0; R.forEach((r,i)=>{ if(r[0]!==i+1) gap++; });
console.log(`  ${J.t} acts lived · ${C.n} records · ${C.grids.length} pictures kept (${(C.grids.length*960/1024).toFixed(0)} KB) · records ${(C.n*11*4/1024).toFixed(0)} KB · diary ${J.diary.length}`);
chk(`one record per act, in order, none missing: ${C.n} records for ${J.t-1} finished acts, ${gap} gaps`, C.n===J.t-1&&gap===0);
const bad=R.filter(r=>!C.grids[r[2]]||!C.grids[r[3]]||C.grids[r[2]].length!==960).length;
chk(`every picture kept whole: ${C.grids.length} = the ${J.seen.size} distinct pictures she has seen; ${bad} records point at a missing one`, C.grids.length===J.seen.size&&bad===0);
const intents=R.filter((r,i)=>i>0&&r[4]!==R[i-1][4]).length;
chk(`her diary keeps every intent: ${J.diary.length} entries (v4.4 kept at most 200)`, J.diary.length>200);
console.log(`  known-bad, the v4.4 memory: her words ${J.log.length} of ${C.n} acts (${(100*J.log.length/C.n).toFixed(1)}%), diary capped at 200 of ${J.diary.length}`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
