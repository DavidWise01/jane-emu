// JANE CORE in C, for WebAssembly: a line-for-line port of core.js (6502, 2C02 picture chip, mappers 0 1 2 3 4 9, the APU's timing parts).
// Purpose: Jane's imagination (planning and discovery) only. No sound synthesis; the JS core keeps playing the real game with sound.
// Every machine variable lives in one struct, so a save or a rewind is one memory copy.
typedef unsigned char u8; typedef unsigned int u32;

#define MAXPRG (1024*1024)
#define MAXCHR (1024*1024)
static u8 PRG[MAXPRG], CHR[MAXCHR];
static int P_LEN, C_LEN, CHR_RAM, MAPPER, CART_MIRROR; static u32 PM, CM; static int PPOW, CPOW;   /* power-of-two sizes wrap with a mask instead of a division */ // mirror codes: 0 horizontal, 1 vertical, 2 four, 3 single0, 4 single1

typedef struct { int i,en,len,halt,cv,vol,duty,seq,timer,per,start,dec,div,sw,swEn,swP,swNeg,swSh,swDiv,swRel; } Pulse;
typedef struct { int en,len,halt,lin,linLoad,linRel,timer,per,seq; } Tri;
typedef struct { int en,len,halt,cv,vol,start,dec,div,timer,per,mode,sr; } Noi;
typedef struct { int en,irqEn,loop,rate,timer,out,addr0,len0,addr,rem,buf,empty,shift,bits,silent,irq; } Dmc;
typedef struct {
  u8 ram[2048], vram[4096], pal[32], oam[256], prgram[8192], chrram[8192];
  int A,X,Y,S,P,PC,cyc,nmiPend,stall;
  int ctrl,mask,status,oamAddr,v,t,fx,w,buf,scan,dot,odd,hitDot,frames;
  int mirror, irq; int mp[16]; u8 mR[8];                 // mapper registers (meaning per mapper, see the mapper code)
  int pads0,pads1,shift0,shift1,strobe;
  Pulse p[2]; Tri tr; Noi no; Dmc d; int amode,irqInhibit,frameIrq,fc,acyc,pend,pendVal;
  int extra,cross,opc,trap;
} M;
static M m;
#define NSNAP 8
static M snap[NSNAP];
static u8 frame[61440];

static void *mcpy(void *d,const void *s,unsigned n){ u8 *a=d; const u8 *b=s; while(n--) *a++=*b++; return d; }
void *memcpy(void *d,const void *s,unsigned long n){ return mcpy(d,s,(unsigned)n); }
void *memset(void *d,int c,unsigned long n){ u8 *a=d; while(n--) *a++=(u8)c; return d; }

// ---------- exports for the glue ----------
u8 *prg_ptr(void){ return PRG; } u8 *chr_ptr(void){ return CHR; } u8 *frame_ptr(void){ return frame; } u8 *ram_ptr(void){ return m.ram; }
M *m_ptr(void){ return &m; } int m_size(void){ return sizeof(M); }
void cart(int prgLen,int chrLen,int chrRam,int mapper,int mirror){ P_LEN=prgLen; C_LEN=chrLen; CHR_RAM=chrRam; MAPPER=mapper; CART_MIRROR=mirror; PPOW=(prgLen&(prgLen-1))==0; CPOW=(chrLen&(chrLen-1))==0; PM=prgLen-1; CM=chrLen-1; }
static inline u32 PW(u32 x){ return PPOW?(x&PM):x%(u32)P_LEN; } static inline u32 CW(u32 x){ return CPOW?(x&CM):x%(u32)C_LEN; }
void save_slot(int k){ mcpy(&snap[k],&m,sizeof(M)); } void load_slot(int k){ mcpy(&m,&snap[k],sizeof(M)); }
void set_pad(int v){ m.pads0=v; } int get_trap(void){ return m.trap; }

// ---------- mappers ----------
static int p16(int bank,int a){ return PRG[PW((u32)((bank*16384)+(a&0x3fff)))]; }
static int p8(int bank,int a){ return PRG[PW((u32)((bank*8192)+(a&0x1fff)))]; }
static u8 *chrArr(void){ return CHR_RAM?m.chrram:CHR; }
static int chrIdx1(int a){ int ctrl=m.mp[1],c0=m.mp[2],c1=m.mp[3]; int i=(ctrl&0x10)?(a<0x1000?c0*4096+a:c1*4096+(a&0xfff)):((c0&0x1e)*4096+a); return CW((u32)i); }
static int chrIdx4(int a){ int sel=m.mp[0]; int inv=(sel>>7)&1, x=inv?a^0x1000:a, b; if(x<0x0800) b=(m.mR[0]&0xfe)+((x>>10)&1); else if(x<0x1000) b=(m.mR[1]&0xfe)+((x>>10)&1); else b=m.mR[2+((x-0x1000)>>10)]; return CW((u32)(b*1024+(a&0x3ff))); }
static int prgRead(int a){
  switch(MAPPER){
    case 0: case 3: return PRG[PW((u32)(a-0x8000))];
    case 2: return a<0xc000?p16(m.mp[0],a):p16(P_LEN/16384-1,a);
    case 1: { int ctrl=m.mp[1],c0=m.mp[2],pb=m.mp[4]; int mode=(ctrl>>2)&3, last=P_LEN/16384-1, b=pb&0x0f, hi=((c0&0x10)&&P_LEN>262144)?16:0;
      if(mode<2) return PRG[PW((u32)(((b&0x0e)+hi)*16384+(a-0x8000)))];
      if(mode==2) return a<0xc000?p16(hi,a):p16(b+hi,a); return a<0xc000?p16(b+hi,a):p16((last<15+hi?last:15+hi),a); }
    case 4: { int sel=m.mp[0], s=(a>>13)&3, mode=(sel>>6)&1, n8=P_LEN/8192, b; if(s==0) b=mode?n8-2:m.mR[6]; else if(s==1) b=m.mR[7]; else if(s==2) b=mode?m.mR[6]:n8-2; else b=n8-1; return p8(b,a); }
    case 9: { int n8=P_LEN/8192; return a<0xa000?p8(m.mp[0],a):p8(n8-4+((a-0x8000)>>13),a); }
  } return 0; }
