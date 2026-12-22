// t_menu (v3.17, after the user's SMB3 REPORT): a title screen with a MENU CURSOR (like 1P/2P) that SELECT flips; START begins the game.
// On SMB3 she "found herself" at 100,97 (a title sprite) and weighed START/SELECT as moves. Truth (read only here): RAM $10 = 1 title,
// 2 map; the cursor is the sprite at x 80 on the title.
//   1  on the title she does NOT take the cursor for herself
//   2  she leaves the title and reaches the map
//   3  she finds herself on the map (the walker), and START/SELECT never appear among her moves once she knows herself
//   4  her room sense on an animated screen: if the mask wore away, she used what the screen is made of (reported)
// Known-bad: the v3.16 rule (START/SELECT in the self probe) must take the cursor for her.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Mind}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_menu.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker','--menu']);
const rom=fs.readFileSync(ROM);
function go(frames,o){ const n=new core.NES(rom); n.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false;
  const ev=[]; const M=new Mind({sim,...o,onEvent:(k,t)=>ev.push([k,t,n.ram[0x10]])}); let map=-1,cursorSelf=0,mapSelf=-1; const xs=new Set();
  for(let f=0;f<frames;f++){ n.pads[0]=M.frame(n); n.runFrame(); const st=n.ram[0x10];
    if(M.her&&st===1&&Math.abs(M.her.cx-84)<=8) cursorSelf++; if(map<0&&st===2) map=f; if(mapSelf<0&&st===2&&M.her) mapSelf=f; if(st===2) xs.add(n.ram[0]+','+n.ram[1]); }
  const bad=M.log.filter(L=>L.b===8||L.b===4).length;
  return {M,ev,map,cursorSelf,mapSelf,cells:xs.size,bad}; }
const A=go(6000,{});
A.ev.slice(0,6).forEach(([k,t])=>console.log('    ['+k+'] '+t.slice(0,140)));
chk(`on the title she did not take the cursor for herself (${A.cursorSelf} frames as the cursor)`, A.cursorSelf===0);
chk(`she left the title: map at frame ${A.map}`, A.map>=0);
chk(`on the map she found herself (frame ${A.mapSelf}) and START/SELECT were among her weighed moves ${A.bad} times`, A.mapSelf>=0&&A.bad===0);
console.log(`  (reported: ${A.cells} maze cells · predictions ${A.M.hits}/${A.M.decisions} · room sense ${A.M.roomMode} · noise bytes ${A.M.noise.reduce((a,b)=>a+b,0)}/960)`);
// known-bad, at the mechanism: from a saved title moment, the self probe names the cursor once SELECT is in it (on this cart START in the same probe hid it as a scene change; on SMB3 it did not: AMBER); the v3.17 one names nobody
{ const n=new core.NES(rom); n.apu.synth=false; for(let f=0;f<2500&&n.ram[0x10]!==1;f++){ n.pads[0]=(f>200&&f%40<4)?0x08:0; n.runFrame(); } for(let k=0;k<30;k++) n.runFrame();
  const st=n.save(), m=require('../src/nav.js').memOf(n), mem={oam:Uint8Array.from(m.oam),tall:m.tall}, {Reach,REACH_BTNS}=require('../src/nav.js'), sim=new core.NES(rom); sim.apu.synth=false;
  const R1=new Reach(); R1.probe(sim,st,24,[...REACH_BTNS,0x04]); const w1=R1.who(mem); const R2=new Reach(); R2.probe(sim,st,24,REACH_BTNS); const w2=R2.who(mem);
  chk(`known-bad: on the title a probe with SELECT in it names ${w1?'the sprite at '+Math.round(w1.cx)+','+Math.round(w1.cy)+' (the cursor)':'nobody'}; v3.17 names ${w2?'a sprite':'nobody'}`, w1&&Math.abs(w1.cx-84)<=8&&!w2); }
// the 'made-of' room sense (SMB3: 960/960 bytes worn to noise): fake a fully worn mask, then: an animated copy of the same screen must keep
// its room, the map must get another. Known-bad: the old mask-only sense calls every screen of one palette the same room.
{ const {Mind,memOf}=require('../src/nav.js'); const M=new Mind({}), O=new Mind({oldRoom:true}); M.noise.fill(1); O.noise.fill(1);
  const fake=(v,p)=>({__m:{vram:v,pal:[p],oam:new Uint8Array(256)}}); const real=memOf; 
  const a=new Uint8Array(2048); for(let i=0;i<960;i++) a[i]=(i%7===0)?3:(i<480?1:2); const a2=Uint8Array.from(a); for(let i=0;i<40;i++) a2[i*11]=a2[i*11]===1?2:1; // animation: tiles swap places
  const c=new Uint8Array(2048); for(let i=0;i<960;i++) c[i]=i<700?5:6;
  const R=(Mx,v)=>{ const sv=require('../src/nav.js'); return Mx.ownRoomOf? Mx.ownRoomOf(v,15):null; };
  const ra=M.ownRoomOf(a,15), ra2=M.ownRoomOf(a2,15), rc=M.ownRoomOf(c,15), oa=O.ownRoomOf(a,15), oc=O.ownRoomOf(c,15);
  chk(`'made-of' room sense with every byte worn to noise: animated copy same room (${ra===ra2}), another screen another room (${ra!==rc}); old sense: different screens the same room (${oa===oc})`, ra===ra2&&ra!==rc&&oa===oc); }
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
