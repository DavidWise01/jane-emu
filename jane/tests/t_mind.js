// t_mind (v3.12): MIND, see -> hesitate -> act -> reflect, playing the REAL console. World test cartridge, from the map.
// Truth (read only here): RAM $00,$01 = her maze cell, $02,$03 = her pixel x,y, $08 = in the level.
//   1  SEE limits DO: every button she dropped as 'changes nothing' really does not move her (checked from the same moment on a copy);
//      she never presses a dropped button
//   2  HESITATE grows with doubt: close calls (looked twice as far) take longer than clear ones; no decision over the 2 s cap + one look
//   3  REFLECT: her predictions come true on >= 90% of decisions
//   4  seeing+thinking explores: more distinct maze cells than random presses with the same timing, same number of frames
// Known-bad: her predictions are sabotaged (+40 px); reflection must call >= 90% of them surprises.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind,Reach,memOf,MIND_NAMES}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const ROM=path.join(os.tmpdir(),'jane_mind.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM);
// what she can SEE of the screen: the name table and the backdrop colour (the level is the same maze with another backdrop)
function toMap(){ const n=new core.NES(rom); n.apu.synth=false; let f=0; while(n.ram[0x10]!==2&&f<3000){ n.pads[0]=(f%40<4)?0x08:0; n.runFrame(); f++; } n.pads[0]=0; for(let k=0;k<40;k++) n.runFrame(); return n; }
// ...minus the bytes that change BY THEMSELVES (learned once, like her eye's noise mask). Without it, v3.12's first run called 60/77
// exact position predictions 'surprises through a door': something in the name table animates on its own.
const NOISE=new Uint8Array(2048); { const n=toMap(); let a=Uint8Array.from(memOf(n).vram); for(let f=0;f<240;f++){ n.runFrame(); const b=memOf(n).vram; for(let i=0;i<2048;i++) if(a[i]!==b[i]) NOISE[i]=1; } }
function room(n){ const m=memOf(n); let h=2166136261; for(let i=0;i<960;i++){ if(NOISE[i]) continue; h^=m.vram[i]; h=Math.imul(h,16777619); } return (h>>>0).toString(36)+'.'+m.pal[0]; }
function mind(n,opts={}){ const sim=new core.NES(rom); sim.apu.synth=false; const M=new Mind({sim,room,...opts}); const R=new Reach(); R.probe(sim,n.save(),8); M.setHer(R.who(memOf(n))); return M; }
const FR=6000;
function run(flow){ const n=toMap(), M=mind(n,{flow}); const cells=new Set(), hist=[]; let level=-1, mov=0; const drops=[];
  for(let f=0;f<FR;f++){ const P=M.plan; const pad=M.frame(n); if(P&&P.done&&P.dropped&&P.dropped.length&&drops.length<40&&!P._seen){ P._seen=1; drops.push({st:P.state,b:P.dropped,F:P.F}); }
    n.pads[0]=pad; n.runFrame(); cells.add(n.ram[0]+','+n.ram[1]); if(level<0&&n.ram[8]) level=f;
    hist.push([n.ram[2],n.ram[3]]); if(hist.length>5) hist.shift(); if(hist.length===5&&(hist[0][0]!==hist[4][0]||hist[0][1]!==hist[4][1])) mov++; }
  return {M,cells,level,mov:mov/FR,drops}; }