static void setMir1(void){ static const int t[4]={3,4,1,0}; m.mirror=t[m.mp[1]&3]; }
static void prgWrite(int a,int v){
  switch(MAPPER){
    case 2: m.mp[0]=v&0xff; break;
    case 3: m.mp[0]=v&3; break;
    case 1: { if(v&0x80){ m.mp[0]=0x10; m.mp[1]|=0x0c; setMir1(); return; } int done=m.mp[0]&1; m.mp[0]=(m.mp[0]>>1)|((v&1)<<4);
      if(done){ int r=(a>>13)&3; if(r==0){ m.mp[1]=m.mp[0]; setMir1(); } else if(r==1) m.mp[2]=m.mp[0]; else if(r==2) m.mp[3]=m.mp[0]; else m.mp[4]=m.mp[0]; m.mp[0]=0x10; } break; }
    case 4: { int even=!(a&1);
      if(a<0xa000){ if(even) m.mp[0]=v; else m.mR[m.mp[0]&7]=(u8)v; }
      else if(a<0xc000){ if(even&&CART_MIRROR!=2) m.mirror=(v&1)?0:1; }
      else if(a<0xe000){ if(even) m.mp[1]=v; else m.mp[4]=1; }
      else { if(even){ m.mp[3]=0; m.irq=0; } else m.mp[3]=1; } break; }   // mp: 0 sel, 1 latch, 2 cnt, 3 en, 4 reload
    case 9: { if(a>=0xa000&&a<0xb000) m.mp[0]=v&0x0f; else if(a<0xc000&&a>=0xb000) m.mp[1]=v&0x1f; else if(a<0xd000&&a>=0xc000) m.mp[2]=v&0x1f;
      else if(a<0xe000&&a>=0xd000) m.mp[3]=v&0x1f; else if(a<0xf000&&a>=0xe000) m.mp[4]=v&0x1f; else if(a>=0xf000) m.mirror=(v&1)?0:1; break; } // mp: 0 pb, 1 c0fd, 2 c0fe, 3 c1fd, 4 c1fe, 5 l0, 6 l1
  } }
static int chrRead(int a){
  u8 *c=chrArr();
  switch(MAPPER){
    case 3: return c[CW((u32)(m.mp[0]*8192+a))];
    case 1: return c[chrIdx1(a)];
    case 4: return c[chrIdx4(a)];
    case 9: { int v; if(a<0x1000) v=c[CW((u32)((m.mp[5]==0xfd?m.mp[1]:m.mp[2])*4096+a))]; else v=c[CW((u32)((m.mp[6]==0xfd?m.mp[3]:m.mp[4])*4096+(a&0xfff)))];
      if(a==0x0fd8) m.mp[5]=0xfd; else if(a==0x0fe8) m.mp[5]=0xfe; else if(a>=0x1fd8&&a<=0x1fdf) m.mp[6]=0xfd; else if(a>=0x1fe8&&a<=0x1fef) m.mp[6]=0xfe; return v; }
  } return c[CW((u32)a)]; }
static void chrWrite(int a,int v){ if(!CHR_RAM) return; u8 *c=m.chrram;
  if(MAPPER==1) c[chrIdx1(a)]=(u8)v; else if(MAPPER==4) c[chrIdx4(a)]=(u8)v; else if(MAPPER==3) {} else c[CW((u32)a)]=(u8)v; }
static void mapScanline(void){ if(MAPPER!=4) return; if(m.mp[2]==0||m.mp[4]){ m.mp[2]=m.mp[1]; m.mp[4]=0; } else m.mp[2]--; if(m.mp[2]==0&&m.mp[3]) m.irq=1; }

// ---------- APU (timing parts; no synthesis) ----------
static const int LEN[32]={10,254,20,2,40,4,80,6,160,8,60,10,14,12,26,14,12,16,24,18,48,20,96,22,192,24,72,26,16,28,32,30};
static const int NOISE[16]={4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068};
static const int DMCR[16]={428,380,340,320,286,254,226,214,190,160,142,128,106,84,72,54};
static int rd(int a);
static int target(Pulse *c){ int ch=c->per>>c->swSh; return c->swNeg?c->per-ch-(c->i==0?1:0):c->per+ch; }
static void quarter(void){ Pulse *ps[2]={&m.p[0],&m.p[1]};
  for(int k=0;k<3;k++){ int *start,*dec,*div,vol,halt; if(k<2){ start=&ps[k]->start; dec=&ps[k]->dec; div=&ps[k]->div; vol=ps[k]->vol; halt=ps[k]->halt; } else { start=&m.no.start; dec=&m.no.dec; div=&m.no.div; vol=m.no.vol; halt=m.no.halt; }
    if(*start){ *start=0; *dec=15; *div=vol; } else if(*div==0){ *div=vol; if(*dec) (*dec)--; else if(halt) *dec=15; } else (*div)--; }
  Tri *t=&m.tr; if(t->linRel) t->lin=t->linLoad; else if(t->lin) t->lin--; if(!t->halt) t->linRel=0; }
