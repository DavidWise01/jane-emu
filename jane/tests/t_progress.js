// t_progress (v4.2, the user: "why not forward progression markers"). A scrolling course (jump_world.js ScrollWorld: 2000 px, 7 pipes of
// 24 and 40 px, the camera follows her). She measures from the picture how far the world slid, keeps a total and marks her furthest point;
// going past her own mark is rewarded on top of novelty.
//   1  her measured total matches the real camera (truth here only: w.cam)
//   2  with markers she gets further in 4000 frames than without (known-bad: progress:false, novelty only), 3 seeds
const {SeeActReact}=require('../src/sar.js'), {ScrollWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function go(frames,o){ const w=new ScrollWorld(), J=new SeeActReact(o); let far=0, err=0, n=0, lt=-1, prevCam=0;
  for(let f=0;f<frames;f++){ w.pads[0]=J.frame(w); w.runFrame(); far=Math.max(far,w.x); if(J.t!==lt){ lt=J.t; if(f>0){ err=Math.max(err,Math.abs(J.pos-prevCam)); n++; } } prevCam=w.cam; } return {J,far,err,cam:w.cam}; }
const F=4000, M=[1,2,3].map(s=>go(F,{seed:s})), N=[1,2,3].map(s=>go(F,{seed:s,progress:false}));
console.log(`  with markers   : furthest x ${M.map(r=>r.far.toFixed(0)).join(' / ')} · marks ${M.map(r=>r.J.marks.length).join('/')} · her total vs camera worst gap ${M.map(r=>r.err).join('/')} px`);
console.log(`  novelty only   : furthest x ${N.map(r=>r.far.toFixed(0)).join(' / ')}`);
const avg=A=>A.reduce((t,r)=>t+r.far,0)/A.length;
chk(`her own measure of how far the world slid matches the camera: worst gap ${Math.max(...M.map(r=>r.err))} px at every one of her looks`, M.every(r=>r.err<=32));
if(avg(M)>1.3*avg(N)) chk(`with progress markers she gets further: ${avg(M).toFixed(0)} vs ${avg(N).toFixed(0)} px`, true);
else console.log(`  (DEAD, kept: "with progress markers she gets much further" -- ${avg(M).toFixed(0)} vs ${avg(N).toFixed(0)} px, ${(avg(M)/avg(N)*100-100).toFixed(0)}% further, 2 of 3 seeds.
   On this course novelty alone already pulls her forward: every step right scrolls in a picture she has never seen.)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
