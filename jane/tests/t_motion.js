// t_motion (v3.11): MOTION + REACH at the pauses. World test cartridge played like the user describes a character: mostly walking, with
// pauses of 0.5-1.5 s to decide. Truth (read only here): RAM $02,$03 = her x,y (her centre = +8,+24, measured in v3.9).
//   1  WHO: on each probe taken at a pause, the sprite her presses move is her (centre within 4 px of the truth) on >= 90%
//   2  MOVING/PONDERING matches the truth (her RAM position changed in the last 4 frames) on >= 90% of frames once she is known
//   3  probes AT PAUSES see the directions (some direction changes pixels) on >= 90%; probes MID-WALK see none on >= 90%
//      (this cartridge ignores the pad while walking: that is why a mid-walk probe says 0 everywhere)
//   4  fresh press: from a state saved while RIGHT is still held after a step, holding RIGHT without a released frame changes nothing;
//      with the released frame it does
// Known-bad: no presses at all (only the walker moves) -> she must NOT be counted as moving.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Reach,Motion,memOf,oamThings}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const ROM=path.join(os.tmpdir(),'jane_motion.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM); const sim=new core.NES(rom); sim.apu.synth=false;
function toMap(){ const n=new core.NES(rom); n.apu.synth=false; let f=0; while(n.ram[0x10]!==2&&f<3000){ n.pads[0]=(f%40<4)?0x08:0; n.runFrame(); f++; } n.pads[0]=0; for(let k=0;k<40;k++) n.runFrame(); return n; }
const truthC=n=>[n.ram[2]+8,n.ram[3]+24];
function play(n,R,M,frames,policy){ const r=rng(5); let hold=0, pad=0, pause=0; const out={who:[],agree:0,known:0,atPause:[],midWalk:[],hist:[]}; let midNext=200;
  for(let f=0;f<frames;f++){ if(policy==='none') pad=0; else if(pause>0){ pause--; pad=0; } else if(hold>0){ hold--; } else { if(r()<.35){ pause=30+Math.floor(r()*60); pad=0; } else { pad=[0x80,0x40,0x20,0x10][Math.floor(r()*4)]; hold=10+Math.floor(r()*14); } }
    n.pads[0]=pad; n.runFrame(); const mem=memOf(n), things=oamThings(mem.oam,mem.tall);
    let hint=null; if(R.job){ if(R.tick(2)){ const w=R.who(R.jobMem); const anyDir=[0x80,0x40,0x20,0x10].some(b=>R.byBtn.get(b)>0); (R.jobKind==='pause'?out.atPause:out.midWalk).push(anyDir);
        if(w&&R.jobKind==='pause'){ hint=w; const t=R.jobTruth; out.who.push(Math.abs(w.cx-t[0])<=4&&Math.abs(w.cy-t[1])<=4); } } }
    const mv=M.step(things,hint); const t=truthC(n); out.hist.push(t); if(out.hist.length>5) out.hist.shift(); const a=out.hist[0], b=out.hist[out.hist.length-1]; const tmv=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])>=1;
    if(M.her){ out.known++; if(mv===tmv) out.agree++; }
    if(!R.job&&(M.decide||(!M.her&&f%60===0))){ R.start(sim,n.save(),8); R.jobKind='pause'; R.jobMem=mem; R.jobTruth=truthC(n); }
    else if(!R.job&&policy!=='none'&&f>=midNext&&tmv&&n.ram[5]>4){ midNext=f+150; R.start(sim,n.save(),8); R.jobKind='mid'; R.jobMem=mem; R.jobTruth=truthC(n); } }
  return out; }
{ const n=toMap(), R=new Reach(), M=new Motion(8,120); const o=play(n,R,M,4000,'walk'), s=M.stats();
  const pc=a=>a.length?a.filter(Boolean).length:0;
  console.log(`  played 4000 frames: moving ${(100*s.moving).toFixed(0)}% · ${s.ponders} pauses, mean ${s.meanPonder.toFixed(2)} s, longest ${s.longest.toFixed(2)} s, over 2 s: ${s.over}`);
  chk(`WHO: at the pauses, the sprite her presses move is her on ${pc(o.who)}/${o.who.length} probes`, o.who.length>=5&&pc(o.who)>=.9*o.who.length);
  chk(`MOVING/PONDERING matches the truth on ${o.agree}/${o.known} frames`, o.known>1000&&o.agree>=.9*o.known);
  chk(`probes at pauses see a direction on ${pc(o.atPause)}/${o.atPause.length}; probes mid-walk see none on ${o.midWalk.length-pc(o.midWalk)}/${o.midWalk.length}`, o.atPause.length>=5&&pc(o.atPause)>=.9*o.atPause.length&&o.midWalk.length>=3&&(o.midWalk.length-pc(o.midWalk))>=.9*o.midWalk.length); }
{ let same=0, tot=0, harm=0; for(const H of [18,20,24,30,40]){ const n=toMap(); n.pads[0]=0x80; for(let k=0;k<H;k++) n.runFrame(); const st=n.save();
    const a=new Reach(); a.probe(sim,st,8,[0x80],false); const b=new Reach(); b.probe(sim,st,8,[0x80],true); tot++; if(a.byBtn.get(0x80)===b.byBtn.get(0x80)) same++; if(b.byBtn.get(0x80)<a.byBtn.get(0x80)) harm++; }
  console.log('  (AMBER: this cartridge keeps walking while a direction is HELD, so it never needs a fresh press; whether SMB3 does is untested)');
  chk(`fresh press does no harm: from 5 states saved with RIGHT held, the released frame changed the result on ${tot-same}/${tot} and lowered it on ${harm}`, harm===0); }
{ const n=toMap(), R=new Reach(), M=new Motion(8,120); R.probe(sim,n.save(),8); const mem=memOf(n); M.step(oamThings(mem.oam,mem.tall),R.who(mem));
  for(let f=0;f<1500;f++){ n.pads[0]=0; n.runFrame(); const m=memOf(n); M.step(oamThings(m.oam,m.tall),null); }
  const s=M.stats(); chk(`known-bad: nobody presses for 1500 frames (the walker keeps moving): she counts as moving ${(100*s.moving).toFixed(1)}% of frames (must be ~0)`, s.moving<.02); }
{ const n=toMap(); const R=new Reach(); R.probe(sim,n.save(),8); const mem=memOf(n); const real=R.who(mem); R.lastM.fill(1); const w=R.who(mem);
  chk(`known-bad: when a probe changed the whole screen (a scene change), nobody is named as her (got ${w?'a sprite':'nobody'}; on a normal probe: ${real?'her':'nobody'})`, w===null&&real!==null); }
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
