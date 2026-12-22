// t_reach (v3.10): REACH, the area of the screen Jane can manipulate. World test cartridge, on the map, after she has explored.
// Truth (read only here): RAM $02,$03 = her sprite x,y; the walker is the other sprite and moves by itself.
//   1  the pixels her presses change sit around HER: >= 90% of them within 24 px of her true position
//   2  the walker's pixels are marked as changing BY ITSELF and NOT as hers
//   3  per button: the four directions each change pixels
//   4  on the intro screen START changes most of the screen (pressing it changes the whole picture: it is a door)
// Known-bad: probe with a button that does nothing here (SELECT on this cartridge) -> it must manipulate nothing.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {Reach,memOf,oamThings}=require('../src/nav.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const ROM=path.join(os.tmpdir(),'jane_reach.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
const rom=fs.readFileSync(ROM); const real=new core.NES(rom); real.apu.synth=false; const sim=new core.NES(rom); sim.apu.synth=false;
// to the intro, then the map (START), then stand still a moment
for(let f=0;f<200;f++) real.runFrame(); const intro=real.save();
let f=0; while(real.ram[0x10]!==2&&f<3000){ real.pads[0]=(f%40<4)?0x08:0; real.runFrame(); f++; } real.pads[0]=0; for(let k=0;k<40;k++) real.runFrame();
console.log('  on the map:',real.ram[0x10]===2,'at frame',f);
const R=new Reach(), st=real.save(); const n=R.probe(sim,st,8); const Rb=new Reach(); Rb.start(sim,st,8); let calls=0; while(!Rb.tick(2)) calls++; const same=Rb.lastM.every((v,i)=>v===R.lastM[i]); console.log(`  probe: ${n} px manipulable · ${R.count(R.lastI)} px changed by themselves · ${R.ms.toFixed(1)} ms · per button: ${[...R.byBtn].map(([b,c])=>({128:'R',64:'L',32:'D',16:'U',1:'A',2:'B'}[b])+' '+c).join(' ')}`);
chk(`the step-by-step probe (2 copy-frames a call, ${calls+1} calls) gives exactly the same map as the one-go probe`, same);
const tx=real.ram[2]+8, ty=real.ram[3]+24; let near=0; for(let i=0;i<61440;i++) if(R.lastM[i]&&Math.abs(i%256-tx)<=24&&Math.abs(((i/256)|0)-ty)<=24) near++;
chk(`her presses change ${n} px, ${near} of them within 24 px of where she really is (${(100*near/Math.max(1,n)).toFixed(0)}%)`, n>0&&near>=.9*n);
const M=memOf(real), things=oamThings(M.oam,M.tall); const walker=things.find(t=>Math.abs(t.cx-tx)>24||Math.abs(t.cy-ty)>24);
let wI=0,wM=0; if(walker) for(let y=Math.round(walker.cy)-6;y<=Math.round(walker.cy)+6;y++) for(let x=Math.round(walker.cx)-6;x<=Math.round(walker.cx)+6;x++){ if(x<0||y<0||x>255||y>239) continue; const i=y*256+x; if(R.lastI[i]) wI++; if(R.lastM[i]) wM++; }
chk(`the walker (at ${walker?Math.round(walker.cx)+','+Math.round(walker.cy):'?'}) changes by itself (${wI} px) and is not hers (${wM} px)`, walker&&wI>0&&wM===0);
console.log(`  truth: she stands in maze cell ${real.ram[0]},${real.ram[1]} (the top-left corner: walls left and above)`);
chk('directions into open corridor change pixels (RIGHT, DOWN); directions into the corner walls change none (LEFT, UP)', R.byBtn.get(0x80)>0&&R.byBtn.get(0x20)>0&&R.byBtn.get(0x40)===0&&R.byBtn.get(0x10)===0&&real.ram[0]===1&&real.ram[1]===1);
const R2=new Reach(); R2.probe(sim,st,8,[0x04]); chk(`known-bad: SELECT does nothing on this cartridge, and it manipulates ${R2.count(R2.lastM)} px (must be 0)`, R2.count(R2.lastM)===0);
const R3=new Reach(); const n3=R3.probe(sim,intro,60,[0x08]); chk(`on the intro, START changes ${n3} px that waiting does not (the intro's text becomes the title's): a door is manipulable too`, n3>0);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
