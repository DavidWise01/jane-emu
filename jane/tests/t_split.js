// t_split (v3.26, the user: "jane cant learn or remember what is wrong lol. can you pixelate the screen and seperate janes character from
// the rest of the game"). Scroll cart (the camera follows her, as in SMB3) + a trap only the real console has: in some maze cells (truth,
// read only here: RAM $00 x-cell a multiple of 3, >= 6, odd y-cell) RIGHT is swallowed; her imagination still moves her.
//   1  PIXELATE + SEPARATE: the screen is 32x30 cells; her own sprites cover a few of them (figure), the rest is ground
//   2  LEARN: memory keyed by what the ground looks like around her cuts trap surprises vs no memory (known-bad). The claim that it beats
//      the old screen-square key is DEAD on this cart (a tie), kept visible
//   3  REMEMBER: a fresh Mind that LOADS the first run's memory is caught less in its first 4000 frames than a fresh Mind that starts
//      blank (known-bad)
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind,FG,memOf}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_split.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker','--scroll']);
const rom=fs.readFileSync(ROM);
function go(frames,o,load){ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; const M=new Mind({sim,...o});
  if(load) M.memLoad(load); let prevP=0, trapHits=0, trapTries=0; const cells=new Set(); let fgSeen=null;
  for(let f=0;f<frames;f++){ let p=M.frame(n); const trap=n.ram[0x10]===2&&n.ram[0]%3===0&&n.ram[0]>=6&&n.ram[1]%2===1;
    if(trap&&(p&0x80)&&!(prevP&0x80)){ trapTries++; } prevP=p; if(trap&&(p&0x80)) p&=~0x80; n.pads[0]=p; n.runFrame();
    if(n.ram[0x10]===2) cells.add(n.ram[0]+','+n.ram[1]); if(!fgSeen&&M.fg&&n.ram[0x10]===2) fgSeen=M.fg; }
  const rightMiss=M.log.filter(L=>!L.hit&&L.b===0x80).length;
  return {M,cells:cells.size,rightMiss,rate:rightMiss/Math.max(1,M.decisions),fgSeen,trapTries}; }
const F=12000;
const A=go(F,{}), B=go(F,{memKey:'place'}), Z=go(F,{cortex2:false});
for(const [nm,R] of [['ground-keyed (new)',A],['screen-keyed (old)',B],['no memory',Z]]) console.log(`  ${nm.padEnd(20)} ${R.M.decisions} decisions · trap surprises ${R.rightMiss} (${(100*R.rate).toFixed(1)}%) · ${R.cells} cells · memory ${R.M.xmem.size} · verdicts ${JSON.stringify(R.M.verdicts)}`);
const fg=A.fgSeen; const nf=fg?fg.f.reduce((a,b)=>a+b,0):0;
chk(`pixelated to 32x30 = ${fg?fg.g.length:0} cells; her sprites cover ${nf} of them (figure), ${960-nf} are ground`, fg&&fg.g.length===960&&nf>=1&&nf<=12);
{ const n=new core.NES(rom); for(let f=0;f<60;f++) n.runFrame(); const m=memOf(n); chk(`known-bad: with no sprites of hers named, the figure is empty (${FG.figure(m.oam,m.tall,null).reduce((a,b)=>a+b,0)} cells)`, FG.figure(m.oam,m.tall,null).reduce((a,b)=>a+b,0)===0); }
chk(`LEARN: ground-keyed memory is caught by the trap ${(100*A.rate).toFixed(1)}% of moves vs ${(100*Z.rate).toFixed(1)}% with no memory (known-bad)`, A.rate<0.3*Z.rate);
console.log(`  (DEAD, kept: "the screen-square key fails on a scrolling screen" -- on this cart it did as well: ${(100*B.rate).toFixed(1)}%. The camera here does not
   pin her to one spot of the glass, so her screen square still tells places apart. Only a real side-scroller can test that claim.)`);
chk(`and she still gets about: ${A.cells} cells (screen-keyed ${B.cells}, no memory ${Z.cells})`, A.cells>=0.7*Z.cells);
// REMEMBER across sessions
const dump=JSON.parse(JSON.stringify(A.M.memDump())); const F2=4000;
const C=go(F2,{},dump), D=go(F2,{});
console.log(`  saved memory: ${dump.x.length} experiences, ${JSON.stringify(dump).length} bytes of JSON`);
chk(`REMEMBER: a new session that loads the old memory is caught ${C.rightMiss} times in its first ${F2} frames vs ${D.rightMiss} starting blank (known-bad)`, C.rightMiss<0.7*D.rightMiss);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
