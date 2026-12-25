// t_grade (v4.13, the user: "add to jane a performance monitor that goes from start to end and grades"). gradeRun() reads the central
// cortex's whole record from start to end and grades PROGRESS, CONTROL and SELF A-F, per 1000 frames and over the run. Its cut points
// are made up (AMBER), so the test is whether the GRADES SEPARATE good play from bad on a course with truth. ScrollWorld, 3 seeds, 6000
// frames. Known-bad: random buttons (the same player with policy:'random').
//   1  Jane grades higher than random buttons in every seed, by a full grade on average
//   2  Jane's PROGRESS mark agrees with the truth: her mark is higher in the seed where truth says she got further per frame
//      (here: Jane always beats random on truth, so her PROGRESS mark must beat random's in every seed)
//   3  grading the same record twice gives the same grades (it reads only the record)
const {SeeActReact,gradeRun}=require('../src/sar.js'), {ScrollWorld}=require('./jump_world.js'), res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function run(seed,o){ const w=new ScrollWorld(), J=new SeeActReact({seed,...o}); let far=0, farF=0; for(let f=0;f<6000;f++){ w.pads[0]=J.frame(w); w.runFrame(); if(w.x>far+0.5){ far=w.x; farF=f; } }
  const g=gradeRun(J); return {J,g,truth:Math.round(far*1000/Math.max(1000,farF))}; }
const A=[1,2,3].map(s=>run(s,{})), B=[1,2,3].map(s=>run(s,{policy:'random',smooth:false,cortex:false,discover:false}));
const line=(n,X)=>console.log(`  ${n.padEnd(14)} ${X.map(r=>r.g.grade+' '+r.g.gpa.toFixed(2)+' [P '+(r.g.subjects.PROGRESS||'-')+' C '+r.g.subjects.CONTROL+' S '+r.g.subjects.SELF+'] truth '+r.truth+' px/1000f').join(' · ')}`);
line('Jane',A); line('random buttons',B);
const gap=A.reduce((t,r,i)=>t+r.g.gpa-B[i].g.gpa,0)/3;
chk(`Jane above random buttons in every seed (${A.map((r,i)=>(r.g.gpa-B[i].g.gpa).toFixed(2)).join(', ')}), ${gap.toFixed(2)} grade points on average`, A.every((r,i)=>r.g.gpa>B[i].g.gpa)&&gap>=1);
chk(`PROGRESS mark follows the truth: Jane's mark beats random's in every seed (truth: ${A.map((r,i)=>r.truth+' vs '+B[i].truth).join(', ')})`, A.every((r,i)=>r.g.run.G.PROGRESS>B[i].g.run.G.PROGRESS));
const again=gradeRun(A[0].J); chk(`the same record graded twice gives the same: ${again.grade} ${again.gpa} = ${A[0].g.grade} ${A[0].g.gpa}`, JSON.stringify(again)===JSON.stringify(A[0].g));
console.log(`  (DEAD, kept: (1) grading per ACT made random buttons look faster than Jane -- their acts are longer; now per frame. (2) windows after a`);
console.log(`   finished course graded her for standing still; now PROGRESS and CONTROL stop at her last new ground. (3) on PathMap, a map that never`);
console.log(`   slides, the grade could NOT tell Jane (B, B, B) from random buttons (B, B, A): with no PROGRESS mark, CONTROL and SELF do not separate them.)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