static void half(void){
  if(m.p[0].len&&!m.p[0].halt) m.p[0].len--; if(m.p[1].len&&!m.p[1].halt) m.p[1].len--; if(m.tr.len&&!m.tr.halt) m.tr.len--; if(m.no.len&&!m.no.halt) m.no.len--;
  for(int k=0;k<2;k++){ Pulse *c=&m.p[k]; int tgt=target(c); if(c->swDiv==0&&c->swEn&&c->swSh&&c->per>=8&&tgt<=0x7ff) c->per=tgt; if(c->swDiv==0||c->swRel){ c->swDiv=c->swP; c->swRel=0; } else c->swDiv--; } }
static void dmcFetch(void){ Dmc *d=&m.d; if(d->empty&&d->rem){ d->buf=rd(d->addr); d->empty=0; d->addr=d->addr==0xffff?0x8000:d->addr+1; if(--d->rem==0){ if(d->loop){ d->addr=d->addr0; d->rem=d->len0; } else if(d->irqEn) d->irq=1; } } }
static void dmcClock(void){ Dmc *d=&m.d; if(!d->silent){ if(d->shift&1){ if(d->out<=125) d->out+=2; } else if(d->out>=2) d->out-=2; } d->shift>>=1;
  if(--d->bits<=0){ d->bits=8; if(d->empty) d->silent=1; else { d->silent=0; d->shift=d->buf; d->empty=1; dmcFetch(); } } }
static void atick(void){
  if(m.pend>=0&&--m.pend<0){ m.fc=0; if(m.pendVal&0x80){ quarter(); half(); } }
  int f=++m.fc;
  if(m.amode==0){ if(f==7457||f==22371) quarter(); else if(f==14913){ quarter(); half(); }
    else if(f==29828){ if(!m.irqInhibit) m.frameIrq=1; } else if(f==29829){ quarter(); half(); if(!m.irqInhibit) m.frameIrq=1; }
    else if(f==29830){ if(!m.irqInhibit) m.frameIrq=1; m.fc=0; } }
  else { if(f==7457||f==22371) quarter(); else if(f==14913||f==37281){ quarter(); half(); } else if(f==37282) m.fc=0; }
  if(--m.d.timer<=0){ m.d.timer=m.d.rate; dmcClock(); } }
/* fast-forward the APU: between frame-counter steps, a pending $4017 write and a DMC timer expiry, a tick only counts down */
static int apuNext(void){ static const int T0[6]={7457,14913,22371,29828,29829,29830}, T1[5]={7457,14913,22371,37281,37282};
  int k=0x7fffffff; if(m.pend>=0) k=m.pend+1;
  const int *T=m.amode?T1:T0; int n=m.amode?5:6; for(int i=0;i<n;i++) if(T[i]>m.fc){ int t=T[i]-m.fc; if(t<k) k=t; break; }
  int dt=m.d.timer<1?1:m.d.timer; if(dt<k) k=dt; return k; }
static void catchUp(int to){ while(m.acyc<to){ int k=apuNext(), room=to-m.acyc; if(k>room) k=room;
    if(k>1){ int s=k-1; if(m.pend>=0) m.pend-=s; m.fc+=s; m.d.timer-=s; m.acyc+=s; }
    atick(); m.acyc++; } }
static int apuIrq(void){ return m.frameIrq||m.d.irq; }
static void apuWrite(int a,int v){ int r=a-0x4000;
  if(r<8){ Pulse *c=&m.p[r>>2]; switch(r&3){
    case 0: c->duty=v>>6; c->halt=(v>>5)&1; c->cv=(v>>4)&1; c->vol=v&15; break;
    case 1: c->swEn=v>>7; c->swP=(v>>4)&7; c->swNeg=(v>>3)&1; c->swSh=v&7; c->swRel=1; break;
    case 2: c->per=(c->per&0x700)|v; break;
    case 3: c->per=(c->per&0xff)|((v&7)<<8); if(c->en) c->len=LEN[v>>3]; c->seq=0; c->start=1; break; } return; }
  Tri *t=&m.tr; Noi *n=&m.no; Dmc *d=&m.d;
  switch(a){
    case 0x4008: t->halt=v>>7; t->linLoad=v&0x7f; break; case 0x400a: t->per=(t->per&0x700)|v; break;
    case 0x400b: t->per=(t->per&0xff)|((v&7)<<8); if(t->en) t->len=LEN[v>>3]; t->linRel=1; break;
    case 0x400c: n->halt=(v>>5)&1; n->cv=(v>>4)&1; n->vol=v&15; break; case 0x400e: n->mode=v>>7; n->per=NOISE[v&15]; break;
    case 0x400f: if(n->en) n->len=LEN[v>>3]; n->start=1; break;
    case 0x4010: d->irqEn=v>>7; d->loop=(v>>6)&1; d->rate=DMCR[v&15]; if(!d->irqEn) d->irq=0; break;
    case 0x4011: d->out=v&0x7f; break; case 0x4012: d->addr0=0xc000+v*64; break; case 0x4013: d->len0=v*16+1; break;
    case 0x4015: m.p[0].en=v&1; m.p[1].en=(v>>1)&1; t->en=(v>>2)&1; n->en=(v>>3)&1;
      if(!m.p[0].en) m.p[0].len=0; if(!m.p[1].en) m.p[1].len=0; if(!t->en) t->len=0; if(!n->en) n->len=0;
      d->irq=0; if(v&16){ if(!d->rem){ d->addr=d->addr0; d->rem=d->len0; dmcFetch(); } } else d->rem=0; break;
    case 0x4017: m.amode=v>>7; m.irqInhibit=(v>>6)&1; if(m.irqInhibit) m.frameIrq=0; m.pend=(m.acyc&1)?4:3; m.pendVal=v; break; } }
