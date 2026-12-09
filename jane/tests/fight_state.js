// make a live-fight save state from YOUR Punch-Out!! cartridge (never committed): press START until the ring floor shows on 3 samples, wait out the intro.
// usage: node tests/fight_state.js PunchOut.nes /tmp/po_live.json
const fs=require('fs'); const {NES}=require('../src/core.js'); const n=new NES(fs.readFileSync(process.argv[2]));
for(let i=0;i<300;i++) n.runFrame(); const ring=()=>[20,60,128,200,236].every(x=>n.frame[205*256+x]===0x11); let presses=0, ok=false;
while(presses<40&&!ok){ n.pads[0]=8; for(let i=0;i<5;i++) n.runFrame(); n.pads[0]=0; presses++; let run=0; for(let k=0;k<6;k++){ for(let i=0;i<30;i++) n.runFrame(); run=ring()?run+1:0; if(run>=3){ ok=true; break; } } }
for(let i=0;i<720;i++) n.runFrame(); fs.writeFileSync(process.argv[3],JSON.stringify(n.save(),(k,v)=>v instanceof Uint8Array?Array.from(v):v)); console.log('ring',ok,'· state at frame',n.frames);
