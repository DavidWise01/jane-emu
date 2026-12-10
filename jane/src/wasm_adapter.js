// the WASM core dressed as the JS one, for Jane's imagination in the worker: save/load/ram/pads[0]/runFrame
function b64bytes(s){ const b=atob(s), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
class WasmNES{ constructor(w){ this.w=w; const self=this; this.pads=[0,0]; Object.defineProperty(this.pads,'0',{get(){ return self._p||0; },set(v){ self._p=v; w.setPad(v); }}); }
  get ram(){ return this.w.ram; } get frame(){ return this.w.frame; } get frames(){ return this.w.frames; }
  save(){ const x=this.w.x, raw=this.w.mem().slice(x.m_ptr(),x.m_ptr()+x.m_size()); return {raw,ram:raw.subarray(0,2048)}; }   /* .ram: Jane's poke test reads a save's RAM */
  load(s){ if(s&&s.cpu) this.w.load(s); else this.w.mem().set(s.raw,this.w.x.m_ptr()); }
  runFrame(){ this.w.runFrame(); } }
