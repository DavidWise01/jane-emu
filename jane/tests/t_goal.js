// t_goal (v3.14): GOALS. She decides what to do from what she SEES (background tiles), with no reward. World test cartridge, from the map.
// Truth (read only here): RAM $08 = inside the level; the screen layout (tile 0 floor, 1 wall, 2 the level panel, 3 the gate).
//   1  FEET + FLOOR: she learns by herself that tile 0 is floor and tile 1 is not
//   2  her goals are real landmarks (the panel or the gate), announced in her journal
//   3  while she has a goal, most of her moves make progress towards it (>= 70%)
//   4  DECIDING beats WANDERING: with goals she reaches the level; and sooner than novelty alone (if novelty reaches it at all)
// Known-bad: nothing may count as rare (rare=0): she must say nothing stands out and never set a goal.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind,Reach,memOf}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_goal.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM);
function toMap(){ const n=new core.NES(rom); n.apu.synth=false; let f=0; while(n.ram[0x10]!==2&&f<3000){ n.pads[0]=(f%40<4)?0x08:0; n.runFrame(); f++; } n.pads[0]=0; for(let k=0;k<40;k++) n.runFrame(); return n; }
const NOISE=new Uint8Array(2048); { const n=toMap(); let a=Uint8Array.from(memOf(n).vram); for(let f=0;f<240;f++){ n.runFrame(); const b=memOf(n).vram; for(let i=0;i<2048;i++) if(a[i]!==b[i]) NOISE[i]=1; } }
function room(n){ const m=memOf(n); let h=2166136261; for(let i=0;i<960;i++){ if(NOISE[i]) continue; h^=m.vram[i]; h=Math.imul(h,16777619); } return (h>>>0).toString(36)+'.'+m.pal[0]; }
function run(opts,FR=6000){ const n=toMap(), sim=new core.NES(rom); sim.apu.synth=false; const M=new Mind({sim,room,...opts}); const R=new Reach(); R.probe(sim,n.save(),8); M.setHer(R.who(memOf(n)));
  let level=-1, prog=0, withGoal=0; for(let f=0;f<FR;f++){ const d0=M.log.length; n.pads[0]=M.frame(n); n.runFrame(); if(level<0&&n.ram[8]) level=f; }
  for(const e of M.log) if(e.prog!==undefined){ withGoal++; if(e.prog>0) prog++; }
  return {M,level,prog,withGoal}; }
const G=run({goals:true}), N=run({goals:false}); { const pre=G.M.log.filter((e,i)=>e.prog!==undefined); }

console.log(`  feet offset ${G.M.off} · floor tiles she learned: [${[...G.M.floorIds]}] (purity ${(100*G.M.purity).toFixed(0)}%) · goals tried: ${[...G.M.tried].map(k=>k.split('|')[1]).join(', ')}`);
chk(`FEET + FLOOR: she learned by standing that tile 0 is floor and tile 1 (wall) is not: floor = [${[...G.M.floorIds]}]`, G.M.floorIds.has(0)&&!G.M.floorIds.has(1));
const announced=G.M.goalLog; const realL=announced.filter(g=>(g.x===22&&g.y===7)||(g.x===20&&g.y===17)); console.log('  goals she decided on: '+announced.map(g=>'tile '+g.x+','+g.y+' (kind '+g.id+', '+g.n+' on screen, '+g.d0+' tiles away) at frame '+g.f).join(' · '));
chk(`she DECIDED: ${announced.length} goals announced, ${realL.length} of them the real landmarks (the panel at 22,7 or the gate at 20,17)`, announced.length>=1&&realL.length===announced.length);
chk(`while she had a goal, ${G.prog}/${G.withGoal} of her moves made progress towards it`, G.withGoal>=5&&G.prog>=.7*G.withGoal);
console.log(`  reached the level: with goals ${G.level>=0?'at frame '+G.level:'no'} · novelty alone ${N.level>=0?'at frame '+N.level:'no'} (6000 frames each)`);
chk(`DECIDING beats WANDERING: with goals she reached the level ${G.level>=0?'at frame '+G.level:'never'}; novelty alone ${N.level>=0?'at frame '+N.level:'never'}`, G.level>=0&&(N.level<0||G.level<N.level));
const K=run({goals:true,rare:0},3000); const said=K.M.journal.some(t=>t.startsWith('nothing I have not tried stands out'));
chk(`known-bad: when nothing may count as rare she says "nothing ... stands out" (${said}) and set ${K.M.goalLog.length} goals`, said&&K.M.goalLog.length===0);
// v3.15 FROM POWER-ON, ON HER OWN: no explorer, no help, no reward. Her own room sense, doors when she can't see herself.
{ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; const ev=[]; const M=new Mind({sim,onEvent:(k,t)=>ev.push([k,t])});
  let map=-1, self=-1, level=-1; for(let f=0;f<9000;f++){ n.pads[0]=M.frame(n); n.runFrame(); if(map<0&&n.ram[0x10]===2) map=f; if(self<0&&M.her) self=f; if(level<0&&n.ram[8]) level=f; }
  ev.slice(0,8).forEach(([k,t])=>console.log('    ['+k+'] '+t)); console.log(`  power-on: map at ${map} · found herself at ${self} · level at ${level} · ${ev.length} archive events`);
  chk(`from POWER-ON with no help she opened the doors to the map (frame ${map}), found herself (${self}), decided, and reached the level (${level})`, map>=0&&self>=0&&level>=0&&ev.some(e=>e[0]==='door')&&ev.some(e=>e[0]==='goal')); }
{ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; const ev=[]; const M=new Mind({sim,onEvent:(k,t)=>ev.push([k,t])});
  for(let f=0;f<3000;f++){ M.frame(n); n.pads[0]=0; n.runFrame(); }
  const stuck=ev.filter(e=>e[0]==='stuck').length, door=ev.filter(e=>e[0]==='door').length;
  // v3.17: "stuck" is now said only where the screen held still after a press; on the animated intro the room changes by itself, so not every door gets it (was: every door)
  chk(`known-bad: the real console ignores her (pads held at 0): she tried ${door} door(s), said "that door did not open" ${stuck} time(s), never reached the map (${n.ram[0x10]!==2}) or claimed herself (${!M.her})`, door>=1&&stuck>=1&&n.ram[0x10]!==2&&!M.her); }
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