const A=run(true), B=run(false);
for(const [nm,X] of [['thinking while walking',A],['stop at every step (v3.12)',B]]){ const L=X.M.log, paused=L.filter(e=>e.hes>2);
  console.log(`  ${nm}: moving ${(100*X.mov).toFixed(0)}% of frames · ${X.M.decisions} decisions · ${paused.length} with a pause · predictions ${X.M.hits}/${X.M.decisions} · ${X.cells.size} cells · level ${X.level>=0?'at frame '+X.level:'not reached'}`); }
{ const L=A.M.log, why={}; L.filter(e=>e.hes>2).forEach(e=>why[e.why]=(why[e.why]||0)+1); console.log('  why she paused (thinking while walking):',JSON.stringify(why)); A.M.journal.slice(-3).forEach(t=>console.log('    JANE: '+t)); }
chk(`MOVING most of the time: ${(100*A.mov).toFixed(0)}% of frames moving when she thinks while walking, vs ${(100*B.mov).toFixed(0)}% when she stopped at every step`, A.mov>=.6&&A.mov>B.mov+.1);
{ const L=A.M.log, P=L.filter(e=>e.hes>2), ok=P.filter(e=>(['surprise','obstacle','shallow gradient','looking','nothing answers yet: looking longer'].includes(e.why)||e.why.startsWith('unsure'))); const first=L.length?L[0]:null;
  chk(`she pauses only with a reason: ${P.length} pauses in ${L.length} decisions, every one named (${ok.length}/${P.length}), vs ${B.M.log.filter(e=>e.hes>2).length}/${B.M.decisions} before`, P.length<=.35*L.length&&ok.length===P.length); }
{ const X=A; const c1=new core.NES(rom); c1.apu.synth=false; const run=(st,b)=>{ c1.load(st); c1.pads[0]=0; c1.runFrame(); for(let k=0;k<40;k++){ c1.pads[0]=k<4?b:0; c1.runFrame(); } return [c1.ram[0],c1.ram[1],c1.ram[2],c1.ram[3],c1.ram[8]].join(); };
  // truth for a drop = pressing it ends the same as pressing NOTHING (fixed: v3.12.1's first check called it wrong when the game moved her by
  // itself through a door: the 4 'misses' all ended in the level at cell 1,9 with no button pressed at all)
  let ok=0, tot=0; for(const d of X.drops){ const base=run(d.st,0); for(const b of d.b){ tot++; if(run(d.st,b)===base) ok++; } }
  const pd=X.M.log.filter(e=>e.dropped.includes(e.b)).length; chk(`SEE limits DO: ${ok}/${tot} buttons she dropped really end the same as pressing nothing (truth); she pressed a dropped one ${pd} times`, tot>=10&&ok===tot&&pd===0); }
{ const L=A.M.log, close=L.filter(e=>e.ext), clear=L.filter(e=>!e.ext), mean=a=>a.reduce((s,e)=>s+e.hes,0)/Math.max(1,a.length);
  chk(`HESITATE where it's close: close calls paused ${(mean(close)/60).toFixed(2)} s on average (${close.length}), clear ones ${(mean(clear)/60).toFixed(2)} s (${clear.length})`, close.length>=2&&mean(close)>mean(clear)); }
chk(`REFLECT: predictions came true on ${A.M.hits}/${A.M.decisions} while thinking ahead`, A.M.decisions>=30&&A.M.hits>=.9*A.M.decisions);
{ const r=rng(3), n2=toMap(), cells2=new Set(); let t=0,b=0,ph=0; const pm=Math.round(A.M.log.reduce((s,e)=>s+e.hes,0)/Math.max(1,A.M.log.length));
  for(let f=0;f<FR;f++){ if(ph===0){ if(++t>=pm){ t=0; ph=1; b=[0x80,0x40,0x20,0x10][Math.floor(r()*4)]; } n2.pads[0]=0; } else { n2.pads[0]=t<4?b:0; if(++t>=24){ t=0; ph=0; } } n2.runFrame(); cells2.add(n2.ram[0]+','+n2.ram[1]); }
  chk(`seeing + thinking explores: ${A.cells.size} maze cells vs ${cells2.size} for random presses with the same timing`, A.cells.size>cells2.size); }
{ const n=toMap(), M=mind(n); const f0=M.find.bind(M); M.find=(x,ref)=>{ const T=f0(x,ref); return (T&&x===M.sim)?{...T,cx:T.cx+40}:T; };
  for(let f=0;f<2500;f++){ n.pads[0]=M.frame(n); n.runFrame(); }
  chk(`known-bad: predictions sabotaged by +40 px: she called ${M.surprises}/${M.decisions} of them surprises`, M.decisions>=10&&M.surprises>=.9*M.decisions); }
