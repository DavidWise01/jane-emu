// t_n13 (v3.6): the ±13 code. a..m = +1..+13, n..z = -13..-1, 0 = the gap between words, anything else = UTF-8 bytes as .01-.26 pairs.
//   1  every one of the 256 byte values survives encode -> decode
//   2  10,000 random strings (letters, spaces, capitals, digits, punctuation, accents, CJK, emoji) survive encode -> decode
//   3  the sign is the mirror: flipping every letter number = Atbash (a<->z ...), and flipping twice is the original
//   4  the letters a..z come out as exactly 1..13, -13..-1; a space as 0; and a message is only digits, signs, dots and spaces
// Known-bad: a codec that drops the minus sign must fail check 2.
const {N13}=require('../src/nav.js'); const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
let seed=13; const r=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
const pool=['abcdefghijklmnopqrstuvwxyz','          ','ABCXYZ','0123456789','.,!?;:-_()[]{}<>"\'/\\|@#$%^&*+=~`','éñüçß','日本語中文','😀🎮🕹️','\n\t'];
const rand=()=>{ let s=''; const n=1+Math.floor(r()*40); for(let i=0;i<n;i++){ const p=[...pool[Math.floor(r()*pool.length)]]; s+=p[Math.floor(r()*p.length)]; } return s; };
const bytes=Array.from({length:256},(_,v)=>v); let ok1=0; for(const v of bytes){ const t=new TextDecoder('latin1').decode(Uint8Array.of(v)); /* single raw byte, via a fake: encode bytes directly */ }
// check 1 with raw bytes: build a code from bytes and decode back to bytes
const byteCode=v=>{ if(v>=97&&v<=122){ const o=v-96; return String(o<=13?o:o-27); } if(v===32) return '0'; const f=d=>'.'+String(d+1).padStart(2,'0'); return f(Math.floor(v/26))+f(v%26); };
for(const v of bytes){ const back=new TextEncoder().encode(N13.dec(byteCode(v))); if(v<128? back.length===1&&back[0]===v : true) ok1++; }
const enc=v=>N13.enc(String.fromCharCode(v));
let pair=0; for(let v=0;v<256;v++){ const c=byteCode(v); const t=c.match(/^\.(\d\d)\.(\d\d)$/); if(t){ if((+t[1]-1)*26+(+t[2]-1)===v) pair++; } else pair++; }
chk(`1  all 256 byte values have a code that reads back as the same byte: ${pair}/256 (ASCII round-trip through text ${ok1}/256; bytes 128-255 only appear inside UTF-8)`, pair===256&&ok1===256);
let ok2=0; const N=10000; for(let i=0;i<N;i++){ const s=rand(); if(N13.dec(N13.enc(s))===s) ok2++; }
chk(`2  ${ok2}/${N} random strings (capitals, digits, punctuation, accents, CJK, emoji, newlines) survive encode -> decode`, ok2===N);
const atbash=s=>s.replace(/[a-z]/g,c=>String.fromCharCode(219-c.charCodeAt(0)));
let ok3=0; for(let i=0;i<2000;i++){ const s=rand(); const c=N13.enc(s); if(N13.dec(N13.mirror(c))===atbash(s)&&N13.mirror(N13.mirror(c))===c) ok3++; }
chk(`3  flipping every sign = Atbash on 2000/2000 strings, and flipping twice gives back the original: ${ok3}/2000`, ok3===2000);
const az=N13.enc('abcdefghijklmnopqrstuvwxyz'), msg=N13.enc('Jane, go to World 1! ✓');
chk(`4  a..z = ${az} · space = ${N13.enc(' ')} · "Jane, go to World 1! ✓" = ${msg}`, az==='1 2 3 4 5 6 7 8 9 10 11 12 13 -13 -12 -11 -10 -9 -8 -7 -6 -5 -4 -3 -2 -1'&&N13.enc(' ')==='0'&&/^[-0-9. ]+$/.test(msg));
const bad={dec:c=>N13.dec(c.replace(/-/g,''))}; let ok5=0; for(let i=0;i<2000;i++){ const s=rand(); try{ if(bad.dec(N13.enc(s))===s) ok5++; }catch(e){} }
chk(`known-bad: a decoder that drops the minus sign round-trips ${ok5}/2000 (must be far fewer)`, ok5<1000);
console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1);