static int apuStatus(void){ int v=(m.p[0].len?1:0)|(m.p[1].len?2:0)|(m.tr.len?4:0)|(m.no.len?8:0)|(m.d.rem?16:0)|(m.frameIrq?64:0)|(m.d.irq?128:0); m.frameIrq=0; return v; }

// ---------- memory ----------
static int ntIndex(int a){ int n=(a>>10)&3, p; switch(m.mirror){ case 1: p=n&1; break; case 0: p=n>>1; break; case 3: p=0; break; case 4: p=1; break; default: p=n; } return p*1024+(a&0x3ff); }
static int palIdx(int a){ int i=a&0x1f; if(i>=16&&(i&3)==0) i-=16; return i; }
static int ppuRead(int a){ a&=0x3fff; if(a<0x2000) return chrRead(a); if(a<0x3f00) return m.vram[ntIndex(a)]; return m.pal[palIdx(a)]; }
static void ppuWrite(int a,int v){ a&=0x3fff; if(a<0x2000) chrWrite(a,v); else if(a<0x3f00) m.vram[ntIndex(a)]=(u8)v; else m.pal[palIdx(a)]=(u8)(v&0x3f); }
static int rd(int a){ a&=0xffff;
  if(a<0x2000) return m.ram[a&0x7ff];
  if(a<0x4000){ int r=a&7;
    if(r==2){ int v=(m.status&0xe0)|(m.buf&0x1f); m.status&=0x7f; m.w=0; return v; }
    if(r==4) return m.oam[m.oamAddr];
    if(r==7){ int v, ad=m.v&0x3fff; if(ad<0x3f00){ v=m.buf; m.buf=ppuRead(ad); } else { v=ppuRead(ad); m.buf=m.vram[ntIndex(ad)]; } m.v=(m.v+((m.ctrl&4)?32:1))&0x7fff; return v; }
    return 0; }
  if(a==0x4016||a==0x4017){ int *pads=a==0x4016?&m.pads0:&m.pads1, *sh=a==0x4016?&m.shift0:&m.shift1; if(m.strobe) return 0x40|(*pads&1); int v=0x40|(*sh&1); *sh=(*sh>>1)|0x80; return v; }
  if(a==0x4015){ catchUp(m.cyc+m.opc); return apuStatus(); }
  if(a<0x4020) return 0;
  if(a<0x8000) return a>=0x6000?m.prgram[a-0x6000]:0;
  return prgRead(a); }
static void wr(int a,int v){ a&=0xffff; v&=0xff;
  if(a<0x2000){ m.ram[a&0x7ff]=(u8)v; return; }
  if(a<0x4000){ int r=a&7;
    if(r==0){ int was=m.ctrl&0x80; m.ctrl=v; m.t=(m.t&0xf3ff)|((v&3)<<10); if(!was&&(v&0x80)&&(m.status&0x80)) m.nmiPend=1; }
    else if(r==1) m.mask=v; else if(r==3) m.oamAddr=v; else if(r==4){ m.oam[m.oamAddr]=(u8)v; m.oamAddr=(m.oamAddr+1)&0xff; }
    else if(r==5){ if(!m.w){ m.t=(m.t&0xffe0)|(v>>3); m.fx=v&7; m.w=1; } else { m.t=(m.t&0x8c1f)|((v&7)<<12)|((v&0xf8)<<2); m.w=0; } }
    else if(r==6){ if(!m.w){ m.t=(m.t&0x00ff)|((v&0x3f)<<8); m.w=1; } else { m.t=(m.t&0xff00)|v; m.v=m.t; m.w=0; } }
    else if(r==7){ ppuWrite(m.v,v); m.v=(m.v+((m.ctrl&4)?32:1))&0x7fff; }
    return; }
  if(a==0x4014){ int base=v<<8; for(int i=0;i<256;i++) m.oam[(m.oamAddr+i)&0xff]=(u8)rd(base+i); m.stall+=513+(m.cyc&1); return; }
  if(a==0x4016){ m.strobe=v&1; if(m.strobe){ m.shift0=m.pads0; m.shift1=m.pads1; } return; }
  if(a<0x4018){ catchUp(m.cyc+m.opc); apuWrite(a,v); return; }
  if(a<0x4020) return;
  if(a<0x8000){ if(a>=0x6000) m.prgram[a-0x6000]=(u8)v; return; }
  prgWrite(a,v); }

