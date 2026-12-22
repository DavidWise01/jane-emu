// JANE CORE · an NES written from zero: 6502 CPU, 2C02 picture chip, controller, mappers 0 1 2 3 4 9.
// No borrowed emulator code. Sound: two pulse channels, triangle, noise and the sample (DMC) channel.
'use strict';
const NES_PALETTE=['7C7C7C','0000FC','0000BC','4428BC','940084','A80020','A81000','881400','503000','007800','006800','005800','004058','000000','000000','000000',
'BCBCBC','0078F8','0058F8','6844FC','D800CC','E40058','F83800','E45C10','AC7C00','00B800','00A800','00A844','008888','000000','000000','000000',
'F8F8F8','3CBCFC','6888FC','9878F8','F878F8','F85898','F87858','FCA044','F8B800','B8F818','58D854','58F898','00E8D8','787878','000000','000000',
'FCFCFC','A4E4FC','B8B8F8','D8B8F8','F8B8F8','F8A4C0','F0D0B0','FCE0A8','F8D878','D8F878','B8F8B8','B8F8D8','00FCFC','F8D8F8','000000','000000'].map(h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4),16)]);

function parseINES(bytes){
  const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  if(b[0]!==0x4e||b[1]!==0x45||b[2]!==0x53||b[3]!==0x1a) throw Error('not an iNES file');
  const prgN=b[4], chrN=b[5], f6=b[6], f7=b[7], mapper=(f6>>4)|(f7&0xf0), trainer=(f6&4)?512:0;
  const off=16+trainer, prg=b.slice(off,off+prgN*16384), chr=chrN?b.slice(off+prgN*16384,off+prgN*16384+chrN*8192):new Uint8Array(8192);
  if(prg.length!==prgN*16384) throw Error('file is shorter than its header says');
  return {prg,chr,chrRam:chrN===0,mapper,mirror:(f6&8)?'four':((f6&1)?'vertical':'horizontal'),battery:!!(f6&2)};
}

// ---------------- mappers ----------------
function makeMapper(cart,nes){
  const prg=cart.prg, chr=cart.chr, P=prg.length, C=chr.length;
  const m={id:cart.mapper, prgRam:new Uint8Array(8192), mirror:cart.mirror, irq:false,
    prgRead(a){ return 0; }, prgWrite(a,v){}, chrRead(a){ return chr[a%C]; }, chrWrite(a,v){ if(cart.chrRam) chr[a%C]=v; }, scanline(){}, state(){ return {}; }, load(s){} };
  const o16=(bank,a)=>((bank*16384)+(a&0x3fff))%P, o8=(bank,a)=>((bank*8192)+(a&0x1fff))%P, p16=(bank,a)=>prg[o16(bank,a)], p8=(bank,a)=>prg[o8(bank,a)];
  // v3.5 prgOff(a): where in the cartridge's ROM the CPU address a reads from right now. The dynarec caches compiled code by it.
  if(m.id===0){ m.prgOff=a=>(a-0x8000)%P; m.prgRead=a=>prg[(a-0x8000)%P]; }
  else if(m.id===2){ let bank=0; m.prgOff=a=>a<0xc000?o16(bank,a):o16(P/16384-1,a); m.prgRead=a=>a<0xc000?p16(bank,a):p16(P/16384-1,a); m.prgWrite=(a,v)=>{ bank=v&0xff; }; m.state=()=>({bank}); m.load=s=>{ bank=s.bank; }; }
  else if(m.id===3){ let cb=0; m.prgOff=a=>(a-0x8000)%P; m.prgRead=a=>prg[(a-0x8000)%P]; m.prgWrite=(a,v)=>{ cb=v&3; }; m.chrRead=a=>chr[(cb*8192+a)%C]; m.state=()=>({cb}); m.load=s=>{ cb=s.cb; }; }
  else if(m.id===1){ let sh=0x10, ctrl=0x0c, c0=0, c1=0, pb=0;
    const setMir=()=>{ m.mirror=['single0','single1','vertical','horizontal'][ctrl&3]; };
    m.prgOff=a=>{ const mode=(ctrl>>2)&3, last=P/16384-1, b=pb&0x0f, hi=(c0&0x10)&&P>262144?16:0;
      if(mode<2) return (((b&0x0e)+hi)*16384+(a-0x8000))%P;
      if(mode===2) return a<0xc000?o16(hi,a):o16(b+hi,a); return a<0xc000?o16(b+hi,a):o16(Math.min(last,15+hi),a); };
    m.prgRead=a=>prg[m.prgOff(a)];
    m.prgWrite=(a,v)=>{ if(v&0x80){ sh=0x10; ctrl|=0x0c; setMir(); return; } const done=sh&1; sh=(sh>>1)|((v&1)<<4);
      if(done){ const r=(a>>13)&3; if(r===0){ ctrl=sh; setMir(); } else if(r===1) c0=sh; else if(r===2) c1=sh; else pb=sh; sh=0x10; } };
    m.chrRead=a=>{ if(ctrl&0x10){ return a<0x1000?chr[(c0*4096+a)%C]:chr[(c1*4096+(a&0xfff))%C]; } return chr[((c0&0x1e)*4096+a)%C]; };
    m.chrWrite=(a,v)=>{ if(!cart.chrRam) return; const i=(ctrl&0x10)?(a<0x1000?c0*4096+a:c1*4096+(a&0xfff)):((c0&0x1e)*4096+a); chr[i%C]=v; };
    m.state=()=>({sh,ctrl,c0,c1,pb}); m.load=s=>{ ({sh,ctrl,c0,c1,pb}=s); setMir(); }; setMir(); }
  else if(m.id===4){ const R=new Uint8Array(8); let sel=0, latch=0, cnt=0, en=false, reload=false; const n8=P/8192;
    m.prgOff=a=>{ const s=(a>>13)&3, mode=(sel>>6)&1; let b; if(s===0) b=mode?n8-2:R[6]; else if(s===1) b=R[7]; else if(s===2) b=mode?R[6]:n8-2; else b=n8-1; return o8(b,a); };
    m.prgRead=a=>prg[m.prgOff(a)];
    const cIdx=a=>{ const inv=(sel>>7)&1; const x=inv?a^0x1000:a; let bank1k;
      if(x<0x0800) bank1k=(R[0]&0xfe)+((x>>10)&1); else if(x<0x1000) bank1k=(R[1]&0xfe)+((x>>10)&1); else bank1k=R[2+((x-0x1000)>>10)]; return (bank1k*1024+(a&0x3ff))%C; };
    m.chrRead=a=>chr[cIdx(a)]; m.chrWrite=(a,v)=>{ if(cart.chrRam) chr[cIdx(a)]=v; };
    m.prgWrite=(a,v)=>{ const even=!(a&1);
      if(a<0xa000){ if(even) sel=v; else R[sel&7]=v; }
      else if(a<0xc000){ if(even && cart.mirror!=='four') m.mirror=(v&1)?'horizontal':'vertical'; }
      else if(a<0xe000){ if(even) latch=v; else reload=true; }
      else { if(even){ en=false; m.irq=false; } else en=true; } };
    m.scanline=()=>{ if(cnt===0||reload){ cnt=latch; reload=false; } else cnt--; if(cnt===0&&en) m.irq=true; };
    m.state=()=>({R:Array.from(R),sel,latch,cnt,en,reload,mirror:m.mirror}); m.load=s=>{ R.set(s.R); ({sel,latch,cnt,en,reload}=s); m.mirror=s.mirror; }; }
  else if(m.id===9){ // MMC2 (Punch-Out!!): an 8 KB switchable bank at $8000, three fixed; two 4 KB CHR halves, each picked by a latch the PPU flips by reading tiles $FD/$FE
    let pb=0, c0fd=0, c0fe=0, c1fd=0, c1fe=0, l0=0xfe, l1=0xfe; const n8=P/8192;
    m.prgOff=a=>a<0xa000?o8(pb,a):o8(n8-4+((a-0x8000)>>13),a); m.prgRead=a=>prg[m.prgOff(a)];
    m.prgWrite=(a,v)=>{ if(a>=0xa000&&a<0xb000) pb=v&0x0f; else if(a<0xc000&&a>=0xb000) c0fd=v&0x1f; else if(a<0xd000&&a>=0xc000) c0fe=v&0x1f;
      else if(a<0xe000&&a>=0xd000) c1fd=v&0x1f; else if(a<0xf000&&a>=0xe000) c1fe=v&0x1f; else if(a>=0xf000) m.mirror=(v&1)?'horizontal':'vertical'; };
    m.chrRead=a=>{ let v; if(a<0x1000) v=chr[((l0===0xfd?c0fd:c0fe)*4096+a)%C]; else v=chr[((l1===0xfd?c1fd:c1fe)*4096+(a&0xfff))%C];
      if(a===0x0fd8) l0=0xfd; else if(a===0x0fe8) l0=0xfe; else if(a>=0x1fd8&&a<=0x1fdf) l1=0xfd; else if(a>=0x1fe8&&a<=0x1fef) l1=0xfe; return v; };
    m.state=()=>({pb,c0fd,c0fe,c1fd,c1fe,l0,l1,mirror:m.mirror}); m.load=s=>{ ({pb,c0fd,c0fe,c1fd,c1fe,l0,l1}=s); m.mirror=s.mirror; }; }
  else throw Error('mapper '+m.id+' is not built yet (built: 0, 1, 2, 3, 4, 9)');
  return m;
}

