// t_memcap (v3.27): memory is capped when kept, lessons first. 10,000 fake experiences, 500 of them with a surprise.
const {Mind}=require('../src/nav.js'); const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const M=new Mind({}); for(let i=0;i<10000;i++) M.xmem.set('g'+i+':128',{n:1+(i%7),miss:i<500?1:0});
const d=M.memDump(), js=JSON.stringify(d), lessons=d.x.filter(e=>e[2]>0).length;
chk(`10,000 experiences kept as ${d.x.length} (${(js.length/1024).toFixed(0)} KB)`, d.x.length===4000&&js.length<200*1024);
chk(`all 500 lessons (surprises) kept: ${lessons}`, lessons===500);
const N=new Mind({}); chk(`a fresh Mind loads them back: ${N.memLoad(JSON.parse(js))}`, N.xmem.size===4000);
const full=M.memDump(1e9); chk(`known-bad: uncapped it is ${(JSON.stringify(full).length/1024).toFixed(0)} KB`, full.x.length===10000);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
