// 30 min of game time on each core, same scripted player. Hard freeze: a frame that never completes. Soft freeze: picture unchanged 20 s while buttons are pressed.
import fs from 'fs'; import { createRequire } from 'module'; const require=createRequire(import.meta.url);
const rom=fs.readFileSync('/tmp/roms/punchout_e.nes'); const MIN=+(process.argv[2]||30);
let inFight=false; function player(f,still){ if(!inFight) return (f%90<6)?8:0; if(still>240&&f%90<6) return 8;                 // screen still 4 s: START
  const k=Math.floor(f/10)%7; return [1,0,2,0,16|1,0,64][k]; }             // A, B, up+A, left: a crude boxer
function hunt(name,step,frame,ramAt,ringPix){ let still=0,last=null,soft=[],hard=0,maxStill=0,t0=Date.now(); const fights=new Set();
  for(let f=0;f<MIN*3600;f++){ const ok=step(player(f,still)); if(!ok) hard++;
    if(f%30===0){ const fr=frame(); let same=last!==null; if(same) for(let i=0;i<fr.length;i+=97) if(fr[i]!==last[i]){ same=false; break; } last=fr.slice(); still=same?still+30:0; maxStill=Math.max(maxStill,still);
      if(still===1200) soft.push(Math.round(f/60)+'s'); }
    if(f%600===0) fights.add(ramAt(0x398)); if(f%30===0){ const fr=frame(); const ring=[20,60,128,200,236].every(x=>ringPix(fr,205*256+x)); if(ring&&ramAt(0x4b0)===0&&!inFight){ inFight=true; console.log('   ',name,'in a real fight at',Math.round(f/60)+'s'); } } }
  inFight=false;
  console.log(name.padEnd(10),'hard freezes',hard,'· soft freezes (20 s unchanged)',soft.length,soft.slice(0,6).join(' '),'· longest still',(maxStill/60).toFixed(1)+'s · Joe-health values seen',fights.size,'·',((Date.now()-t0)/1000).toFixed(0)+'s wall'); }
// ours
const {NES}=require('/home/claude/jane-build/core.js'); const n=new NES(rom);
hunt('ours',p=>{ n.pads[0]=p; const f=n.frames; n.runFrame(); return n.frames!==f; },()=>n.frame,a=>n.ram[a],(fr,i)=>fr[i]===0x11);
// JSNES
const jsnes=await import('jsnes'); let fb=null; const j=new jsnes.NES({onFrame:b=>{fb=b;}, emulateSound:false});
j.loadROM(rom.toString('binary')); const BT=[[1,jsnes.Controller.BUTTON_A],[2,jsnes.Controller.BUTTON_B],[8,jsnes.Controller.BUTTON_START],[16,jsnes.Controller.BUTTON_UP],[64,jsnes.Controller.BUTTON_LEFT]];
let prev=0; hunt('jsnes',p=>{ for(const [m,b] of BT){ if((p&m)&&!(prev&m)) j.buttonDown(1,b); if(!(p&m)&&(prev&m)) j.buttonUp(1,b); } prev=p; fb=null; j.frame(); return fb!==null; },()=>fb||new Uint32Array(1),a=>j.cpu.mem[a],(fr,i)=>fr[i]===j.ppu.palTable.curTable[0x11]);
