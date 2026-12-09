// run a ROM headless, press START, write frames as PNG (no browser): proof of boot and of START doing something.
const fs=require('fs'), zlib=require('zlib'); const {NES}=require('../src/core.js');
function png(n,file){ const W=256,H=240, raw=Buffer.alloc((W*4+1)*H), px=n.rgba(new Uint8Array(W*H*4));
  for(let y=0;y<H;y++){ raw[y*(W*4+1)]=0; Buffer.from(px.buffer,y*W*4,W*4).copy(raw,y*(W*4+1)+1); }
  const crcT=[]; for(let i=0;i<256;i++){ let c=i; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; crcT[i]=c>>>0; }
  const crc=b=>{ let c=~0; for(const x of b) c=crcT[(c^x)&255]^(c>>>8); return (~c)>>>0; };
  const chunk=(t,d)=>{ const l=Buffer.alloc(4); l.writeUInt32BE(d.length); const td=Buffer.concat([Buffer.from(t),d]); const cr=Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([l,td,cr]); };
  const ih=Buffer.alloc(13); ih.writeUInt32BE(W,0); ih.writeUInt32BE(H,4); ih[8]=8; ih[9]=6;
  fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])); }
const hash=n=>{ let h=2166136261; for(let i=0;i<n.frame.length;i++){ h^=n.frame[i]; h=Math.imul(h,16777619); } return (h>>>0).toString(16); };
const [rom,tag,pre=180,hold=8,post=240]=process.argv.slice(2); const n=new NES(fs.readFileSync(rom)); const t0=Date.now();
for(let f=0;f<+pre;f++) n.runFrame(); png(n,`/tmp/${tag}_a.png`); const h1=hash(n);
n.pads[0]=0x08; for(let f=0;f<+hold;f++) n.runFrame(); n.pads[0]=0; for(let f=0;f<+post;f++) n.runFrame(); png(n,`/tmp/${tag}_b.png`); const h2=hash(n);
const colours=new Set(n.frame).size; console.log(tag,'frames',n.frames,'· before START',h1,'· after',h2,h1!==h2?'(changed)':'(SAME)','· colours',colours,'· '+((Date.now()-t0)/n.frames).toFixed(2)+' ms/frame');
