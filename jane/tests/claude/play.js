// Claude's controller. node play.js new | node play.js "<moves>"
// a move = BUTTONS:frames, buttons from A B S(start) T(select) U D L R, '-' = nothing. e.g. "-:60 S:6 -:90 UA:8 -:8"
// Pauses between calls; never rewinds: one continuous tape.
const fs=require('fs'), zlib=require('zlib'); const {NES}=require('/home/claude/jane-build/core.js');
const ROM='/tmp/roms/punchout_e.nes', ST='/home/claude/play/state.json', TAPE='/home/claude/play/tape.json';
const n=new NES(fs.readFileSync(ROM)); n.apu.synth=false;
const enc=s=>JSON.stringify(s,(k,v)=>v instanceof Uint8Array||v instanceof Uint32Array||v instanceof Uint16Array||v instanceof Int32Array?{__t:v.constructor.name,d:Array.from(v)}:v);
const dec=s=>JSON.parse(s,(k,v)=>v&&v.__t?new globalThis[v.__t](v.d):v);
let tape=[];
if(process.argv[2]==='new'){ fs.writeFileSync(TAPE,'[]'); } else { n.load(dec(fs.readFileSync(ST,'utf8'))); tape=JSON.parse(fs.readFileSync(TAPE)); }
const M={A:1,B:2,T:4,S:8,U:16,D:32,L:64,R:128};
const moves=(process.argv[2]==='new'?'':process.argv[2]).trim().split(/\s+/).filter(Boolean);
const shots=[], every=+(process.argv[3]||0); let f=0; const total=moves.reduce((a,m)=>a+ +m.split(':')[1],0); const want=new Set();
const K=+(process.argv[4]||6); for(let i=1;i<=K;i++) want.add(Math.round(total*i/K)-1);
const joe=[];
for(const m of moves){ const [b,c]=m.split(':'); let v=0; for(const ch of b) v|=M[ch]||0; for(let i=0;i<+c;i++){ n.pads[0]=v; n.runFrame(); tape.push(v); joe.push(n.ram[0x398]); if(want.has(f)) shots.push(n.rgba(new Uint8Array(256*240*4)).slice()); f++; } }
if(!moves.length){ for(let i=0;i<1;i++){} shots.push(n.rgba(new Uint8Array(256*240*4)).slice()); }
fs.writeFileSync('/home/claude/play/last.raw',Buffer.from(n.rgba(new Uint8Array(256*240*4)))); fs.writeFileSync(ST,enc(n.save())); fs.writeFileSync(TAPE,JSON.stringify(tape));
// contact sheet: shots side by side, 2x per row of 3
const C=Math.min(3,shots.length), R=Math.ceil(shots.length/C), W=256*C, H=240*R, px=Buffer.alloc(W*H*4);
shots.forEach((s,k)=>{ const ox=(k%C)*256, oy=Math.floor(k/C)*240; for(let y=0;y<240;y++) Buffer.from(s.buffer,y*1024,1024).copy(px,((oy+y)*W+ox)*4); });
const raw=Buffer.alloc((W*4+1)*H); for(let y=0;y<H;y++){ raw[y*(W*4+1)]=0; px.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4); }
const crcT=[]; for(let i=0;i<256;i++){ let c=i; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; crcT[i]=c>>>0; }
const crc=b=>{ let c=~0; for(const x of b) c=crcT[(c^x)&255]^(c>>>8); return (~c)>>>0; };
const chunk=(t,d)=>{ const l=Buffer.alloc(4); l.writeUInt32BE(d.length); const td=Buffer.concat([Buffer.from(t),d]); const cr=Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([l,td,cr]); };
const ih=Buffer.alloc(13); ih.writeUInt32BE(W,0); ih.writeUInt32BE(H,4); ih[8]=8; ih[9]=6;
fs.writeFileSync('/home/claude/play/see.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:1})),chunk('IEND',Buffer.alloc(0))]));
console.log('tape',tape.length,'frames ·',(tape.length/60).toFixed(1),'s · Joe byte now',n.ram[0x398],joe.length?'· Joe min this move '+Math.min(...joe):'');
