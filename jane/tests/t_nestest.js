// nestest in automation mode: every logged line must match PC A X Y P SP and the CPU cycle count. Known-bad: one broken ADC carry must fail early.
const fs=require('fs'); const {NES}=require('../src/core.js');
function run(mutate){ const n=new NES(fs.readFileSync((process.env.NTR||'/tmp/ntr')+'/other/nestest.nes')); if(mutate) mutate(n); n.PC=0xc000; n.cyc=7;
  const log=fs.readFileSync((process.env.NTR||'/tmp/ntr')+'/other/nestest.log','utf8').trim().split(/\r?\n/); let ok=0, first=null;
  const h=(v,w=2)=>v.toString(16).toUpperCase().padStart(w,'0');
  for(const L of log){ const exp={pc:L.slice(0,4),a:L.match(/A:(\w\w)/)[1],x:L.match(/X:(\w\w)/)[1],y:L.match(/Y:(\w\w)/)[1],p:L.match(/P:(\w\w)/)[1],sp:L.match(/SP:(\w\w)/)[1],cyc:+L.match(/CYC:(\d+)/)[1]};
    const got={pc:h(n.PC,4),a:h(n.A),x:h(n.X),y:h(n.Y),p:h(n.P),sp:h(n.S),cyc:n.cyc};
    if(JSON.stringify(exp)!==JSON.stringify(got)){ first={line:ok+1,exp,got,text:L.slice(0,48)}; break; } ok++;
    try{ const c=n.step(); n.cyc+=c; for(let i=0;i<c*3;i++) n.ppuDot(); }catch(e){ first={line:ok+1,err:e.message}; break; } }
  return {ok,total:log.length,first,official:n.ram[2],unofficial:n.ram[3]}; }
const r=run(); console.log('nestest: '+r.ok+'/'+r.total+' lines match'+(r.first?' · first mismatch '+JSON.stringify(r.first):'')+' · result bytes $02='+r.official+' $03='+r.unofficial);
const {OPS}=require('../src/core.js'); const keep=OPS[0x69];
OPS[0x69]=[(c,a)=>{ const v=c.rd(a), s=c.A+v; c.P=(c.P&0xbe)|(s>0xff?1:0); c.A=c.nz(s); },'imm',2]; // ADC #imm that forgets the carry in
const k=run(); OPS[0x69]=keep; console.log('KNOWN-BAD (ADC ignores carry-in): '+(k.ok<r.ok?'caught at line '+(k.ok+1):'NOT CAUGHT'));
process.exit(r.ok===r.total&&k.ok<r.ok?0:1);
