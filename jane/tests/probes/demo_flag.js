const fs=require('fs');const {NES}=require('/home/claude/jane-build/core.js');
const rom=fs.readFileSync('/tmp/roms/punchout_e.nes');
const ringOf=n=>[20,60,128,200,236].every(x=>n.frame[205*256+x]===0x11);
function areaWindows(n,frames,padFn){ const snap=new Uint8Array(61440), mask=new Uint8Array(15360); const out=[], rams=[]; let ringFrames=0;
  for(let f=1;f<=frames;f++){ n.pads[0]=padFn(f); n.runFrame(); if(ringOf(n)) ringFrames++;
    if(f%60===0){ for(let i=0,j=0;i<61440;i+=4,j++) if(n.frame[i]!==snap[i]) mask[j]=1; snap.set(n.frame); if(ringOf(n)) rams.push(n.ram.slice()); }
    if(f%600===0){ let u=0; for(let j=0;j<15360;j++) u+=mask[j]; mask.fill(0); out.push([+(u/15360).toFixed(3), ringFrames]); ringFrames=0; } }
  return {out,rams}; }
// demo: power-on, no input
const d=new NES(rom); const D=areaWindows(d,60*150,()=>0);
// real fight: live state, Jane-ish mashing (A,B alternating holds)
const r=new NES(rom); const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]); r.load(S);
const R=areaWindows(r,60*90,f=>[1,0,2,0][Math.floor(f/8)%4]);
const R0=new NES(rom); R0.load(JSON.parse(JSON.stringify(S),(k,v)=>v)); // idle real fight: same state, nobody pressing
for(const k of ['ram','vram','pal','oam','prgRam']) R0.ram; 
const S2=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S2[k]=Uint8Array.from(S2[k]); const ri=new NES(rom); ri.load(S2); const RI=areaWindows(ri,60*60,()=>0);
console.log('demo 10s windows [area, ring frames]:',JSON.stringify(D.out.filter(w=>w[1]>300)));
console.log('real fight, punching:',JSON.stringify(R.out)); console.log('real fight, nobody pressing:',JSON.stringify(RI.out));
// demo flag: a byte whose values in demo-ring moments never overlap its values in real-fight moments
const real=R.rams.concat(RI.rams), demo=D.rams; const flags=[];
for(let k=0;k<2048;k++){ const a=new Set(demo.map(m=>m[k])), b=new Set(real.map(m=>m[k])); if([...a].every(v=>!b.has(v))) flags.push('$'+k.toString(16).padStart(3,'0')+' demo{'+[...a].slice(0,4)+'} real{'+[...b].slice(0,4)+'}'); }
console.log('samples demo',demo.length,'real',real.length); console.log('candidate flags',flags.length+':',flags.slice(0,12).join(' | '));
// third setting: a fresh game from power-on, START pressed until the ring holds (as tests/fight_state.js does), then fight 60 s
const g=new NES(rom); for(let i=0;i<300;i++) g.runFrame(); let ok=false,pr=0;
while(pr<40&&!ok){ g.pads[0]=8; for(let i=0;i<5;i++) g.runFrame(); g.pads[0]=0; pr++; let run=0; for(let k=0;k<6;k++){ for(let i=0;i<30;i++) g.runFrame(); run=ringOf(g)?run+1:0; if(run>=3){ ok=true; break; } } }
const G=areaWindows(g,60*60,f=>[1,0,2,0][Math.floor(f/8)%4]); console.log('fresh game reached ring:',ok,'windows',JSON.stringify(G.out));
const real3=real.concat(G.rams); const tight=[];
for(let k=0;k<2048;k++){ const a=new Set(demo.map(m=>m[k])), b=new Set(real3.map(m=>m[k])); if(a.size===1&&b.size===1&&[...a][0]!==[...b][0]) tight.push('$'+k.toString(16).padStart(3,'0')+' demo='+[...a][0]+' real='+[...b][0]); }
console.log('tight flags (one value in demo, another in all real fights):',tight.length, tight.join(' | '));
