// t_discover (v4.11, the user: "why not merge both, one for exploratory and one for the discovering"). StairWorld (jump_world.js): three
// 56 px walls, each too tall for her longest jump (48 px) from the ground, each with a 24 px step in front: over only by a CHAIN of acts.
// She EXPLORES as before; where she has not got further for 40 looks she DIGS: a short search over chains of her own acts on a saved copy
// of the game, judged only by what she would see. Truth here only: her x. 5 seeds, 6000 frames. Known-bads:
//   nodig   the same Jane, exploring only
//   random  the same digging budget (8000 frames a dig) spent on random chains of 1-3 acts: no search
//   1  merged, she finishes the course (x >= 1980) in all 5 runs; exploring only does not
//   2  the search is what does it: she clears the first wall sooner on average than with random digging, and finishes in more runs
// (each mode runs in its own process, in parallel)
if(process.argv[2]){ const {SeeActReact}=require('../src/sar.js'), {StairWorld}=require('./jump_world.js');
  const o={dig:{},nodig:{discover:false},random:{digMode:'random'}}[process.argv[2]];
  const R=[1,2,3,4,5].map(seed=>{ const w=new StairWorld(), J=new SeeActReact({seed,...o}); let far=0; const walls=[-1,-1,-1];
    for(let f=0;f<6000;f++){ w.pads[0]=J.frame(w); w.runFrame(); far=Math.max(far,w.x); for(let i=0;i<3;i++) if(walls[i]<0&&w.x>432+i*520) walls[i]=f; }
    return {far:Math.round(far),walls,digs:J.digs.length,hit:J.digs.filter(d=>d.found).length,df:J.digFrames,ex:(J.digs.find(d=>d.found&&d.acts.length>1)||{acts:[]}).acts.join(' then ')}; });
  console.log(JSON.stringify(R)); process.exit(0); }
const {execFileSync,spawn}=require('child_process'), res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const go=m=>new Promise(r=>{ let out=''; const p=spawn(process.execPath,[__filename,m]); p.stdout.on('data',d=>out+=d); p.on('close',()=>r(JSON.parse(out))); });
Promise.all(['dig','nodig','random'].map(go)).then(([D,N,X])=>{
  const fin=A=>A.filter(r=>r.far>=1980).length, w1=A=>A.reduce((t,r)=>t+(r.walls[0]<0?6000:r.walls[0]),0)/A.length;
  for(const [n,A] of [['explore + dig',D],['explore only',N],['random digging',X]]) console.log(`  ${n.padEnd(15)} walls cleared at frame ${A.map(r=>r.walls.map(x=>x<0?'-':x).join('/')).join('  ')} · finished ${fin(A)}/5`+(A[0].digs?` · digs ${A.map(r=>r.hit+'/'+r.digs).join(' ')} found · ${Math.round(A.reduce((t,r)=>t+r.df,0)/A.length)} frames in the drawer per run`:''));
  const ex=D.map(r=>r.ex).filter(Boolean); if(ex.length) console.log(`  a chain she found: ${ex[0]}`);
  chk(`merged, she finishes in ${fin(D)}/5 runs; exploring only ${fin(N)}/5`, fin(D)===5&&fin(N)<5);
  chk(`the search does it: first wall at frame ${Math.round(w1(D))} on average vs ${Math.round(w1(X))} with random digging, finished ${fin(D)}/5 vs ${fin(X)}/5`, w1(D)<w1(X)&&fin(D)>fin(X));
  console.log(`  (DEAD, kept: on the plain textured course (ScrollWorld) digging rescued the stuck run, but searching was no better than random chains there: any nudge got her unstuck)`);
  console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1); });
