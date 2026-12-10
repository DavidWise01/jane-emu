const fs=require('fs'),zlib=require('zlib');
module.exports=(shots,file)=>{ const C=Math.min(3,shots.length), R=Math.ceil(shots.length/C), W=256*C, H=240*R, px=Buffer.alloc(W*H*4);
shots.forEach((s,k)=>{ const ox=(k%C)*256, oy=Math.floor(k/C)*240; for(let y=0;y<240;y++) Buffer.from(s.buffer,s.byteOffset+y*1024,1024).copy(px,((oy+y)*W+ox)*4); });
const raw=Buffer.alloc((W*4+1)*H); for(let y=0;y<H;y++){ raw[y*(W*4+1)]=0; px.copy(raw,y*(W*4+1)+1,y*W*4,(y+1)*W*4); }
const crcT=[]; for(let i=0;i<256;i++){ let c=i; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; crcT[i]=c>>>0; }
const crc=b=>{ let c=~0; for(const x of b) c=crcT[(c^x)&255]^(c>>>8); return (~c)>>>0; };
const chunk=(t,d)=>{ const l=Buffer.alloc(4); l.writeUInt32BE(d.length); const td=Buffer.concat([Buffer.from(t),d]); const cr=Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([l,td,cr]); };
const ih=Buffer.alloc(13); ih.writeUInt32BE(W,0); ih.writeUInt32BE(H,4); ih[8]=8; ih[9]=6;
fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:1})),chunk('IEND',Buffer.alloc(0))])); };