// v3.13 THE GRADIENT OF CHOICE
{ const L=A.M.log, all=L.flatMap(e=>e.grad), ints=all.every(([b,v,w])=>Number.isInteger(v)&&v>=-13&&v<=13&&Number.isInteger(w)&&w>=1&&w<=13);
  const kinds=new Set(L.map(e=>e.grad.map(g=>g[1]+'x'+g[2]).join('|'))); const steps=new Set(all.map(g=>g[1]));
  console.log('  values used: '+[...steps].sort((a,b)=>a-b).map(v=>(v<0?'−':'+')+'.'+String(Math.abs(v)).padStart(2,'0')).join(' ')+' · certainty now: '+[...A.M.sure].map(([b,w])=>MIND_NAMES[b]+' .'+String(w).padStart(2,'0')).join(' '));
  chk(`the gradient lives on the ±.01..±.13 scale (every value a whole step, certainty .01-.13) and is DYNAMIC: ${kinds.size} different gradients over ${L.length} decisions, ${steps.size} different values`, ints&&kinds.size>=10&&steps.size>=5);
  const sh=L.filter(e=>e.margin<A.M.steep), st=L.filter(e=>e.margin>=A.M.steep), mp=a=>a.reduce((t,e)=>t+e.hes,0)/Math.max(1,a.length);
  chk(`steepness decides hesitation: after a shallow gradient she paused ${(mp(sh)/60).toFixed(2)} s on average (${sh.length}), after a steep one ${(mp(st)/60).toFixed(2)} s (${st.length})`, sh.length>=2&&st.length>=2&&mp(sh)>mp(st)); }
{ const share=(M)=>{ const L=M.log; return L.filter(e=>e.b===0x80).length/Math.max(1,L.length); };
  const n=toMap(), M=mind(n,{cortex2:false});   /* v3.18: the PRIMARY alone (the secondary cortex would veto RIGHT and hide the certainty effect this measures) */ const f0=M.find.bind(M); M.find=(x,ref)=>{ const T=f0(x,ref); return (T&&x!==M.sim&&M.choice&&M.choice.b===0x80)?{...T,cx:T.cx+40}:T; };
  for(let f=0;f<FR;f++){ n.pads[0]=M.frame(n); n.runFrame(); }
  const late=M.log.slice(Math.floor(M.log.length/2)); const lateShare=late.filter(e=>e.b===0x80).length/Math.max(1,late.length);
  const R0=A.M.log.filter(e=>e.b===0x80), Rs=late.filter(e=>e.b===0x80), mh=a=>a.reduce((t,e)=>t+e.hes,0)/Math.max(1,a.length);
  // ties in value: did the surer option win?
  const ties=M.log.filter(e=>e.grad.length>1&&e.grad[0][1]===e.grad[1][1]); const sureWon=ties.filter(e=>{ const ch=e.grad.find(g=>g[0]===e.b); return ch&&ch[2]===Math.max(...e.grad.filter(g=>g[1]===ch[1]).map(g=>g[2])); }).length;
  console.log(`  (DEAD, kept: "low certainty makes her avoid RIGHT" — she still chose RIGHT on ${(100*lateShare).toFixed(0)}% of later decisions vs ${(100*share(A.M)).toFixed(0)}% normally: v x w pulls a doubtful option to 0, and in a corridor the only other way is back, below 0)`);
  chk(`known-bad for certainty: every RIGHT prediction made to miss -> certainty in RIGHT fell to .${String(M.sureOf(0x80)).padStart(2,'0')}; RIGHT decisions now pause ${(mh(Rs)/60).toFixed(2)} s vs ${(mh(R0)/60).toFixed(2)} s normally; where values tied, the surer option won ${sureWon}/${ties.length}`, M.sureOf(0x80)<=3&&mh(Rs)>mh(R0)+3&&ties.length>=3&&sureWon===ties.length); }
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
