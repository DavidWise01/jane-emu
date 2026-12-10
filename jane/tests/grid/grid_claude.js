// one bout with Claude's eye at the keys (JS core: the eye needs real colours). Same starts and length as grid.js. Truth (test-only): $398.
const fs=require('fs'); const core=require('/home/claude/jane-build/core.js'); const eye=require('/home/claude/play/eye.js');
const start=+process.argv[2], GAME=2700, M={A:1,B:2,T:4,S:8,U:16,D:32,L:64,R:128};
const rom=fs.readFileSync('/tmp/roms/punchout_e.nes'); const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]);
const n=new core.NES(rom); n.apu.synth=false; n.load(S); for(let i=0;i<start*180;i++){ n.pads[0]=0; n.runFrame(); }
let dmg=0,kd=0,zero=0,prev=n.ram[0x398],f=0,picks={}; let px=n.rgba(new Uint8Array(256*240*4));
while(f<GAME){ const c=eye.decide(eye.see(px)); picks[c.name]=(picks[c.name]||0)+1;
  for(const m of c.moves.split(' ')){ const [b,k]=m.split(':'); let v=0; for(const ch of b) v|=M[ch]||0; for(let i=0;i<+k&&f<GAME;i++,f++){ n.pads[0]=v; n.runFrame(); const joe=n.ram[0x398]; if(joe<prev&&prev-joe<60) dmg+=prev-joe; prev=joe; if(joe===0){ if(++zero===48) kd++; } else zero=0; } }
  px=n.rgba(new Uint8Array(256*240*4)); }
console.log(JSON.stringify({cfg:'CLAUDE-EYE',start,dmg,kd,picks}));