// ---------- CPU ----------
static void push(int v){ wr(0x100|m.S,v); m.S=(m.S-1)&0xff; } static int pull(void){ m.S=(m.S+1)&0xff; return rd(0x100|m.S); }
static int nz(int v){ m.P=(m.P&0x7d)|(v&0x80)|((v&0xff)?0:2); return v&0xff; }
static int interrupt(int vec){ push(m.PC>>8); push(m.PC&0xff); push((m.P|0x20)&0xef); m.P|=4; m.PC=rd(vec)|(rd(vec+1)<<8); return 7; }
enum { IMP,ACC,IMM,ZP,ZPX,ZPY,ABS,ABX,ABY,IND,IZX,IZY,REL };
static int addr(int mode){ int a,b,p,z,o;
  switch(mode){
    case IMP: case ACC: return 0;
    case IMM: a=m.PC; m.PC=(m.PC+1)&0xffff; return a;
    case ZP: a=rd(m.PC); m.PC=(m.PC+1)&0xffff; return a;
    case ZPX: a=(rd(m.PC)+m.X)&0xff; m.PC=(m.PC+1)&0xffff; return a;
    case ZPY: a=(rd(m.PC)+m.Y)&0xff; m.PC=(m.PC+1)&0xffff; return a;
    case ABS: a=rd(m.PC)|(rd(m.PC+1)<<8); m.PC=(m.PC+2)&0xffff; return a;
    case ABX: b=rd(m.PC)|(rd(m.PC+1)<<8); a=(b+m.X)&0xffff; m.PC=(m.PC+2)&0xffff; m.cross=(b&0xff00)!=(a&0xff00); return a;
    case ABY: b=rd(m.PC)|(rd(m.PC+1)<<8); a=(b+m.Y)&0xffff; m.PC=(m.PC+2)&0xffff; m.cross=(b&0xff00)!=(a&0xff00); return a;
    case IND: p=rd(m.PC)|(rd(m.PC+1)<<8); m.PC=(m.PC+2)&0xffff; return rd(p)|(rd((p&0xff00)|((p+1)&0xff))<<8);
    case IZX: z=(rd(m.PC)+m.X)&0xff; m.PC=(m.PC+1)&0xffff; return rd(z)|(rd((z+1)&0xff)<<8);
    case IZY: z=rd(m.PC); m.PC=(m.PC+1)&0xffff; b=rd(z)|(rd((z+1)&0xff)<<8); a=(b+m.Y)&0xffff; m.cross=(b&0xff00)!=(a&0xff00); return a;
    case REL: o=rd(m.PC); m.PC=(m.PC+1)&0xffff; return o<0x80?o:o-256; }
  return 0; }
static void rdx(int mode){ if((mode==ABX||mode==ABY||mode==IZY)&&m.cross) m.extra++; }   // read-type: page cross costs a cycle
static void adc(int v){ int s=m.A+v+(m.P&1); m.P=(m.P&0xbe)|(s>0xff?1:0)|((~(m.A^v)&(m.A^s)&0x80)?0x40:0); m.A=nz(s); }
static void cmp(int r,int v){ int d=r-v; m.P=(m.P&0xfe)|(d>=0?1:0); nz(d); }
static void branch(int cond,int o){ if(cond){ int t=(m.PC+o)&0xffff; m.extra+=1+(((t&0xff00)!=(m.PC&0xff00))?1:0); m.PC=t; } }
static int asl_(int v){ m.P=(m.P&0xfe)|(v>>7); return nz(v<<1); } static int lsr_(int v){ m.P=(m.P&0xfe)|(v&1); return nz(v>>1); }
static int rol_(int v){ int r=(v<<1)|(m.P&1); m.P=(m.P&0xfe)|(v>>7); return nz(r); } static int ror_(int v){ int r=(v>>1)|((m.P&1)<<7); m.P=(m.P&0xfe)|(v&1); return nz(r); }
static void sh(int a,int idx,int val){ int base=(a-idx)&0xffff, hi=(base>>8)+1, v=val&hi, ad=a; if((base&0xff00)!=(a&0xff00)) ad=(v<<8)|(a&0xff); wr(ad,v); }

enum { BRK,ORA,ASL,PHP,BPL,CLC,JSR,AND,BIT,ROL,PLP,BMI,SEC,RTI,EOR,LSR,PHA,JMP,BVC,CLI,RTS,ADC,ROR,PLA,BVS,SEI,STA,STY,STX,DEY,TXA,BCC,TYA,TXS,
  LDY,LDA,LDX,TAY,TAX,BCS,CLV,TSX,CPY,CMP,DEC,INY,DEX,BNE,CLD,CPX,SBC,INC,INX,NOP,BEQ,SED,LAX,SAX,DCP,ISB,SLO,RLA,SRE,RRA,ANC,ALR,ARR,AXS,LAS,XAA,LXA,SHY,SHX,AHX,TAS,NONE };
static u8 OPN[256], OPM[256], OPC[256];
static int rmwf(int k,int v){ int r;
  switch(k){ case ASL: return asl_(v); case LSR: return lsr_(v); case ROL: return rol_(v); case ROR: return ror_(v);
    case INC: return nz(v+1); case DEC: return nz(v-1);
    case DCP: r=(v-1)&0xff; cmp(m.A,r); return r; case ISB: r=(v+1)&0xff; adc(r^0xff); return r;
    case SLO: r=asl_(v); m.A=nz(m.A|r); return r; case RLA: r=rol_(v); m.A=nz(m.A&r); return r;
    case SRE: r=lsr_(v); m.A=nz(m.A^r); return r; case RRA: r=ror_(v); adc(r); return r; }
  return v; }
