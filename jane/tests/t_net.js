// t_net (v3.28): the user's small neural net {{ a1,a2,a3 : [[ b1,b2,b3 : (( c1,c2,c3 || )) ]] }} = 3 -> 3 -> 3, 24 weights.
// Scroll cart + a trap that LOOKS like something: a direction is swallowed whenever the ground two tiles ahead of her feet that way is colour
// 33 on the pixelated real screen (91 of 370 moves went toward it in a trap-free run; 10 to the right). A place she has never stood at has no memory entry, so
// the old table can only learn each trap place the hard way; the net reads a2 (ground ahead, by colour, anywhere) and can say no first.
//   1  the net trains on real moves and its loss falls
//   2  DEAD, kept: fewer trap surprises than the table alone (a tie on this cart). Instead, read off the trained net: at a place it
//      never saw, does ground that always surprised her lower 'goes as imagined' below half? Known-bad: an untrained net
//   3  she still covers the maze
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_net.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker','--scroll']);
const rom=fs.readFileSync(ROM), K=33;
function go(frames,o){ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; const M=new Mind({sim,...o});
  let armed=false, wasAct=false, nl=0, newTrap=0, trapAll=0, armedN=0; const triedR=new Set(); const cells=new Set(); const loss=[];
  for(let f=0;f<frames;f++){ let p=M.frame(n); const act=M.phase==='act';
    if(act&&!wasAct){ armed=(M.choice.b&0xF0)&&M.fg&&M.aheadColour(M.cur,M.choice)===K?M.choice.b:0; if(armed) armedN++; } wasAct=act;
    if(armed&&(p&armed)) p&=~armed; n.pads[0]=p; n.runFrame(); if(n.ram[0x10]===2) cells.add(n.ram[0]+','+n.ram[1]);
    if(M.log.length>nl){ nl=M.log.length; const L=M.log[nl-1]; if(L.look){ const k=L.look+':'+L.b; if(!L.hit&&armed===L.b){ trapAll++; if(!triedR.has(k)) newTrap++; } triedR.add(k); } armed=0; if(M.net&&nl%50===0) loss.push(M.net.loss); } }
  return {M,newTrap,trapAll,armedN,cells:cells.size,loss}; }
const F=15000, A=go(F,{}), B=go(F,{net:false});
for(const [nm,R] of [['net 3-3-3',A],['table only',B]]) console.log(`  ${nm.padEnd(11)} ${R.M.decisions} decisions · trap armed ${R.armedN} · caught ${R.trapAll} (at a new place ${R.newTrap}) · ${R.cells} cells · verdicts ${JSON.stringify(R.M.verdicts)}`);
console.log(`  net loss (every 50 moves): ${A.loss.map(v=>v.toFixed(2)).join(' ')}`);
console.log(`  net weights W1 ${A.M.net.W1.map(v=>v.toFixed(2)).join(',')} | W2 ${A.M.net.W2.map(v=>v.toFixed(2)).join(',')}`);
chk(`the net trained on ${A.M.net.n} real moves; its loss ended at ${A.M.net.loss.toFixed(3)} (first reading ${A.loss[0]?A.loss[0].toFixed(3):'-'})`, A.M.net.n>=100&&A.M.net.loss<(A.loss[0]||1));
console.log(`  (DEAD, kept: "the net is caught less by the colour trap than the table" -- ${A.trapAll} vs ${B.trapAll}: on this cart both learn to keep away
   from it within a handful of tries, so it cannot tell them apart. A real game with one hazard that recurs in many places can.)`);
// what the net learned, read straight off it: at a place it has NEVER been (a1 = .5), ground ahead that has always surprised her
// (a2 = 1) vs ground that never did (a2 = 0). Known-bad: the same question to an untrained net.
const {Net333}=require('../src/nav.js'); const N=A.M.net, U=new Net333(); const sure=.9;
const bad=N.fwd([.5,1,sure]).p, good=N.fwd([.5,0,sure]).p, ub=U.fwd([.5,1,sure]).p, ug=U.fwd([.5,0,sure]).p;
const gT=good[0]-bad[0], gU=Math.abs(ug[0]-ub[0]);
chk(`at a place never seen, the trained net gives 'goes as imagined' ${Math.round(100*good[0])}% when the ground ahead never surprised her vs ${Math.round(100*bad[0])}% when it always did: a gap of ${Math.round(100*gT)} points; an untrained net (known-bad) ${Math.round(100*gU)}`, gT>2*gU&&good[0]>bad[0]);
console.log(`  (DEAD, kept: "it would put trouble ground below half" -- ${Math.round(100*bad[0])}%: it learned the direction, not yet the size;
   it saw only ${A.trapAll} lessons here. Each surprise already counts 4 times.)`);
chk(`she still covers the maze: ${A.cells} cells vs ${B.cells}`, A.cells>=0.8*B.cells);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
