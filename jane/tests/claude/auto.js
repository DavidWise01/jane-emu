// Claude's eye presses for me: each decision reads the current screen, then plays one pair. Same tape, no rewinds.
const fs=require('fs'); const {NES}=require('/home/claude/jane-build/core.js'); const {see,decide}=require('./eye.js');
const n=new NES(fs.readFileSync('/tmp/roms/punchout_e.nes')); n.apu.synth=false;
const enc=s=>JSON.stringify(s,(k,v)=>v instanceof Uint8Array||v instanceof Uint32Array||v instanceof Uint16Array||v instanceof Int32Array?{__t:v.constructor.name,d:Array.from(v)}:v);
const dec=s=>JSON.parse(s,(k,v)=>v&&v.__t?new globalThis[v.__t](v.d):v);
n.load(dec(fs.readFileSync('state.json','utf8'))); const tape=JSON.parse(fs.readFileSync('tape.json'));
let px=new Uint8Array(fs.readFileSync('last.raw')); const M={A:1,B:2,T:4,S:8,U:16,D:32,L:64,R:128}; const log=[]; const N=+process.argv[2]||20; const sheet=[];
for(let d=0;d<N;d++){ const s=see(px), c=decide(s), j0=n.ram[0x398];
  for(const m of c.moves.split(' ')){ const [b,k]=m.split(':'); let v=0; for(const ch of b) v|=M[ch]||0; for(let i=0;i<+k;i++){ n.pads[0]=v; n.runFrame(); tape.push(v); } }
  px=n.rgba(new Uint8Array(256*240*4)); log.push({gap:s.gap&&+s.gap.toFixed(1),pink:s.pink,move:c.name,joe:n.ram[0x398],landed:n.ram[0x398]<j0&&j0-n.ram[0x398]<40}); if(d%Math.ceil(N/9)===0) sheet.push(px.slice()); }
fs.writeFileSync('last.raw',Buffer.from(px)); fs.writeFileSync('state.json',enc(n.save())); fs.writeFileSync('tape.json',JSON.stringify(tape));
fs.appendFileSync('eyelog.jsonl',log.map(x=>JSON.stringify(x)).join('\n')+'\n');
require('./sheet.js')(sheet.slice(0,9),'see.png'); console.log('tape',tape.length,'·',(tape.length/60).toFixed(1),'s · Joe',n.ram[0x398]); console.log(log.map(l=>`${l.move}${l.gap!=null?'('+l.gap+')':''}${l.landed?'+':''}`).join(' '));
