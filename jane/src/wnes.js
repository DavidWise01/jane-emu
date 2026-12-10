// glue: the WASM core behind a small JS face, in its own scope so its names never collide with the JS core's
const {makeWNES,WNES}=(()=>{ 'use strict';
// glue: the WASM core behind a small JS face. load(jsState) copies a JS save state in; save/load slots rewind inside WASM.
const NAMES='BRK ORA ASL PHP BPL CLC JSR AND BIT ROL PLP BMI SEC RTI EOR LSR PHA JMP BVC CLI RTS ADC ROR PLA BVS SEI STA STY STX DEY TXA BCC TYA TXS LDY LDA LDX TAY TAX BCS CLV TSX CPY CMP DEC INY DEX BNE CLD CPX SBC INC INX NOP BEQ SED LAX SAX DCP ISB SLO RLA SRE RRA ANC ALR ARR AXS LAS XAA LXA SHY SHX AHX TAS'.split(' ');
const MODES='imp acc imm zp zpx zpy abs abx aby ind izx izy rel'.split(' ');
const MIR={horizontal:0,vertical:1,four:2,single0:3,single1:4};
const ARR_END=2048+4096+32+256+8192+8192;           // 22816: ints start here
const I={A:0,X:1,Y:2,S:3,P:4,PC:5,cyc:6,nmiPend:7,stall:8, ctrl:9,mask:10,status:11,oamAddr:12,v:13,t:14,fx:15,w:16,buf:17,scan:18,dot:19,odd:20,hitDot:21,frames:22, mirror:23,irq:24,mp:25};
const MR_BYTE=ARR_END+4*41, AFTER_MR=(MR_BYTE+8-ARR_END)/4;   // pads0.. follow the 8 mR bytes
const PULSE='i en len halt cv vol duty seq timer per start dec div sw swEn swP swNeg swSh swDiv swRel'.split(' '), TRI='en len halt lin linLoad linRel timer per seq'.split(' '),
      NOI='en len halt cv vol start dec div timer per mode sr'.split(' '), DMC='en irqEn loop rate timer out addr0 len0 addr rem buf empty shift bits silent irq'.split(' ');
class WNES{
  constructor(instance,rom,core){ const x=this.x=instance.exports; this.mem=()=>new Uint8Array(x.memory.buffer);
    const cart=core.parseINES(rom); this.cart=cart;
    this.mem().set(cart.prg,x.prg_ptr()); if(!cart.chrRam) this.mem().set(cart.chr,x.chr_ptr());
    x.cart(cart.prg.length,cart.chr.length,cart.chrRam?1:0,cart.mapper,MIR[cart.mirror]);
    x.clear_ops(); for(let op=0;op<256;op++) if(core.OPS[op]) x.set_op(op,NAMES.indexOf(core.OPNAME[op]),MODES.indexOf(core.OPS[op][1]),core.OPS[op][2]);
    this.base=x.m_ptr(); if(x.m_size()!==ARR_END+4*AFTER_MR+4*(5+40+9+12+16+7+4)) throw Error('struct layout mismatch: '+x.m_size()); }
  get ram(){ return this.mem().subarray(this.base,this.base+2048); }
  get frame(){ return this.mem().subarray(this.x.frame_ptr(),this.x.frame_ptr()+61440); }
  get frames(){ return this.ints()[I.frames]; }
  ints(){ return new Int32Array(this.x.memory.buffer,this.base+ARR_END,(this.x.m_size()-ARR_END)/4); }
  load(s){ const b=this.mem(), o=this.base; b.set(s.ram,o); b.set(s.vram,o+2048); b.set(s.pal,o+6144); b.set(s.oam,o+6176); b.set(s.prgRam,o+6432); if(s.chr&&this.cart.chrRam) b.set(s.chr,o+14624);
    const v=this.ints(); v.fill(0); ['A','X','Y','S','P','PC','cyc','nmiPend','stall'].forEach((k,i)=>v[I[k]]=+s.cpu[i]);
    ['ctrl','mask','status','oamAddr','v','t','fx','w','buf','scan','dot','odd','hitDot','frames'].forEach((k,i)=>v[I[k]]=+s.ppu[i]);
    const ms=s.map||{}, id=this.cart.mapper; v[I.irq]=s.irq?1:0;
    let mir=MIR[this.cart.mirror]; if(ms.mirror) mir=MIR[ms.mirror];
    const mp=a=>a.forEach((x,i)=>v[I.mp+i]=+x);
    if(id===2) mp([ms.bank]); else if(id===3) mp([ms.cb]); else if(id===1){ mp([ms.sh,ms.ctrl,ms.c0,ms.c1,ms.pb]); mir=[3,4,1,0][ms.ctrl&3]; }
    else if(id===4){ mp([ms.sel,ms.latch,ms.cnt,ms.en?1:0,ms.reload?1:0]); b.set(ms.R,o+MR_BYTE); } else if(id===9) mp([ms.pb,ms.c0fd,ms.c0fe,ms.c1fd,ms.c1fe,ms.l0,ms.l1]);
    v[I.mirror]=mir;
    let k=AFTER_MR; v[k++]=s.pads[0]|0; v[k++]=s.pads[1]|0; v[k++]=s.shift[0]|0; v[k++]=s.shift[1]|0; v[k++]=s.strobe|0;
    const a=s.apu; for(const p of a.p) for(const f of PULSE) v[k++]=+p[f]; for(const f of TRI) v[k++]=+a.t[f]; for(const f of NOI) v[k++]=+a.n[f]; for(const f of DMC) v[k++]=+a.d[f];
    for(const f of ['mode','irqInhibit','frameIrq','fc','cyc','pend','pendVal']) v[k++]=+a[f]; }
  setPad(p){ this.x.set_pad(p); } runFrame(){ return this.x.run_frame(); }
  saveSlot(i){ this.x.save_slot(i); } loadSlot(i){ this.x.load_slot(i); }
  rollout(pat,frames){ this.mem().set(pat,this.x.pat_ptr()); this.x.rollout(pat.length,frames); }
}
async function makeWNES(wasmBytes,rom,core){ const {instance}=await WebAssembly.instantiate(wasmBytes,{}); return new WNES(instance,rom,core); }
return {makeWNES,WNES};

})();
if(typeof module!=='undefined') module.exports={makeWNES,WNES};
