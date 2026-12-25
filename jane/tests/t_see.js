// t_see (v4.6, the user: "can you fine tune even further the what jane sees part??"; his Punch-Out screen: every look "never seen before").
// A one-screen ring with a ticking clock and a flickering crowd along the top (jump_world.js BusyRing). She learns which squares change by
// themselves (while she does nothing: a WAIT blink every 40 acts) and leaves them out of what makes a picture "the same picture".
//   1  the squares she marks as restless are the crowd and clock (top two rows), and none of the ring where she moves
//   2  newness means something again: the share of looks she calls "never seen before" drops (known-bad: mask off) by at least a third
//   3  the fine eye: 64 x 60 squares (display), 4x the detail of the 32 x 30 she reasons with
const {SeeActReact}=require('../src/sar.js'), {BusyRing}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(o,seed){ const w=new BusyRing(), J=new SeeActReact({seed,...o}); for(let f=0;f<12000;f++){ w.pads[0]=J.frame(w); w.runFrame(); }
  const R=J.central.rows(), half=R.slice(R.length/2); let crowd=0, other=0; for(let i=0;i<960;i++) if(J.restN>=8&&J.restCh[i]>J.restT){ if((i>>5)<2) crowd++; else other++; }
  return {J,w,newShare:half.filter(r=>r[6]===1).length/half.length,crowd,other}; }
const M=[1,2,3].map(s=>run({ego:false,understudy:false},s)), K=[1,2,3].map(s=>run({mask:false,ego:false,understudy:false},s));   /* v4.10: measured without the (0,0,0) view, which changes where she goes */ const av=(A,k)=>A.reduce((t,r)=>t+r[k],0)/A.length;
console.log(`  learned mask : restless squares in the crowd/clock rows ${M.map(r=>r.crowd).join('/')} of 64 · elsewhere ${M.map(r=>r.other).join('/')} · "never seen" share ${M.map(r=>(r.newShare*100).toFixed(0)+'%').join('/')}`);
console.log(`  no mask      : "never seen" share ${K.map(r=>(r.newShare*100).toFixed(0)+'%').join('/')}`);
chk(`restless squares are the crowd and clock: ${av(M,'crowd').toFixed(0)} of 64 there, ${av(M,'other').toFixed(1)} anywhere else`, av(M,'crowd')>=32&&M.every(r=>r.other===0));
chk(`"never seen before" falls from ${(av(K,'newShare')*100).toFixed(0)}% to ${(av(M,'newShare')*100).toFixed(0)}% of looks`, av(M,'newShare')<0.67*av(K,'newShare'));
const fine=M[0].J.lookFine(M[0].w.frame); chk(`the fine eye: ${fine.length} squares (64 x 60), 4x the ${960} she reasons with`, fine.length===3840);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
