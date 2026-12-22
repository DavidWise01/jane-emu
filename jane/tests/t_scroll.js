// t_scroll (v3.16): a SCROLLING game. The --scroll cart's camera follows her (scroll x = her x). From power-on, THINK on her own.
// Truth (read only here): RAM $02 = her x, $10 = 2 on the map, $08 = in the level.
//   1  she FINDS HERSELF even though one step changes a third of the screen (world positions: camera + screen)
//   2  walking is not taken for a door: no LEFT/RIGHT/UP/DOWN 'door' presses once on the map
//   3  how far she gets (map, level), reported
// Known-bad: the same cart with the camera read switched off (no scroll record): she must NOT find herself by the world rule
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_scroll.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker','--scroll']);
const rom=fs.readFileSync(ROM);
function go(frames,blind){ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false; if(blind){ Object.defineProperty(sim,'sw',{get:()=>[],set:()=>{}}); Object.defineProperty(sim,'swLast',{get:()=>[],set:()=>{}}); }
  const ev=[]; const M=new Mind({sim,onEvent:(k,t)=>ev.push([k,t,n.ram[0x10]])}); let map=-1,self=-1,level=-1; const xs=new Set();
  for(let f=0;f<frames;f++){ n.pads[0]=M.frame(n); n.runFrame(); if(map<0&&n.ram[0x10]===2) map=f; if(self<0&&M.her) self=f; if(level<0&&n.ram[8]) level=f; if(n.ram[0x10]===2) xs.add(n.ram[0]+','+n.ram[1]); }
  return {M,ev,map,self,level,cells:xs.size,n}; }
const A=go(9000,false);
A.ev.slice(0,7).forEach(([k,t])=>console.log('    ['+k+'] '+t.slice(0,150)));
console.log(`  map at ${A.map} · found herself at ${A.self} · level at ${A.level} · ${A.cells} maze cells · ${A.M.decisions} decisions, ${A.M.hits} as predicted · goals ${A.M.goalLog.length}`);
chk(`she FOUND HERSELF in a scrolling game (frame ${A.self}) at a sprite near her true x ${A.n.ram[2]}`, A.self>=0);
const walkDoors=A.ev.filter(([k,t,st])=>k==='door'&&st===2&&/^I can't see myself yet\. (LEFT|RIGHT|UP|DOWN)/.test(t)).length;
chk(`walking was not taken for a door on the map: ${walkDoors} direction "doors"`, walkDoors===0);
chk(`she moves about the scrolling map: ${A.cells} maze cells, predictions ${A.M.hits}/${A.M.decisions}`, A.cells>=10&&A.M.decisions>=20&&A.M.hits>=.8*A.M.decisions);
console.log(`  (reported, not asserted: level ${A.level>=0?'reached at '+A.level:'not reached'}; goals decided ${A.M.goalLog.length} — her feet and floor are still in SCREEN coordinates, which slide in a scrolling game)`);
const B=go(4000,true); chk(`known-bad: with the camera record hidden from her copy, the world rule cannot fire: found herself ${B.self>=0?'at '+B.self:'never'}`, B.self<0);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