static void rmw(int k,int a,int mode){ if(mode==ACC){ m.A=rmwf(k,m.A); } else { int v=rd(a); wr(a,v); wr(a,rmwf(k,v)); } }
static void exec(int k,int a,int mode){ int v,t,r;
  switch(k){
    case LDA: rdx(mode); m.A=nz(rd(a)); break; case LDX: rdx(mode); m.X=nz(rd(a)); break; case LDY: rdx(mode); m.Y=nz(rd(a)); break;
    case STA: wr(a,m.A); break; case STX: wr(a,m.X); break; case STY: wr(a,m.Y); break;
    case ADC: rdx(mode); adc(rd(a)); break; case SBC: rdx(mode); adc(rd(a)^0xff); break;
    case AND: rdx(mode); m.A=nz(m.A&rd(a)); break; case ORA: rdx(mode); m.A=nz(m.A|rd(a)); break; case EOR: rdx(mode); m.A=nz(m.A^rd(a)); break;
    case CMP: rdx(mode); cmp(m.A,rd(a)); break; case CPX: cmp(m.X,rd(a)); break; case CPY: cmp(m.Y,rd(a)); break;
    case BIT: v=rd(a); m.P=(m.P&0x3d)|(v&0xc0)|((m.A&v)?0:2); break;
    case ASL: case LSR: case ROL: case ROR: case INC: case DEC: case DCP: case ISB: case SLO: case RLA: case SRE: case RRA: rmw(k,a,mode); break;
    case INX: m.X=nz(m.X+1); break; case INY: m.Y=nz(m.Y+1); break; case DEX: m.X=nz(m.X-1); break; case DEY: m.Y=nz(m.Y-1); break;
    case TAX: m.X=nz(m.A); break; case TAY: m.Y=nz(m.A); break; case TXA: m.A=nz(m.X); break; case TYA: m.A=nz(m.Y); break; case TSX: m.X=nz(m.S); break; case TXS: m.S=m.X; break;
    case PHA: push(m.A); break; case PHP: push(m.P|0x30); break; case PLA: m.A=nz(pull()); break; case PLP: m.P=(pull()&0xef)|0x20; break;
    case CLC: m.P&=0xfe; break; case SEC: m.P|=1; break; case CLI: m.P&=0xfb; break; case SEI: m.P|=4; break; case CLV: m.P&=0xbf; break; case CLD: m.P&=0xf7; break; case SED: m.P|=8; break;
    case BPL: branch(!(m.P&0x80),a); break; case BMI: branch(m.P&0x80,a); break; case BVC: branch(!(m.P&0x40),a); break; case BVS: branch(m.P&0x40,a); break;
    case BCC: branch(!(m.P&1),a); break; case BCS: branch(m.P&1,a); break; case BNE: branch(!(m.P&2),a); break; case BEQ: branch(m.P&2,a); break;
    case JMP: m.PC=a; break; case JSR: r=(m.PC-1)&0xffff; push(r>>8); push(r&0xff); m.PC=a; break;
    case RTS: t=pull(); t|=pull()<<8; m.PC=(t+1)&0xffff; break;
    case RTI: m.P=(pull()&0xef)|0x20; t=pull(); t|=pull()<<8; m.PC=t; break;
    case BRK: m.PC=(m.PC+1)&0xffff; push(m.PC>>8); push(m.PC&0xff); push(m.P|0x30); m.P|=4; m.PC=rd(0xfffe)|(rd(0xffff)<<8); break;
    case NOP: rdx(mode); break;
    case LAX: rdx(mode); m.A=m.X=nz(rd(a)); break; case SAX: wr(a,m.A&m.X); break;
    case ANC: m.A=nz(m.A&rd(a)); m.P=(m.P&0xfe)|(m.A>>7); break;
    case ALR: m.A=lsr_(m.A&rd(a)); break;
    case ARR: t=m.A&rd(a); m.A=nz((t>>1)|((m.P&1)<<7)); m.P=(m.P&0xbe)|((m.A>>6)&1)|((((m.A>>6)^(m.A>>5))&1)?0x40:0); break;
    case AXS: t=(m.A&m.X)-rd(a); m.P=(m.P&0xfe)|(t>=0?1:0); m.X=nz(t); break;
    case LAS: rdx(mode); v=rd(a)&m.S; m.A=m.X=m.S=nz(v); break;
    case XAA: m.A=nz((m.A|0xee)&m.X&rd(a)); break; case LXA: m.A=m.X=nz((m.A|0xff)&rd(a)); break;
    case SHY: sh(a,m.X,m.Y); break; case SHX: sh(a,m.Y,m.X); break; case AHX: sh(a,m.Y,m.A&m.X); break; case TAS: m.S=m.A&m.X; sh(a,m.Y,m.S); break;
  } }
