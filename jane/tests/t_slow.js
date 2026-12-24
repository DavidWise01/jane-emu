// t_slow (v3.29, the user: "jane moved left and right at the second map screen only"). Maze cart: the way on is the level panel, where A
// opens the level only after a 48-frame BLACK SCREEN, like a level node on a map. Goals OFF (the landmark rule already presses A at rare
// tiles; here she must find it by imagining). Found: her imagination stopped 24 frames after 'she is not moving' -- inside the black screen --
// so A read 'nothing happens' and only LEFT/RIGHT ever scored. Now, while the screen is dark (rendering off), she keeps watching up to 96
// frames. Known-bad: the old way (fadeWatch:false). Truth (here only): RAM $08 = 1 inside the level.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_slow.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM);
function go(frames,o){ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; const M=new Mind({sim,goals:false,cortex2:false,net:false,...o});
  let inF=-1, A=0; const seenA=[]; const adv=M.advance.bind(M); M.advance=k=>{ const P=M.plan, was=P&&P.done; adv(k); if(P&&!was&&P.done){ const a=P.out.find(x=>x.b===1); if(a) seenA.push(a); } };
  for(let f=0;f<frames;f++){ const p=M.frame(n); if(p&1) A++; n.pads[0]=p; n.runFrame(); if(inF<0&&n.ram[8]===1){ inF=f; break; } } return {M,inF,A,seenA}; }
const F=20000, S=go(F,{}), K=go(F,{fadeWatch:false});
const d=R=>R.seenA.length?R.seenA[0]:null;
console.log(`  watching through the dark : inside at frame ${S.inF} · A imagined ${S.seenA.length} times, first: ${d(S)?d(S).H+' frames, door '+d(S).door:'-'}`);
console.log(`  old (stops in the dark)   : inside at frame ${K.inF} · A imagined ${K.seenA.length} times, first: ${d(K)?d(K).H+' frames, door '+d(K).door:'-'}`);
chk(`pressing A on the panel is imagined THROUGH the black screen and read as a door (${d(S)?d(S).H:0} frames)`, d(S)&&d(S).door&&d(S).H>48);
chk(`so she gets into the level (frame ${S.inF})`, S.inF>=0);
chk(`known-bad: the old imagination stops in the dark (${d(K)?d(K).H:0} frames, door ${d(K)?d(K).door:'-'}) and she never gets in in ${F} frames`, K.inF<0);
console.log(`  (DEAD, kept: "a long look at buttons that seemed dead, when she paces" -- it fired 68 times and found nothing: A was never dead,
   it was imagined for too short a time. Off by default.)`);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
