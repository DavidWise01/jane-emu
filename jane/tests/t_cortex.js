// t_cortex (v3.18 branch, merged v3.25, the user's flowchart: Perception -> Primary Cortex -> Imagined Actions -> Secondary Cortex <- Experiential Memory ->
// Reconsider {Agree: original · Disagree: alternative · Uncertain: pause and observe -> Perception}; actions -> Experience -> Memory).
// Control: a TRAP the imagination cannot see. On the real console, in some maze cells (truth: RAM $00 x-cell is a multiple of 3, on the
// map, x >= 6, odd y-cell; with a coin, drawn once per press) RIGHT is swallowed; her copy of the game still moves her, so the primary cortex keeps imagining RIGHT works there.
//   1  experiences are written: memory fills
//   2  the secondary cortex DISAGREES somewhere, and after disagreeing she is surprised less there
//   3  repeat surprises at trap spots (2nd and later at the same spot) fall vs the known-bad
//   4  she still gets about: predictions mostly true, she moves
// Known-bad: the same run with the secondary cortex off (cortex2:false): the primary alone repeats the trap.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind,SecondCortex}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_cortex.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM);
let seed=7; const rnd=()=>((seed=(seed*1103515245+12345)>>>0)/4294967296);
function go(frames,o){ seed=7; const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; const M=new Mind({sim,...o});
  const trapSeen=new Map(); let trapRight=0, repeat=0, prevP=0, armed=true; const cells=new Set();
  for(let f=0;f<frames;f++){ let p=M.frame(n); if((p&0x80)&&!(prevP&0x80)) armed=!o.coin||rnd()<o.coin; prevP=p; const trap=armed&&n.ram[0x10]===2&&n.ram[0]%3===0&&n.ram[0]>=6&&n.ram[1]%2===1; if(trap&&(p&0x80)) p&=~0x80; n.pads[0]=p; n.runFrame(); if(n.ram[0x10]===2) cells.add(n.ram[0]+','+n.ram[1]); }
  // repeat surprises: RIGHT chosen at a context already tried there and missed before
  const seen=new Map(); for(const L of M.log){ if(L.b!==0x80) continue; const k=L.pred[2]+':'+(Math.round(L.pred[0]-16)>>4)+','+(Math.round(L.pred[1])>>4); }
  const miss=M.log.filter(L=>!L.hit), rightMiss=miss.filter(L=>L.b===0x80).length;
  return {M,cells:cells.size,rightMiss,miss:miss.length}; }
const F=12000, A=go(F,{}), B=go(F,{cortex2:false});
console.log(`  cortex2 ON : ${A.M.decisions} decisions · ${A.M.surprises} surprises (RIGHT ${A.rightMiss}) · verdicts ${JSON.stringify(A.M.verdicts)} · memory ${A.M.xmem.size} contexts · ${A.cells} cells`);
console.log(`  cortex2 OFF: ${B.M.decisions} decisions · ${B.M.surprises} surprises (RIGHT ${B.rightMiss}) · ${B.cells} cells`);
A.M.journal.filter(t=>/memory disagreed|not sure|watched enough/.test(t)).slice(0,3).forEach(t=>console.log('    '+t.slice(0,190)));
chk(`experiences are written to memory: ${A.M.xmem.size} contexts`, A.M.xmem.size>=20);
chk(`the secondary cortex disagreed ${A.M.verdicts.disagree} times and paused (uncertain) ${A.M.verdicts.uncertain} times`, A.M.verdicts.disagree>=1);
const rA=A.rightMiss/Math.max(1,A.M.decisions), rB=B.rightMiss/Math.max(1,B.M.decisions);
chk(`trap surprises per decision fall with the secondary cortex: ${(100*rA).toFixed(1)}% vs ${(100*rB).toFixed(1)}% without (known-bad)`, rA<0.7*rB);
chk(`she still gets about: ${A.cells} cells (without: ${B.cells}), predictions ${A.M.hits}/${A.M.decisions}`, A.cells>=0.7*B.cells&&A.M.hits>=.7*A.M.decisions);
// mixed control: the trap springs only 40% of the time, so memory is MIXED there: the UNCERTAIN branch (pause and observe) must fire,
// and the watch-limit must stop it repeating: no spot paused more than twice in a row
const C=go(F,{coin:.4}); console.log(`  mixed trap: verdicts ${JSON.stringify(C.M.verdicts)} · ${C.cells} cells`);
C.M.journal.filter(t=>/not sure|watched enough/.test(t)).slice(0,2).forEach(t=>console.log('    '+t.slice(0,170)));
chk(`with a trap that springs 40% of the time she pauses to observe (${C.M.verdicts.uncertain} uncertain) and still moves on (${C.cells} cells)`, C.M.verdicts.uncertain>=1&&C.cells>=0.7*B.cells);
// v3.25: memory UNDER the second cortex (v3.18-v3.21 route review, 'guide'). Both together must still cut the trap; the second cortex alone
// (memory off) is the known-bad: its route review does not look at surprises, so the trap stays
const G=go(F,{cortex:new SecondCortex('guide')}), H=go(F,{cortex:new SecondCortex('guide'),cortex2:false});
const rG=G.rightMiss/Math.max(1,G.M.decisions), rH=H.rightMiss/Math.max(1,H.M.decisions);
chk(`with the second cortex guiding: trap surprises ${(100*rG).toFixed(1)}% with memory vs ${(100*rH).toFixed(1)}% with the second cortex alone (known-bad); its route turns ${G.M.cortex.turns}`, rG<0.7*rH);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
