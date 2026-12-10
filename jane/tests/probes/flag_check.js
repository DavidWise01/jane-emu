const fs=require('fs');const {NES}=require('/home/claude/jane-build/core.js');const rom=fs.readFileSync('/tmp/roms/punchout_e.nes');
const ringOf=n=>[20,60,128,200,236].every(x=>n.frame[205*256+x]===0x11);
function timeline(n,frames,pad,label){ let s='',onRing={0:0,1:0},offRing={0:0,1:0};
  for(let f=1;f<=frames;f++){ n.pads[0]=pad(f); n.runFrame(); const v=n.ram[0x4b0]; if(v>1) s+='?'; (ringOf(n)?onRing:offRing)[v>0?1:0]++; if(f%120===0) s+=v?'1':'0'; }
  console.log(label.padEnd(30),'every 2 s:',s,'· ring frames with $4b0=0/1:',onRing[0]+'/'+onRing[1],'· other frames 0/1:',offRing[0]+'/'+offRing[1]); }
timeline(new NES(rom),60*160,()=>0,'power-on, nobody (demo)');
const load=()=>{ const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]); const n=new NES(rom); n.load(S); return n; };
timeline(load(),60*120,f=>[1,0,2,0][Math.floor(f/8)%4],'live fight, punching');
timeline(load(),60*120,()=>0,'live fight, nobody');
const g=new NES(rom); timeline(g,60*120,f=>(f>300&&f%90<6)?8:0,'power-on, START every 1.5 s');