// ---------------- the sound chip (2A03 APU) ----------------
const LEN=[10,254,20,2,40,4,80,6,160,8,60,10,14,12,26,14,12,16,24,18,48,20,96,22,192,24,72,26,16,28,32,30];
const DUTY=[[0,1,0,0,0,0,0,0],[0,1,1,0,0,0,0,0],[0,1,1,1,1,0,0,0],[1,0,0,1,1,1,1,1]];
const TRI=[15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
const NOISE=[4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068];
const DMCR=[428,380,340,320,286,254,226,214,190,160,142,128,106,84,72,54];
class APU{
  constructor(nes){ this.nes=nes; this.synth=false; this.rate=44100; this.buf=null; this.acc=0;
    this.p=[0,1].map(i=>({i,en:0,len:0,halt:0,cv:0,vol:0,duty:0,seq:0,timer:0,per:0,start:0,dec:0,div:0,sw:0,swEn:0,swP:0,swNeg:0,swSh:0,swDiv:0,swRel:0}));
    this.t={en:0,len:0,halt:0,lin:0,linLoad:0,linRel:0,timer:0,per:0,seq:0};
    this.n={en:0,len:0,halt:0,cv:0,vol:0,start:0,dec:0,div:0,timer:0,per:4,mode:0,sr:1};
    this.d={en:0,irqEn:0,loop:0,rate:428,timer:428,out:0,addr0:0xc000,len0:1,addr:0xc000,rem:0,buf:0,empty:1,shift:0,bits:8,silent:1,irq:false};
    this.mode=0; this.irqInhibit=0; this.frameIrq=false; this.fc=0; this.cyc=0; this.pend=-1; this.pendVal=0; }
  irq(){ return this.frameIrq||this.d.irq; }
  catchUp(to){ while(this.cyc<to){ this.tick(); this.cyc++; } }
  // ---- registers ----
  write(a,v){ const r=a-0x4000;
    if(r<8){ const c=this.p[r>>2]; switch(r&3){
      case 0: c.duty=v>>6; c.halt=(v>>5)&1; c.cv=(v>>4)&1; c.vol=v&15; break;
      case 1: c.swEn=v>>7; c.swP=(v>>4)&7; c.swNeg=(v>>3)&1; c.swSh=v&7; c.swRel=1; break;
      case 2: c.per=(c.per&0x700)|v; break;
      case 3: c.per=(c.per&0xff)|((v&7)<<8); if(c.en) c.len=LEN[v>>3]; c.seq=0; c.start=1; break; } return; }
    const t=this.t, n=this.n, d=this.d;
    switch(a){
      case 0x4008: t.halt=v>>7; t.linLoad=v&0x7f; break; case 0x400a: t.per=(t.per&0x700)|v; break;
      case 0x400b: t.per=(t.per&0xff)|((v&7)<<8); if(t.en) t.len=LEN[v>>3]; t.linRel=1; break;
      case 0x400c: n.halt=(v>>5)&1; n.cv=(v>>4)&1; n.vol=v&15; break; case 0x400e: n.mode=v>>7; n.per=NOISE[v&15]; break;
      case 0x400f: if(n.en) n.len=LEN[v>>3]; n.start=1; break;
      case 0x4010: d.irqEn=v>>7; d.loop=(v>>6)&1; d.rate=DMCR[v&15]; if(!d.irqEn) d.irq=false; break;
      case 0x4011: d.out=v&0x7f; break; case 0x4012: d.addr0=0xc000+v*64; break; case 0x4013: d.len0=v*16+1; break;
      case 0x4015: this.p[0].en=v&1; this.p[1].en=(v>>1)&1; t.en=(v>>2)&1; n.en=(v>>3)&1;
        for(const c of [this.p[0],this.p[1],t,n]) if(!c.en) c.len=0;
        d.irq=false; if(v&16){ if(!d.rem){ d.addr=d.addr0; d.rem=d.len0; this.dmcFetch(); } } else d.rem=0; break;
      case 0x4017: this.mode=v>>7; this.irqInhibit=(v>>6)&1; if(this.irqInhibit) this.frameIrq=false; this.pend=(this.cyc&1)?4:3; this.pendVal=v; break; } }
  status(){ const v=(this.p[0].len?1:0)|(this.p[1].len?2:0)|(this.t.len?4:0)|(this.n.len?8:0)|(this.d.rem?16:0)|(this.frameIrq?64:0)|(this.d.irq?128:0); this.frameIrq=false; return v; }
  // ---- clocks ----
  quarter(){ for(const c of [this.p[0],this.p[1],this.n]){ if(c.start){ c.start=0; c.dec=15; c.div=c.vol; } else if(c.div===0){ c.div=c.vol; if(c.dec) c.dec--; else if(c.halt) c.dec=15; } else c.div--; }
    const t=this.t; if(t.linRel) t.lin=t.linLoad; else if(t.lin) t.lin--; if(!t.halt) t.linRel=0; }
  half(){ for(const c of [this.p[0],this.p[1],this.t,this.n]) if(c.len&&!c.halt) c.len--;
    for(const c of this.p){ const tgt=this.target(c); if(c.swDiv===0&&c.swEn&&c.swSh&&c.per>=8&&tgt<=0x7ff) c.per=tgt; if(c.swDiv===0||c.swRel){ c.swDiv=c.swP; c.swRel=0; } else c.swDiv--; } }
  target(c){ const ch=c.per>>c.swSh; return c.swNeg?c.per-ch-(c.i===0?1:0):c.per+ch; }
  tick(){ // one CPU cycle
    if(this.pend>=0&&--this.pend<0){ this.fc=0; if(this.pendVal&0x80){ this.quarter(); this.half(); } }
    const f=++this.fc;
    if(this.mode===0){ if(f===7457||f===22371) this.quarter(); else if(f===14913){ this.quarter(); this.half(); }
      else if(f===29828){ if(!this.irqInhibit) this.frameIrq=true; } else if(f===29829){ this.quarter(); this.half(); if(!this.irqInhibit) this.frameIrq=true; }
      else if(f===29830){ if(!this.irqInhibit) this.frameIrq=true; this.fc=0; } }
    else { if(f===7457||f===22371) this.quarter(); else if(f===14913||f===37281){ this.quarter(); this.half(); } else if(f===37282) this.fc=0; }
    const d=this.d; if(--d.timer<=0){ d.timer=d.rate; this.dmcClock(); }
    if(!this.synth) return;
    const t=this.t; if(--t.timer<0){ t.timer=t.per; if(t.len&&t.lin&&t.per>1) t.seq=(t.seq+1)&31; }
    if(this.cyc&1){ for(const c of this.p){ if(--c.timer<0){ c.timer=c.per; c.seq=(c.seq+1)&7; } }
      const n=this.n; if(--n.timer<0){ n.timer=n.per; const fb=(n.sr&1)^((n.sr>>(n.mode?6:1))&1); n.sr=(n.sr>>1)|(fb<<14); } }
    this.acc+=this.rate; if(this.acc>=1789773){ this.acc-=1789773; if(this.buf) this.buf.push(this.sample()); } }
  dmcFetch(){ const d=this.d; if(d.empty&&d.rem){ d.buf=this.nes.rd(d.addr); d.empty=0; d.addr=d.addr===0xffff?0x8000:d.addr+1; if(--d.rem===0){ if(d.loop){ d.addr=d.addr0; d.rem=d.len0; } else if(d.irqEn) d.irq=true; } } }
  dmcClock(){ const d=this.d; if(!d.silent){ if(d.shift&1){ if(d.out<=125) d.out+=2; } else if(d.out>=2) d.out-=2; } d.shift>>=1;
    if(--d.bits<=0){ d.bits=8; if(d.empty) d.silent=1; else { d.silent=0; d.shift=d.buf; d.empty=1; this.dmcFetch(); } } }
  sample(){ const pv=c=>(c.len&&c.per>=8&&this.target(c)<=0x7ff&&DUTY[c.duty][c.seq])?(c.cv?c.vol:c.dec):0;
    const p=pv(this.p[0])+pv(this.p[1]), n=this.n, nv=(n.len&&!(n.sr&1))?(n.cv?n.vol:n.dec):0, tv=TRI[this.t.seq];
    const po=p?95.88/(8128/p+100):0, tn=(tv||nv||this.d.out)?159.79/(1/(tv/8227+nv/12241+this.d.out/22638)+100):0; return po+tn; }
  state(){ return JSON.parse(JSON.stringify({p:this.p,t:this.t,n:this.n,d:this.d,mode:this.mode,irqInhibit:this.irqInhibit,frameIrq:this.frameIrq,fc:this.fc,cyc:this.cyc,pend:this.pend,pendVal:this.pendVal})); }
  load(s){ const c=JSON.parse(JSON.stringify(s)); this.p=c.p; this.t=c.t; this.n=c.n; this.d=c.d; ({mode:this.mode,irqInhibit:this.irqInhibit,frameIrq:this.frameIrq,fc:this.fc,cyc:this.cyc,pend:this.pend,pendVal:this.pendVal}=c); }
}

// ---------------- the console ----------------
class NES{
  constructor(romBytes){
    this.cart=parseINES(romBytes); this.map=makeMapper(this.cart,this);
    this.ram=new Uint8Array(2048); this.vram=new Uint8Array(4096); this.pal=new Uint8Array(32); this.oam=new Uint8Array(256);
    this.frame=new Uint32Array(256*240); this.pads=[0,0]; this.padShift=[0,0]; this.strobe=0;
    this.cyc=0; this.frames=0; this.trace=null; this.hooks={}; this.apu=new APU(this); this.opc=0; this.jitPPU=true; this.jitCPU=true; this.jitSpin=true; this.blocks=new Map(); this.jitStats={compiled:0,ran:0,spun:0}; this.mapWrote=false;
    this.reset();
  }
  reset(){ const c=this; c.A=0; c.X=0; c.Y=0; c.S=0xfd; c.P=0x24; c.PC=c.rd(0xfffc)|(c.rd(0xfffd)<<8); c.cyc=7; c.nmiPend=false; c.stall=0;
    Object.assign(c,{ctrl:0,mask:0,status:0,oamAddr:0,v:0,t:0,fx:0,w:0,buf:0,scan:261,dot:0,odd:false,hitDot:-1}); }
  // ---- memory ----
  ntIndex(a){ const m=this.map.mirror, n=(a>>10)&3; let p; if(m==='vertical') p=n&1; else if(m==='horizontal') p=n>>1; else if(m==='single0') p=0; else if(m==='single1') p=1; else p=n; return p*1024+(a&0x3ff); }
  ppuRead(a){ a&=0x3fff; if(a<0x2000) return this.map.chrRead(a); if(a<0x3f00) return this.vram[this.ntIndex(a)]; return this.pal[this.palIdx(a)]; }
  ppuWrite(a,v){ a&=0x3fff; if(a<0x2000) this.map.chrWrite(a,v); else if(a<0x3f00) this.vram[this.ntIndex(a)]=v; else this.pal[this.palIdx(a)]=v&0x3f; }
  palIdx(a){ let i=a&0x1f; if(i>=16&&(i&3)===0) i-=16; return i; }
  rd(a){ a&=0xffff;
    if(a<0x2000) return this.ram[a&0x7ff];
    if(a<0x4000){ const r=a&7;
      if(r===2){ const v=(this.status&0xe0)|(this.buf&0x1f); this.status&=0x7f; this.w=0; return v; }
      if(r===4) return this.oam[this.oamAddr];
      if(r===7){ let v; const ad=this.v&0x3fff; if(ad<0x3f00){ v=this.buf; this.buf=this.ppuRead(ad); } else { v=this.ppuRead(ad); this.buf=this.vram[this.ntIndex(ad)]; } this.v=(this.v+((this.ctrl&4)?32:1))&0x7fff; return v; }
      return 0; }
    if(a===0x4016||a===0x4017){ const p=a-0x4016; if(this.strobe) return 0x40|(this.pads[p]&1); const v=0x40|(this.padShift[p]&1); this.padShift[p]=(this.padShift[p]>>1)|0x80; return v; }
    if(a===0x4015){ this.apu.catchUp(this.cyc+this.opc); return this.apu.status(); }
    if(a<0x4020) return 0;
    if(a<0x8000) return a>=0x6000?this.map.prgRam[a-0x6000]:0;
    return this.map.prgRead(a); }
  wr(a,v){ a&=0xffff; v&=0xff;
    if(a<0x2000){ this.ram[a&0x7ff]=v; return; }
    if(a<0x4000){ const r=a&7;
      if(r===0){ const was=this.ctrl&0x80; this.ctrl=v; this.t=(this.t&0xf3ff)|((v&3)<<10); if(!was&&(v&0x80)&&(this.status&0x80)) this.nmiPend=true; }
      else if(r===1) this.mask=v; else if(r===3) this.oamAddr=v; else if(r===4){ this.oam[this.oamAddr]=v; this.oamAddr=(this.oamAddr+1)&0xff; }
      else if(r===5){ (this.sw||(this.sw=[])).push(v); if(!this.w){ this.t=(this.t&0xffe0)|(v>>3); this.fx=v&7; this.w=1; } else { this.t=(this.t&0x8c1f)|((v&7)<<12)|((v&0xf8)<<2); this.w=0; } }
      else if(r===6){ if(!this.w){ this.t=(this.t&0x00ff)|((v&0x3f)<<8); this.w=1; } else { this.t=(this.t&0xff00)|v; this.v=this.t; this.w=0; } }
      else if(r===7){ this.ppuWrite(this.v,v); this.v=(this.v+((this.ctrl&4)?32:1))&0x7fff; }
      return; }
    if(a===0x4014){ const base=v<<8; for(let i=0;i<256;i++){ this.oam[(this.oamAddr+i)&0xff]=this.rd(base+i); } this.stall+=513+(this.cyc&1); return; }
    if(a===0x4016){ this.strobe=v&1; if(this.strobe){ this.padShift[0]=this.pads[0]; this.padShift[1]=this.pads[1]; } return; }
    if(a<0x4018){ this.apu.catchUp(this.cyc+this.opc); this.apu.write(a,v); return; }
    if(a<0x4020) return;
    if(a<0x8000){ if(a>=0x6000) this.map.prgRam[a-0x6000]=v; return; }
    this.mapWrote=true; this.map.prgWrite(a,v); }
  // ---- CPU ----
  push(v){ this.wr(0x100|this.S,v); this.S=(this.S-1)&0xff; } pull(){ this.S=(this.S+1)&0xff; return this.rd(0x100|this.S); }
  nz(v){ this.P=(this.P&0x7d)|(v&0x80)|((v&0xff)?0:2); return v&0xff; }
  irqLine(){ return this.map.irq||this.apu.irq(); }
  interrupt(vec,brk){ this.push(this.PC>>8); this.push(this.PC&0xff); this.push((this.P|0x20|(brk?0x10:0))&0xff&(brk?0xff:0xef)); this.P|=4; this.PC=this.rd(vec)|(this.rd(vec+1)<<8); return 7; }
  step(){ // one instruction (or interrupt); returns CPU cycles
    if(this.stall>0){ const s=this.stall; this.stall=0; return s; }
    if(this.nmiPend){ this.nmiPend=false; return this.interrupt(0xfffa,false); }
    if(this.irqLine()&&!(this.P&4)) return this.interrupt(0xfffe,false);
    const pc=this.PC, op=this.rd(pc); if(this.trace) this.trace(this,pc,op);
    const e=OPS[op]; if(!e) throw Error('opcode '+op.toString(16)+' at '+pc.toString(16)+' is not a 6502 instruction this core runs');
    this.PC=(pc+1)&0xffff; this.extra=0; this.opc=e[2]-1; const ad=MODES[e[1]](this); this.opc=e[2]-1+this.extra; e[0](this,ad,e[1]); return e[2]+this.extra; }
  // ---- PPU, one dot ----
  ppuDot(){
    const on=(this.mask&0x18)!==0, s=this.scan, d=this.dot;
    if(s<240){ if(d===1){ if(on) this.renderLine(s); else this.frame.fill(this.pal[0],s*256,s*256+256); }   /* v2.6: rendering off shows the backdrop colour, as the hardware does (was: the last picture stayed) */ if(d===this.hitDot){ this.status|=0x40; this.hitDot=-1; }
      if(on){ if(d===256) this.incY(); else if(d===257) this.v=(this.v&0xfbe0)|(this.t&0x041f); if(d===260&&(this.ctrl&0x18)) this.map.scanline(); } }
    else if(s===241&&d===1){ this.status|=0x80; if(this.ctrl&0x80) this.nmiPend=true; this.frames++; if(this.hooks.frame) this.hooks.frame(this); }
    else if(s===261){ if(d===1){ this.status&=0x1f; this.hitDot=-1; }
      if(on){ if(d===256) this.incY(); else if(d===257) this.v=(this.v&0xfbe0)|(this.t&0x041f); else if(d>=280&&d<=304) this.v=(this.v&0x841f)|(this.t&0x7be0); if(d===260&&(this.ctrl&0x18)) this.map.scanline(); } }
    this.dot++; if(this.dot>340||(s===261&&d===339&&this.odd&&on)){ this.dot=0; this.scan++; if(this.scan>261){ this.scan=0; this.odd=!this.odd; } }
  }
  // v3.5 JUST IN TIME, picture chip: within one instruction's batch of dots nothing outside the PPU changes, so jump straight to the
  // next dot where ppuDot does anything (an exact port of nes.c's nextEvent/ppuRun; the WASM core has always done this).
  nextEvent(){ const s=this.scan, d=this.dot, on=(this.mask&0x18)!==0; let best=340; const C=x=>{ if(x>=d&&x<best) best=x; };
    if(s<240){ C(1); if(this.hitDot>=0) C(this.hitDot); if(on){ C(256); C(257); C(260); } }
    else if(s===241) C(1);
    else if(s===261){ C(1); if(on){ C(256); C(257); C(260); if(d<=304) C(d<280?280:d); C(339); } }
    return best; }
  // passes of a spin loop of `it` cycles that surely end before anything the CPU could notice: the start of vertical blank (NMI, and
  // the end of this frame's run), and, if interrupts are on, a mapper's scanline clock (MMC3's IRQ) or anything from the sound chip.
  // Distances assume 341-dot lines (the odd-frame short line only makes things come 1 dot sooner), with a 12-dot margin.
  spinPasses(it){ if(!this.jitSpin||it<=0||(this.apu.d&&this.apu.d.rem)) return 0;   /* a playing DMC sample steals CPU cycles: no skipping then */ const on=(this.mask&0x18)!==0, s=this.scan, d=this.dot;
    const dist=(s1,d1)=>{ let ds=s1-s; if(ds<0||(ds===0&&d1<d)) ds+=262; return ds*341+(d1-d); };
    let D=dist(241,1);
    if(!(this.P&4)){ if(this.apu.irq()||(this.apu.mode===0&&!this.apu.irqInhibit)||(this.apu.d&&this.apu.d.irqEn)) return 0;
      if(on&&(this.ctrl&0x18)&&this.map.id===4){ for(let k=0;k<263;k++){ const ss=(s+(d>260?1:0)+k)%262; if(ss<240||ss===261){ D=Math.min(D,dist(ss,260)); break; } } } }
    const N=Math.floor((D-12)/(it*3)); return N>0?N:0; }
  ppuRun(n){ if(!this.jitPPU){ for(let i=0;i<n;i++) this.ppuDot(); return; }
    while(n>0){ const e=this.nextEvent(), skip=e-this.dot; if(skip>=n){ this.dot+=n; return; } this.dot+=skip; n-=skip; this.ppuDot(); n--; } }
  incY(){ let v=this.v; if((v&0x7000)!==0x7000) v+=0x1000; else { v&=0x8fff; let y=(v&0x3e0)>>5; if(y===29){ y=0; v^=0x800; } else if(y===31) y=0; else y++; v=(v&0xfc1f)|(y<<5); } this.v=v; }
  renderLine(y){ // whole scanline from the current loopy state; tile fetches go through the mapper in hardware order
    const bgOn=this.mask&8, spOn=this.mask&16, clipB=!(this.mask&2), clipS=!(this.mask&4);
    const bg=this._bg||(this._bg=new Uint8Array(256)), line=this.frame, base=y*256, bgTable=(this.ctrl&0x10)?0x1000:0; bg.fill(0);
    let v=this.v, fy=(v>>12)&7;
    for(let tx=0;tx<33;tx++){
      const nt=this.ppuRead(0x2000|(v&0xfff)), at=this.ppuRead(0x23c0|(v&0xc00)|((v>>4)&0x38)|((v>>2)&7));
      const sh=((v>>4)&4)|(v&2), pal=((at>>sh)&3)<<2, pa=bgTable+nt*16+fy, lo=this.ppuRead(pa), hi=this.ppuRead(pa+8);
      for(let b=0;b<8;b++){ const x=tx*8+b-this.fx; if(x<0||x>255) continue; const c=((lo>>(7-b))&1)|(((hi>>(7-b))&1)<<1); bg[x]=c?pal|c:0; }
      if((v&0x1f)===31){ v&=~0x1f; v^=0x400; } else v++; }
    if(!bgOn||clipB){ for(let x=0;x<(bgOn?8:256);x++) bg[x]=0; }
    const sp=this._sp||(this._sp=new Uint8Array(256)), spPri=this._spP||(this._spP=new Uint8Array(256)), spZero=this._spZ||(this._spZ=new Uint8Array(256)); sp.fill(0); spPri.fill(0); spZero.fill(0); const h=(this.ctrl&0x20)?16:8; let n=0;
    for(let i=0;i<64;i++){ const sy=this.oam[i*4]+1, row=y-sy; if(row<0||row>=h) continue; if(++n>8){ this.status|=0x20; break; }
      const tile=this.oam[i*4+1], attr=this.oam[i*4+2], sx=this.oam[i*4+3], r=(attr&0x80)?h-1-row:row; let pa;
      if(h===16) pa=((tile&1)?0x1000:0)+(tile&0xfe)*16+(r>=8?16:0)+(r&7); else pa=((this.ctrl&8)?0x1000:0)+tile*16+r;
      const lo=this.ppuRead(pa), hi=this.ppuRead(pa+8);
      for(let b=0;b<8;b++){ const x=sx+b; if(x>255||sp[x]) continue; const bit=(attr&0x40)?b:7-b, c=((lo>>bit)&1)|(((hi>>bit)&1)<<1); if(!c||(clipS&&x<8)) continue; sp[x]=0x10|((attr&3)<<2)|c; spPri[x]=attr&0x20; if(i===0) spZero[x]=1; } }
    for(let x=0;x<256;x++){ let c=bgOn?bg[x]:0; const s=spOn?sp[x]:0;
      if(s&&c&&spZero[x]&&x<255&&this.hitDot<0&&!(this.status&0x40)) this.hitDot=x+2;
      if(s&&(!c||!spPri[x])) c=s; line[base+x]=this.pal[c?this.palIdx(0x3f00|c):0]; }
  }
  // ---- run ----
  runFrame(){ this.swLast=this.sw||[]; this.sw=[]; const f=this.frames; let guard=0;
    while(this.frames===f&&guard++<200000){
      if(this.jitCPU&&this.PC>=0x8000&&!this.trace&&this.stall<=0&&!this.nmiPend&&((this.P&4)||!this.irqLine())){ const fn=this.block(this.PC); if(fn){ guard+=fn(this,f); continue; } }
      const c=this.step(); this.cyc+=c; this.apu.catchUp(this.cyc); this.ppuRun(c*3); }
    return this.frame; }
  // ---- v3.5 DYNAREC (dynamic recompilation, "on the fly"): a run of 6502 instructions in ROM is translated once into one JavaScript
  // function, cached by where it sits in the cartridge (physical ROM offset + CPU address), and the browser's own JIT makes machine
  // code of it. What is baked in: the opcode decode, the operand bytes, the addressing mode. What is NOT changed: every instruction
  // still runs the same semantics function as the interpreter, and after each one the sound and picture chips catch up and the block
  // stops at once for the end of a frame, an NMI, an IRQ, a DMA stall or a mapper write. So it is cycle-for-cycle the interpreter.
  block(pc){ const off=this.map.prgOff?this.map.prgOff(pc):-1; if(off<0) return null; const key=off*65536+pc, B=this.blocks||(this.blocks=new Map());
    let fn=B.get(key); if(fn===undefined){ fn=compileBlock(this,pc); B.set(key,fn); this.jitStats.compiled++; } if(fn) this.jitStats.ran++; return fn; }
  rgba(out){ for(let i=0;i<61440;i++){ const p=NES_PALETTE[this.frame[i]&63], o=i*4; out[o]=p[0]; out[o+1]=p[1]; out[o+2]=p[2]; out[o+3]=255; } return out; }
  save(){ return {cpu:[this.A,this.X,this.Y,this.S,this.P,this.PC,this.cyc,this.nmiPend?1:0,this.stall],
    ppu:[this.ctrl,this.mask,this.status,this.oamAddr,this.v,this.t,this.fx,this.w,this.buf,this.scan,this.dot,this.odd?1:0,this.hitDot,this.frames],
    ram:this.ram.slice(), vram:this.vram.slice(), pal:this.pal.slice(), oam:this.oam.slice(), prgRam:this.map.prgRam.slice(),
    chr:this.cart.chrRam?this.cart.chr.slice():null, map:JSON.parse(JSON.stringify(this.map.state())), irq:this.map.irq, pads:this.pads.slice(), shift:this.padShift.slice(), strobe:this.strobe, apu:this.apu.state()}; }
  load(s){ [this.A,this.X,this.Y,this.S,this.P,this.PC,this.cyc,this.nmiPend,this.stall]=s.cpu; this.nmiPend=!!this.nmiPend;
    [this.ctrl,this.mask,this.status,this.oamAddr,this.v,this.t,this.fx,this.w,this.buf,this.scan,this.dot,this.odd,this.hitDot,this.frames]=s.ppu; this.odd=!!this.odd;
    this.ram.set(s.ram); this.vram.set(s.vram); this.pal.set(s.pal); this.oam.set(s.oam); this.map.prgRam.set(s.prgRam); if(s.chr) this.cart.chr.set(s.chr);
    this.map.load(s.map); this.map.irq=s.irq; this.pads=s.pads.slice(); this.padShift=s.shift.slice(); this.strobe=s.strobe; if(s.apu) this.apu.load(s.apu); }
}

// ---------------- addressing modes ----------------
const pageX=(c,base,ad)=>{ if((base&0xff00)!==(ad&0xff00)) c.extra++; };
const MODES={
  imp:c=>0, acc:c=>0,
  imm:c=>{ const a=c.PC; c.PC=(c.PC+1)&0xffff; return a; },
  zp:c=>{ const a=c.rd(c.PC); c.PC=(c.PC+1)&0xffff; return a; },
  zpx:c=>{ const a=(c.rd(c.PC)+c.X)&0xff; c.PC=(c.PC+1)&0xffff; return a; },
  zpy:c=>{ const a=(c.rd(c.PC)+c.Y)&0xff; c.PC=(c.PC+1)&0xffff; return a; },
  abs:c=>{ const a=c.rd(c.PC)|(c.rd(c.PC+1)<<8); c.PC=(c.PC+2)&0xffff; return a; },
  abx:c=>{ const b=c.rd(c.PC)|(c.rd(c.PC+1)<<8), a=(b+c.X)&0xffff; c.PC=(c.PC+2)&0xffff; c.cross=(b&0xff00)!==(a&0xff00); return a; },
  aby:c=>{ const b=c.rd(c.PC)|(c.rd(c.PC+1)<<8), a=(b+c.Y)&0xffff; c.PC=(c.PC+2)&0xffff; c.cross=(b&0xff00)!==(a&0xff00); return a; },
  ind:c=>{ const p=c.rd(c.PC)|(c.rd(c.PC+1)<<8); c.PC=(c.PC+2)&0xffff; return c.rd(p)|(c.rd((p&0xff00)|((p+1)&0xff))<<8); },
  izx:c=>{ const z=(c.rd(c.PC)+c.X)&0xff; c.PC=(c.PC+1)&0xffff; return c.rd(z)|(c.rd((z+1)&0xff)<<8); },
  izy:c=>{ const z=c.rd(c.PC); c.PC=(c.PC+1)&0xffff; const b=c.rd(z)|(c.rd((z+1)&0xff)<<8), a=(b+c.Y)&0xffff; c.cross=(b&0xff00)!==(a&0xff00); return a; },
  rel:c=>{ const o=c.rd(c.PC); c.PC=(c.PC+1)&0xffff; return o<0x80?o:o-256; } };
// read-type instructions pay a cycle when an indexed address crosses a page
const RD=(f)=>(c,a,m)=>{ if((m==='abx'||m==='aby'||m==='izy')&&c.cross) c.extra++; f(c,a,m); };
const val=(c,a,m)=>m==='imm'?c.rd(a):c.rd(a);
const adc=(c,v)=>{ const s=c.A+v+(c.P&1); c.P=(c.P&0xbe)|(s>0xff?1:0)|((~(c.A^v)&(c.A^s)&0x80)?0x40:0); c.A=c.nz(s); };
const cmp=(c,r,v)=>{ const d=r-v; c.P=(c.P&0xfe)|(d>=0?1:0); c.nz(d); };
const branch=f=>(c,o)=>{ if(f(c)){ const t=(c.PC+o)&0xffff; c.extra+=1+((t&0xff00)!==(c.PC&0xff00)?1:0); c.PC=t; } };
const rmw=f=>(c,a,m)=>{ if(m==='acc'){ c.A=f(c,c.A); } else { const v=c.rd(a); c.wr(a,v); c.wr(a,f(c,v)); } };
const asl=(c,v)=>{ c.P=(c.P&0xfe)|(v>>7); return c.nz(v<<1); }, lsr=(c,v)=>{ c.P=(c.P&0xfe)|(v&1); return c.nz(v>>1); };
const rol=(c,v)=>{ const r=(v<<1)|(c.P&1); c.P=(c.P&0xfe)|(v>>7); return c.nz(r); }, ror=(c,v)=>{ const r=(v>>1)|((c.P&1)<<7); c.P=(c.P&0xfe)|(v&1); return c.nz(r); };
const sh=(c,a,idx,val)=>{ const base=(a-idx)&0xffff, hi=(base>>8)+1, v=val&hi; let ad=a; if((base&0xff00)!==(a&0xff00)) ad=(v<<8)|(a&0xff); c.wr(ad,v); };
const I={
  LDA:RD((c,a,m)=>{ c.A=c.nz(val(c,a,m)); }), LDX:RD((c,a,m)=>{ c.X=c.nz(val(c,a,m)); }), LDY:RD((c,a,m)=>{ c.Y=c.nz(val(c,a,m)); }),
  STA:(c,a)=>c.wr(a,c.A), STX:(c,a)=>c.wr(a,c.X), STY:(c,a)=>c.wr(a,c.Y),
  ADC:RD((c,a,m)=>adc(c,val(c,a,m))), SBC:RD((c,a,m)=>adc(c,val(c,a,m)^0xff)),
  AND:RD((c,a,m)=>{ c.A=c.nz(c.A&val(c,a,m)); }), ORA:RD((c,a,m)=>{ c.A=c.nz(c.A|val(c,a,m)); }), EOR:RD((c,a,m)=>{ c.A=c.nz(c.A^val(c,a,m)); }),
  CMP:RD((c,a,m)=>cmp(c,c.A,val(c,a,m))), CPX:(c,a,m)=>cmp(c,c.X,val(c,a,m)), CPY:(c,a,m)=>cmp(c,c.Y,val(c,a,m)),
  BIT:(c,a)=>{ const v=c.rd(a); c.P=(c.P&0x3d)|(v&0xc0)|((c.A&v)?0:2); },
  ASL:rmw(asl), LSR:rmw(lsr), ROL:rmw(rol), ROR:rmw(ror),
  INC:rmw((c,v)=>c.nz(v+1)), DEC:rmw((c,v)=>c.nz(v-1)),
  INX:c=>{ c.X=c.nz(c.X+1); }, INY:c=>{ c.Y=c.nz(c.Y+1); }, DEX:c=>{ c.X=c.nz(c.X-1); }, DEY:c=>{ c.Y=c.nz(c.Y-1); },
  TAX:c=>{ c.X=c.nz(c.A); }, TAY:c=>{ c.Y=c.nz(c.A); }, TXA:c=>{ c.A=c.nz(c.X); }, TYA:c=>{ c.A=c.nz(c.Y); }, TSX:c=>{ c.X=c.nz(c.S); }, TXS:c=>{ c.S=c.X; },
  PHA:c=>c.push(c.A), PHP:c=>c.push(c.P|0x30), PLA:c=>{ c.A=c.nz(c.pull()); }, PLP:c=>{ c.P=(c.pull()&0xef)|0x20; },
  CLC:c=>{ c.P&=0xfe; }, SEC:c=>{ c.P|=1; }, CLI:c=>{ c.P&=0xfb; }, SEI:c=>{ c.P|=4; }, CLV:c=>{ c.P&=0xbf; }, CLD:c=>{ c.P&=0xf7; }, SED:c=>{ c.P|=8; },
  BPL:branch(c=>!(c.P&0x80)), BMI:branch(c=>c.P&0x80), BVC:branch(c=>!(c.P&0x40)), BVS:branch(c=>c.P&0x40),
  BCC:branch(c=>!(c.P&1)), BCS:branch(c=>c.P&1), BNE:branch(c=>!(c.P&2)), BEQ:branch(c=>c.P&2),
  JMP:(c,a)=>{ c.PC=a; }, JSR:(c,a)=>{ const r=(c.PC-1)&0xffff; c.push(r>>8); c.push(r&0xff); c.PC=a; },
  RTS:c=>{ c.PC=((c.pull()|(c.pull()<<8))+1)&0xffff; }, RTI:c=>{ c.P=(c.pull()&0xef)|0x20; c.PC=c.pull()|(c.pull()<<8); },
  BRK:c=>{ c.PC=(c.PC+1)&0xffff; c.push(c.PC>>8); c.push(c.PC&0xff); c.push(c.P|0x30); c.P|=4; c.PC=c.rd(0xfffe)|(c.rd(0xffff)<<8); },
  NOP:RD(()=>{}),
  // unofficial ones nestest exercises
  LAX:RD((c,a,m)=>{ c.A=c.X=c.nz(c.rd(a)); }), SAX:(c,a)=>c.wr(a,c.A&c.X),
  DCP:rmw((c,v)=>{ const r=(v-1)&0xff; cmp(c,c.A,r); return r; }), ISB:rmw((c,v)=>{ const r=(v+1)&0xff; adc(c,r^0xff); return r; }),
  SLO:rmw((c,v)=>{ const r=asl(c,v); c.A=c.nz(c.A|r); return r; }), RLA:rmw((c,v)=>{ const r=rol(c,v); c.A=c.nz(c.A&r); return r; }),
  ANC:(c,a)=>{ c.A=c.nz(c.A&c.rd(a)); c.P=(c.P&0xfe)|(c.A>>7); },
  ALR:(c,a)=>{ c.A=lsr(c,c.A&c.rd(a)); },
  ARR:(c,a)=>{ const t=c.A&c.rd(a); c.A=c.nz((t>>1)|((c.P&1)<<7)); c.P=(c.P&0xbe)|((c.A>>6)&1)|(((c.A>>6)^(c.A>>5))&1?0x40:0); },
  AXS:(c,a)=>{ const t=(c.A&c.X)-c.rd(a); c.P=(c.P&0xfe)|(t>=0?1:0); c.X=c.nz(t); },
  LAS:RD((c,a)=>{ const v=c.rd(a)&c.S; c.A=c.X=c.S=c.nz(v); }),
  XAA:(c,a)=>{ c.A=c.nz((c.A|0xee)&c.X&c.rd(a)); }, LXA:(c,a)=>{ c.A=c.X=c.nz((c.A|0xff)&c.rd(a)); },
  SHY:(c,a)=>sh(c,a,c.X,c.Y), SHX:(c,a)=>sh(c,a,c.Y,c.X), AHX:(c,a,m)=>sh(c,a,c.Y,c.A&c.X), TAS:(c,a)=>{ c.S=c.A&c.X; sh(c,a,c.Y,c.S); },
  SRE:rmw((c,v)=>{ const r=lsr(c,v); c.A=c.nz(c.A^r); return r; }), RRA:rmw((c,v)=>{ const r=ror(c,v); adc(c,r); return r; }) };
// opcode table: name mode cycles
const T=`00BRK imp7 01ORA izx6 05ORA zp3 06ASL zp5 08PHP imp3 09ORA imm2 0AASL acc2 0DORA abs4 0EASL abs6 10BPL rel2 11ORA izy5 15ORA zpx4 16ASL zpx6 18CLC imp2 19ORA aby4 1DORA abx4 1EASL abx7
20JSR abs6 21AND izx6 24BIT zp3 25AND zp3 26ROL zp5 28PLP imp4 29AND imm2 2AROL acc2 2CBIT abs4 2DAND abs4 2EROL abs6 30BMI rel2 31AND izy5 35AND zpx4 36ROL zpx6 38SEC imp2 39AND aby4 3DAND abx4 3EROL abx7
40RTI imp6 41EOR izx6 45EOR zp3 46LSR zp5 48PHA imp3 49EOR imm2 4ALSR acc2 4CJMP abs3 4DEOR abs4 4ELSR abs6 50BVC rel2 51EOR izy5 55EOR zpx4 56LSR zpx6 58CLI imp2 59EOR aby4 5DEOR abx4 5ELSR abx7
60RTS imp6 61ADC izx6 65ADC zp3 66ROR zp5 68PLA imp4 69ADC imm2 6AROR acc2 6CJMP ind5 6DADC abs4 6EROR abs6 70BVS rel2 71ADC izy5 75ADC zpx4 76ROR zpx6 78SEI imp2 79ADC aby4 7DADC abx4 7EROR abx7
81STA izx6 84STY zp3 85STA zp3 86STX zp3 88DEY imp2 8ATXA imp2 8CSTY abs4 8DSTA abs4 8ESTX abs4 90BCC rel2 91STA izy6 94STY zpx4 95STA zpx4 96STX zpy4 98TYA imp2 99STA aby5 9ATXS imp2 9DSTA abx5
A0LDY imm2 A1LDA izx6 A2LDX imm2 A4LDY zp3 A5LDA zp3 A6LDX zp3 A8TAY imp2 A9LDA imm2 AATAX imp2 ACLDY abs4 ADLDA abs4 AELDX abs4 B0BCS rel2 B1LDA izy5 B4LDY zpx4 B5LDA zpx4 B6LDX zpy4 B8CLV imp2 B9LDA aby4 BATSX imp2 BCLDY abx4 BDLDA abx4 BELDX aby4
C0CPY imm2 C1CMP izx6 C4CPY zp3 C5CMP zp3 C6DEC zp5 C8INY imp2 C9CMP imm2 CADEX imp2 CCCPY abs4 CDCMP abs4 CEDEC abs6 D0BNE rel2 D1CMP izy5 D5CMP zpx4 D6DEC zpx6 D8CLD imp2 D9CMP aby4 DDCMP abx4 DEDEC abx7
E0CPX imm2 E1SBC izx6 E4CPX zp3 E5SBC zp3 E6INC zp5 E8INX imp2 E9SBC imm2 EANOP imp2 ECCPX abs4 EDSBC abs4 EEINC abs6 F0BEQ rel2 F1SBC izy5 F5SBC zpx4 F6INC zpx6 F8SED imp2 F9SBC aby4 FDSBC abx4 FEINC abx7
1ANOP imp2 3ANOP imp2 5ANOP imp2 7ANOP imp2 DANOP imp2 FANOP imp2 80NOP imm2 82NOP imm2 89NOP imm2 C2NOP imm2 E2NOP imm2 04NOP zp3 44NOP zp3 64NOP zp3 14NOP zpx4 34NOP zpx4 54NOP zpx4 74NOP zpx4 D4NOP zpx4 F4NOP zpx4
0CNOP abs4 1CNOP abx4 3CNOP abx4 5CNOP abx4 7CNOP abx4 DCNOP abx4 FCNOP abx4 EBSBC imm2
A7LAX zp3 B7LAX zpy4 AFLAX abs4 BFLAX aby4 A3LAX izx6 B3LAX izy5 87SAX zp3 97SAX zpy4 8FSAX abs4 83SAX izx6
C7DCP zp5 D7DCP zpx6 CFDCP abs6 DFDCP abx7 DBDCP aby7 C3DCP izx8 D3DCP izy8 E7ISB zp5 F7ISB zpx6 EFISB abs6 FFISB abx7 FBISB aby7 E3ISB izx8 F3ISB izy8
07SLO zp5 17SLO zpx6 0FSLO abs6 1FSLO abx7 1BSLO aby7 03SLO izx8 13SLO izy8 27RLA zp5 37RLA zpx6 2FRLA abs6 3FRLA abx7 3BRLA aby7 23RLA izx8 33RLA izy8
47SRE zp5 57SRE zpx6 4FSRE abs6 5FSRE abx7 5BSRE aby7 43SRE izx8 53SRE izy8 67RRA zp5 77RRA zpx6 6FRRA abs6 7FRRA abx7 7BRRA aby7 63RRA izx8 73RRA izy8
0BANC imm2 2BANC imm2 4BALR imm2 6BARR imm2 CBAXS imm2 BBLAS aby4 8BXAA imm2 ABLXA imm2 9CSHY abx5 9ESHX aby5 9FAHX aby5 93AHX izy6 9BTAS aby5`;
const OPS=new Array(256), OPNAME=new Array(256);
let _n=0; for(const m of T.matchAll(/([0-9A-F]{2})([A-Z]{3}) ([a-z]{2,3})(\d)/g)){ _n++;
  const op=parseInt(m[1],16); OPS[op]=[I[m[2]],m[3],+m[4]]; OPNAME[op]=m[2]; }
if(_n!==T.split(/\s+/).filter(Boolean).length/2) throw Error('opcode table: '+_n+' entries parsed, text has more');
// ---- v3.5 block compiler. Reads code through rd() at compile time (ROM: no side effects). Ends a block at: a jump, call, return,
// branch, BRK or interrupt return; the end of the 8 KB window it started in; an opcode it does not compile; 48 instructions.
const JIT_MAX=48, JIT_END=new Set(['JMP','JSR','RTS','RTI','BRK','BPL','BMI','BVC','BVS','BCC','BCS','BNE','BEQ']);
function compileBlock(c,pc0){ const win=pc0&0xe000, lines=[], F=[]; let pc=pc0, n=0;
  const h=v=>'0x'+v.toString(16);
  while(n<JIT_MAX){ const op=c.rd(pc), e=OPS[op]; if(!e) break; const name=OPNAME[op], mode=e[1], len={imp:1,acc:1,imm:2,zp:2,zpx:2,zpy:2,rel:2,izx:2,izy:2,abs:3,abx:3,aby:3,ind:3}[mode];
    if(((pc+len-1)&0xe000)!==win||pc+len-1>0xffff) break;
    const b1=len>1?c.rd(pc+1):0, b2=len>2?c.rd(pc+2):0, w=b1|(b2<<8), nx=(pc+len)&0xffff; let ad;
    switch(mode){ case 'imp': case 'acc': ad='0'; break; case 'imm': ad=h(pc+1); break; case 'zp': ad=h(b1); break;
      case 'zpx': ad='((('+h(b1)+')+c.X)&0xff)'; break; case 'zpy': ad='((('+h(b1)+')+c.Y)&0xff)'; break; case 'abs': ad=h(w); break;
      case 'abx': ad='((a=('+h(w)+'+c.X)&0xffff),c.cross=('+h(w&0xff00)+')!==(a&0xff00),a)'; break;
      case 'aby': ad='((a=('+h(w)+'+c.Y)&0xffff),c.cross=('+h(w&0xff00)+')!==(a&0xff00),a)'; break;
      case 'ind': ad='(c.rd('+h(w)+')|(c.rd('+h((w&0xff00)|((w+1)&0xff))+')<<8))'; break;
      case 'izx': ad='((z=('+h(b1)+'+c.X)&0xff),c.rd(z)|(c.rd((z+1)&0xff)<<8))'; break;
      case 'izy': ad='((b=c.rd('+h(b1)+')|(c.rd('+h((b1+1)&0xff)+')<<8)),(a=(b+c.Y)&0xffff),c.cross=(b&0xff00)!==(a&0xff00),a)'; break;
      case 'rel': ad=String(b1<0x80?b1:b1-256); break; default: ad=null; }
    if(ad===null) break; F.push(e[0]);
    // exactly step(): PC past the instruction, extra=0, opc for the sound chip's timing, the address, opc again, the operation
    lines.push(`c.PC=${h(nx)}; c.extra=0; c.opc=${e[2]-1}; ad=${ad}; c.opc=${e[2]-1}+c.extra; F[${F.length-1}](c,ad,'${mode}'); cy=${e[2]}+c.extra;`,
      `c.cyc+=cy; c.apu.catchUp(c.cyc); c.ppuRun(cy*3); k++;`);
    n++; pc=nx;
    if(JIT_END.has(name)){ break; }
    lines.push(`if(c.frames!==f||c.nmiPend||c.stall>0||c.mapWrote||(!(c.P&4)&&c.irqLine())){ c.mapWrote=false; return k; }`); }
  if(!n) return null;
  // SPIN LOOP: the block is "JMP to itself", or one pure read of RAM (LDA/LDX/LDY/BIT/CMP/CPX/CPY, zero page or absolute below $2000
  // or in save RAM) followed by a branch back to its start. Nothing it does changes anything, so until something outside the CPU
  // happens every pass is identical: after one real pass, skip ahead (c.spin) to just short of the next such event
  const ins=[]; { let p=pc0; for(let i=0;i<n;i++){ const e=OPS[c.rd(p)], m=e[1], L={imp:1,acc:1,imm:2,zp:2,zpx:2,zpy:2,rel:2,izx:2,izy:2,abs:3,abx:3,aby:3,ind:3}[m]; ins.push({name:OPNAME[c.rd(p)],m,p,w:L>2?c.rd(p+1)|(c.rd(p+2)<<8):c.rd(p+1),L}); p=(p+L)&0xffff; } }
  const ramRead=x=>(x.m==='zp')||(x.m==='abs'&&(x.w<0x2000||(x.w>=0x6000&&x.w<0x8000)));
  const spin=(n===1&&ins[0].name==='JMP'&&ins[0].m==='abs'&&ins[0].w===pc0)||(n===2&&['LDA','LDX','LDY','BIT','CMP','CPX','CPY'].includes(ins[0].name)&&ramRead(ins[0])&&ins[1].m==='rel'&&((ins[1].p+2+(ins[1].w<0x80?ins[1].w:ins[1].w-256))&0xffff)===pc0);
  // only if nothing has happened during the pass just run (the last instruction of a block is not followed by the usual check)
  const tail=spin?`if(c.PC===${h(pc0)}&&!c.mapWrote&&c.frames===f&&!c.nmiPend&&c.stall<=0&&((c.P&4)||!c.irqLine())){ const it=c.cyc-cyc0, N=c.spinPasses(it); if(N>0){ c.cyc+=N*it; c.apu.catchUp(c.cyc); c.ppuRun(N*it*3); k+=N*${n}; c.jitStats.spun+=N; } }\n`:'';
  const body=`let a=0,b=0,z=0,ad=0,cy=0,k=0; const cyc0=c.cyc; c.mapWrote=false;\n${lines.join('\n')}\n${tail}c.mapWrote=false; return k;`;
  return new Function('F',`return function blk_${pc0.toString(16)}(c,f){\n${body}\n};`)(F); }
if(typeof module!=='undefined') module.exports={NES,parseINES,NES_PALETTE,OPS,OPNAME,compileBlock};