static int irqLine(void){ return m.irq||apuIrq(); }
static int step(void){
  if(m.stall>0){ int s=m.stall; m.stall=0; return s; }
  if(m.nmiPend){ m.nmiPend=0; return interrupt(0xfffa); }
  if(irqLine()&&!(m.P&4)) return interrupt(0xfffe);
  int pc=m.PC, op=rd(pc);
  if(OPN[op]==NONE){ m.trap=1; return 2; }
  m.PC=(pc+1)&0xffff; m.extra=0; m.opc=OPC[op]-1; int ad=addr(OPM[op]); m.opc=OPC[op]-1+m.extra; exec(OPN[op],ad,OPM[op]); return OPC[op]+m.extra; }

// ---------- PPU ----------
static void incY(void){ int v=m.v; if((v&0x7000)!=0x7000) v+=0x1000; else { v&=0x8fff; int y=(v&0x3e0)>>5; if(y==29){ y=0; v^=0x800; } else if(y==31) y=0; else y++; v=(v&0xfc1f)|(y<<5); } m.v=v; }
static u8 bg[256], sp[256], spPri[256], spZero[256];
static void renderLine(int y){
  int bgOn=m.mask&8, spOn=m.mask&16, clipB=!(m.mask&2), clipS=!(m.mask&4), base=y*256, bgTable=(m.ctrl&0x10)?0x1000:0;
  for(int i=0;i<256;i++) bg[i]=0;
  int v=m.v, fy=(v>>12)&7;
  for(int tx=0;tx<33;tx++){
    int nt=ppuRead(0x2000|(v&0xfff)), at=ppuRead(0x23c0|(v&0xc00)|((v>>4)&0x38)|((v>>2)&7));
    int shh=((v>>4)&4)|(v&2), pal=((at>>shh)&3)<<2, pa=bgTable+nt*16+fy, lo=ppuRead(pa), hi=ppuRead(pa+8);
    for(int b=0;b<8;b++){ int x=tx*8+b-m.fx; if(x<0||x>255) continue; int c=((lo>>(7-b))&1)|(((hi>>(7-b))&1)<<1); bg[x]=(u8)(c?(pal|c):0); }
    if((v&0x1f)==31){ v&=~0x1f; v^=0x400; } else v++; }
  if(!bgOn||clipB){ int lim=bgOn?8:256; for(int x=0;x<lim;x++) bg[x]=0; }
  for(int i=0;i<256;i++){ sp[i]=0; spPri[i]=0; spZero[i]=0; }
  int h=(m.ctrl&0x20)?16:8, n=0;
  for(int i=0;i<64;i++){ int sy=m.oam[i*4]+1, row=y-sy; if(row<0||row>=h) continue; if(++n>8){ m.status|=0x20; break; }
    int tile=m.oam[i*4+1], attr=m.oam[i*4+2], sx=m.oam[i*4+3], r=(attr&0x80)?h-1-row:row, pa;
    if(h==16) pa=((tile&1)?0x1000:0)+(tile&0xfe)*16+(r>=8?16:0)+(r&7); else pa=((m.ctrl&8)?0x1000:0)+tile*16+r;
    int lo=ppuRead(pa), hi=ppuRead(pa+8);
    for(int b=0;b<8;b++){ int x=sx+b; if(x>255||sp[x]) continue; int bit=(attr&0x40)?b:7-b, c=((lo>>bit)&1)|(((hi>>bit)&1)<<1); if(!c||(clipS&&x<8)) continue; sp[x]=(u8)(0x10|((attr&3)<<2)|c); spPri[x]=(u8)(attr&0x20); if(i==0) spZero[x]=1; } }
  for(int x=0;x<256;x++){ int c=bgOn?bg[x]:0, s=spOn?sp[x]:0;
    if(s&&c&&spZero[x]&&x<255&&m.hitDot<0&&!(m.status&0x40)) m.hitDot=x+2;
    if(s&&(!c||!spPri[x])) c=s; frame[base+x]=m.pal[c?palIdx(0x3f00|c):0]; }
}
static void ppuDot(void){
  int on=(m.mask&0x18)!=0, s=m.scan, d=m.dot;
  if(s<240){ if(d==1){ if(on) renderLine(s); else { for(int x=0;x<256;x++) frame[s*256+x]=m.pal[0]; } }   /* v2.6: rendering off shows the backdrop colour */ if(d==m.hitDot){ m.status|=0x40; m.hitDot=-1; }
    if(on){ if(d==256) incY(); else if(d==257) m.v=(m.v&0xfbe0)|(m.t&0x041f); if(d==260&&(m.ctrl&0x18)) mapScanline(); } }
  else if(s==241&&d==1){ m.status|=0x80; if(m.ctrl&0x80) m.nmiPend=1; m.frames++; }
  else if(s==261){ if(d==1){ m.status&=0x1f; m.hitDot=-1; }
    if(on){ if(d==256) incY(); else if(d==257) m.v=(m.v&0xfbe0)|(m.t&0x041f); else if(d>=280&&d<=304) m.v=(m.v&0x841f)|(m.t&0x7be0); if(d==260&&(m.ctrl&0x18)) mapScanline(); } }
  m.dot++; if(m.dot>340||(s==261&&d==339&&m.odd&&on)){ m.dot=0; m.scan++; if(m.scan>261){ m.scan=0; m.odd=!m.odd; } }
}
/* fast-forward: within one CPU instruction's batch of dots nothing outside the PPU can change, so jump straight to the next dot where ppuDot does anything */
static int nextEvent(void){ int s=m.scan, d=m.dot, on=(m.mask&0x18)!=0, best=340;
  #define C(x) { int _x=(x); if(_x>=d&&_x<best) best=_x; }
  if(s<240){ C(1) if(m.hitDot>=0) C(m.hitDot) if(on){ C(256) C(257) C(260) } }
  else if(s==241){ C(1) }
  else if(s==261){ C(1) if(on){ C(256) C(257) C(260) if(d<=304) C(d<280?280:d) C(339) } }
  #undef C
  return best; }
