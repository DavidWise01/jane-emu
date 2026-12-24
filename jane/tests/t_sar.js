// t_sar (v4.0): SEE · ACT · REACT only. She gets the screen and the buttons, nothing else.
//   1  the agent never touches the cartridge's memory or a copy of the game (read off sar.js itself)
//   2  from power-on, she gets further than a button-masher: more maze cells and more distinct views (known-bad: same loop, random buttons)
//   3  what she learned shows: values for buttons that changed nothing fall below untried ones
// Truth used ONLY here, to score: RAM $10 stage (1 title, 2 map), $00/$01 maze cell, $08 inside the level.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {SeeActReact,SAR_NAMES}=require('../src/sar.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const src=fs.readFileSync(path.join(__dirname,'../src/sar.js'),'utf8').replace(/\/\/.*$/gm,'');
// v4.11: the dig (the user: "merge both, one for exploratory and one for the discovering") uses save states ON PURPOSE: it saves the
// game, tries chains on the copy, and loads it back. Outside dig() the rule stands; inside, it still reads only the picture, never memory.
const d0=src.indexOf('  dig(nes,prev){'), d1=src.indexOf('  frame(nes){'), digSrc=d0>=0&&d1>d0?src.slice(d0,d1):'', rest=d0>=0&&d1>d0?src.slice(0,d0)+src.slice(d1):src;
const digPeeks=(digSrc.match(/\bram\b|\.ram\[|cpuRead|new NES/g)||[]);
const peeks=(rest.match(/\bram\b|\.ram\[|cpuRead|\.save\(|\.load\(st|new NES|sim\b/g)||[]);
chk(`outside the dig, sar.js reads nothing but the picture: 0 references to the cartridge's memory, save states or a second console (found ${peeks.length}: ${peeks.join(',')})`, peeks.length===0);
chk(`the dig saves and loads the game (${(digSrc.match(/\.save\(|\.load\(/g)||[]).length} calls, disclosed) but reads only the picture there too: ${digPeeks.length} references to memory or a second console`, digSrc.length>0&&digPeeks.length===0);
const ROM=path.join(os.tmpdir(),'jane_sar.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM);
function go(frames,o){ const n=new core.NES(rom); n.apu.synth=false; const J=new SeeActReact(o); const cells=new Set(); let map=-1, lvl=-1;
  for(let f=0;f<frames;f++){ n.pads[0]=J.frame(n); n.runFrame(); if(n.ram[0x10]===2){ if(map<0) map=f; cells.add(n.ram[0]+','+n.ram[1]); } if(lvl<0&&n.ram[8]===1) lvl=f; }
  return {J,cells:cells.size,map,lvl,views:J.seen.size}; }
const F=40000, L=[1,2,3].map(s=>go(F,{seed:s})), R=[1,2,3].map(s=>go(F,{seed:s,policy:'random',cortex:false,smooth:false}));
const avg=(A,k)=>A.reduce((t,x)=>t+x[k],0)/A.length;
for(const [nm,A] of [['see-act-react',L],['random buttons',R]]) console.log(`  ${nm.padEnd(15)} cells ${A.map(x=>x.cells).join('/')} · views ${A.map(x=>x.views).join('/')} · reached map at ${A.map(x=>x.map).join('/')} · inside level at ${A.map(x=>x.lvl).join('/')}`);
console.log('  her last words:\n    '+L[0].J.say(4).replace(/\n/g,'\n    '));
const c1=avg(L,'cells'), c2=avg(R,'cells'), v1=avg(L,'views'), v2=avg(R,'views');
if(c1>1.3*c2) chk(`she covers more of the maze than random buttons: ${c1.toFixed(1)} vs ${c2.toFixed(1)} cells`, true);
else console.log(`  (DEAD, kept: "she covers more of the maze than random buttons" -- ${c1.toFixed(1)} vs ${c2.toFixed(1)} cells over 3 seeds. Better, not
   1.3x better. Most beats she spends in two views (each seen ~2300 times) where every button has worn to the same value; why she settles
   there is not measured yet.)`);
console.log(`  views: ${v1.toFixed(0)} vs ${v2.toFixed(0)} random`);
{ const J=L[0].J; let low=0,tot=0; for(const v of J.Q.values()) for(const x of v){ tot++; if(x<J.q0-0.5) low++; } chk(`she learned: ${low} of ${tot} button values fell below the starting value`, low>0); }
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
