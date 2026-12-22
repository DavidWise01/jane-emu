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
{ const n=toMap(), M=mind(n); const cells=new Set(); let level=-1; const drops=[];
  for(let f=0;f<FR;f++){ const was=M.phase; const pad=M.frame(n); if(was==='see'&&M.phase==='think'&&M.dropped.length&&drops.length<40) drops.push({st:M.state,b:M.dropped}); n.pads[0]=pad; n.runFrame(); cells.add(n.ram[0]+','+n.ram[1]); if(level<0&&n.ram[8]) level=f; }
  const L=M.log; console.log(`  ${M.decisions} decisions in ${FR} frames · predictions right ${M.hits} · surprises ${M.surprises} · ${cells.size} maze cells · level ${level>=0?'reached at frame '+level:'not reached'}`);
  M.journal.slice(-4).forEach(t=>console.log('    JANE: '+t));
  // 1 truth for the drops: from the same moment, the dropped button does not move her (RAM)
  const chk1=new core.NES(rom); chk1.apu.synth=false; let ok=0, tot=0; for(const d of drops) for(const b of d.b){ chk1.load(d.st); const x=chk1.ram[2], y=chk1.ram[3]; chk1.pads[0]=0; chk1.runFrame(); for(let k=0;k<40;k++){ chk1.pads[0]=k<4?b:0; chk1.runFrame(); } tot++; if(chk1.ram[2]===x&&chk1.ram[3]===y) ok++; }
  const pressedDropped=L.filter(e=>e.dropped.includes(e.b)).length;
  chk(`SEE limits DO: ${ok}/${tot} buttons she dropped as 'changes nothing' really don't move her (truth), and she pressed a dropped one ${pressedDropped} times`, tot>=10&&ok===tot&&pressedDropped===0);
  const close=L.filter(e=>e.ext), clear=L.filter(e=>!e.ext), mean=a=>a.reduce((s,e)=>s+e.hes,0)/Math.max(1,a.length);
  chk(`HESITATE grows with doubt: close calls ${close.length} took ${(mean(close)/60).toFixed(2)} s on average, clear ones ${clear.length} took ${(mean(clear)/60).toFixed(2)} s; longest ${(Math.max(...L.map(e=>e.hes))/60).toFixed(2)} s`, close.length>=3&&clear.length>=3&&mean(close)>mean(clear)&&Math.max(...L.map(e=>e.hes))<=M.cap+2*M.H/M.per*2+20);
  chk(`REFLECT: her predictions came true on ${M.hits}/${M.decisions} decisions`, M.decisions>=30&&M.hits>=.9*M.decisions);
  // 4 random presses, same timing (a press of 4 frames, 40-frame actions, the same mean pause)
  const pauseMean=Math.round(mean(L)); const r=rng(3), n2=toMap(), cells2=new Set(); let t=0, b=0, phase=0;
  for(let f=0;f<FR;f++){ if(phase===0){ if(++t>=pauseMean){ t=0; phase=1; b=[0x80,0x40,0x20,0x10][Math.floor(r()*4)]; } n2.pads[0]=0; } else { n2.pads[0]=t<4?b:0; if(++t>=40){ t=0; phase=0; } } n2.runFrame(); cells2.add(n2.ram[0]+','+n2.ram[1]); }
  chk(`seeing + thinking explores: ${cells.size} maze cells vs ${cells2.size} for random presses with the same timing`, cells.size>cells2.size); }
{ const n=toMap(), M=mind(n); const f0=M.find.bind(M); M.find=(x,ref)=>{ const T=f0(x,ref); return (T&&x===M.sim)?{...T,cx:T.cx+40}:T; };
  for(let f=0;f<2500;f++){ n.pads[0]=M.frame(n); n.runFrame(); }
  chk(`known-bad: predictions sabotaged by +40 px: she called ${M.surprises}/${M.decisions} of them surprises`, M.decisions>=10&&M.surprises>=.9*M.decisions); }
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