static void ppuRun(int n){ while(n>0){ int e=nextEvent(), skip=e-m.dot; if(skip>=n){ m.dot+=n; return; } m.dot+=skip; n-=skip; ppuDot(); n--; } }
/* v3.5 SPIN-LOOP SKIP (the same rule as core.js's dynarec): "JMP to itself", or one pure read of RAM (LDA/LDX/LDY/BIT/CMP/CPX/CPY,
   zero page or absolute below $2000 or in save RAM) then a branch back. Each pass changes nothing, so after one real pass skip ahead to
   just short of the next thing the CPU could notice: vertical blank, and with interrupts on, MMC3's scanline clock or the sound chip. */
int SPIN=1, SPIN_EXTRA=0;
static int spinLen(int pc,int *rlen){ if(pc<0x8000) return 0; int op=rd(pc);
  if(op==0x4C){ int w=rd(pc+1)|(rd(pc+2)<<8); *rlen=3; return w==pc?1:0; }
  int L=0, ok=0;
  switch(op){ case 0xA5: case 0xA6: case 0xA4: case 0x24: case 0xC5: case 0xE4: case 0xC4: L=2; ok=1; break;
    case 0xAD: case 0xAE: case 0xAC: case 0x2C: case 0xCD: case 0xEC: case 0xCC: { int w=rd(pc+1)|(rd(pc+2)<<8); L=3; ok=(w<0x2000)||(w>=0x6000&&w<0x8000); break; }
    default: return 0; }
  if(!ok) return 0; int b=rd(pc+L); if((b&0x1f)!=0x10) return 0;
  int o=rd(pc+L+1), t=(pc+L+2+(o<0x80?o:o-256))&0xffff; *rlen=L; return t==pc?2:0; }
static int spinDist(int s1,int d1){ int ds=s1-m.scan; if(ds<0||(ds==0&&d1<m.dot)) ds+=262; return ds*341+(d1-m.dot); }
static int spinPasses(int it){ if(!SPIN||it<=0||m.d.rem) return 0; int on=(m.mask&0x18)!=0; int D=spinDist(241,1);
  if(!(m.P&4)){ if(apuIrq()||(m.amode==0&&!m.irqInhibit)||m.d.irqEn) return 0;
    if(on&&(m.ctrl&0x18)&&MAPPER==4){ for(int k=0;k<263;k++){ int ss=(m.scan+(m.dot>260?1:0)+k)%262; if(ss<240||ss==261){ int x=spinDist(ss,260); if(x<D) D=x; break; } } } }
  int N=(D-12)/(it*3); if(N>0&&SPIN_EXTRA) N+=(SPIN_EXTRA+it*3-1)/(it*3); return N>0?N:0; }   /* SPIN_EXTRA: for the known-bad test only (0 always) */
int SPUN=0; int spun(void){ return SPUN; }
int run_frame(void){ int f=m.frames, guard=0, spinPC=-1, spinKind=0, spinL=0, passStart=0;
  while(m.frames==f&&guard++<200000){ int pc=m.PC;
    int c=step(); m.cyc+=c; catchUp(m.cyc); ppuRun(c*3);
    if(!SPIN) continue;
    /* a pass just ended: the instruction run was the loop's last one and it went back to the start */
    if(spinPC>=0&&m.PC==spinPC&&((spinKind==1&&pc==spinPC)||(spinKind==2&&pc==spinPC+spinL))){
      if(m.frames==f&&!m.nmiPend&&m.stall<=0&&((m.P&4)||!irqLine())){ int it=m.cyc-passStart, N=spinPasses(it); if(N>0){ m.cyc+=N*it; catchUp(m.cyc); ppuRun(N*it*3); SPUN+=N; } }
      passStart=m.cyc; continue; }
    if(spinPC>=0&&spinKind==2&&pc==spinPC&&m.PC==spinPC+spinL) continue;   /* mid-pass */
    spinPC=-1;
    /* only a short jump or branch back (0 to 8 bytes) can start one: look for a spin there (one ROM read, rarely) */
    if(m.PC<=pc&&m.PC+8>=pc){ int rl=0, k=spinLen(m.PC,&rl); if(k){ spinPC=m.PC; spinKind=k; spinL=rl; passStart=m.cyc; } } }
  return m.frames!=f; }
void run_pattern(const u8 *pat,int len,int frames){ for(int t=0;t<frames;t++){ m.pads0=pat[t%len]; run_frame(); } }
static u8 patbuf[4096]; u8 *pat_ptr(void){ return patbuf; }
void rollout(int len,int frames){ run_pattern(patbuf,len,frames); }

// opcode table, filled by the glue from the same text table core.js uses (one source of truth)
void set_op(int op,int name,int mode,int cyc){ OPN[op]=(u8)name; OPM[op]=(u8)mode; OPC[op]=(u8)cyc; }
void clear_ops(void){ for(int i=0;i<256;i++){ OPN[i]=NONE; OPM[i]=0; OPC[i]=2; } }
