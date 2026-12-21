// t_jit (v3.5): the dynarec + event-driven picture chip must be the interpreter, exactly. The interpreter core as it was before v3.5
// (tests/ref/core_interp.js) and the new core run side by side with the same presses; EVERY frame the whole machine state (save():
// CPU, RAM, video memory, sprite table, palette, picture-chip registers, sound chip, mapper) and every pixel must be identical.
// ROMs: public test ROMs (NTR=/path/to/nes-test-roms: CPU, interrupts, sound, picture timing, MMC1, MMC3 IRQ timing) and the world carts.
// Known-bad: a compiler that forgets the page-crossing cycle must be caught, and so must a picture chip that skips one event.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const NEW=require('../src/core.js'), OLD=require('./ref/core_interp.js'), NTR=process.env.NTR||'/tmp/ntr', FR=+(process.argv[2]||600);
const worlds=[['world plain',[]],['world alive+intro+walker',['--alive','--intro','--walker']]].map(([n,a])=>{ const f=path.join(os.tmpdir(),'jit_'+n.replace(/\W/g,'_')+'.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),f,...a]); return [n,f]; });
const pub=['instr_test-v5/official_only.nes','cpu_interrupts_v2/cpu_interrupts.nes','apu_test/apu_test.nes','blargg_ppu_tests_2005.09.15b/vram_access.nes','mmc3_test_2/rom_singles/4-scanline_timing.nes','ppu_vbl_nmi/ppu_vbl_nmi.nes','sprite_hit_tests_2005.10.05/01.basics.nes','MMC1_A12/mmc1_a12.nes','mmc3_test_2/rom_singles/1-clocking.nes'].map(r=>[r,path.join(NTR,r)]).filter(([,f])=>fs.existsSync(f));
const J=o=>JSON.stringify(o,(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
function same(a,b){ const fa=a.frame, fb=b.frame; for(let i=0;i<fa.length;i++) if(fa[i]!==fb[i]) return 'pixel '+i; const sa=J(a.save()), sb=J(b.save()); if(sa!==sb){ let i=0; while(sa[i]===sb[i]) i++; return 'state near: '+sa.slice(Math.max(0,i-40),i+20); } return null; }
function run(file,frames,sabotage){ const rom=fs.readFileSync(file), a=new OLD.NES(rom), b=new NEW.NES(rom); a.apu.synth=false; b.apu.synth=false; if(sabotage) sabotage(b); let seed=7;
  for(let f=0;f<frames;f++){ if(f%8===0){ seed=(seed*1103515245+12345)&0x7fffffff; } const pad=f<60?0:[0,1,8,16,32,64,128,2,0][seed%9]; a.pads[0]=pad; b.pads[0]=pad;
    a.runFrame(); b.runFrame(); const d=same(a,b); if(d) return {ok:false,f,d}; }
  return {ok:true,compiled:b.jitStats.compiled,ran:b.jitStats.ran}; }
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
for(const [n,f] of [...worlds,...pub]){ const r=run(f,FR); chk(`${n}: identical for ${FR} frames${r.ok?` (${r.compiled} blocks compiled, ${r.ran} block runs)`:` - FIRST DIFFERENCE frame ${r.f}: ${r.d}`}`, r.ok); }
// known-bads
// known-bad 1, the compiled path only: a block that loses one CPU cycle on every 1000th run (the interpreter path is untouched)
const bad1=run(worlds[1][1],FR,b=>{ let k=0; b.block=function(pc){ const fn=NEW.NES.prototype.block.call(this,pc); if(!fn) return fn; return (c,f)=>{ const r=fn(c,f); if(++k%1000===0) c.cyc-=1; return r; }; }; });
chk(`known-bad: compiled blocks that lose one cycle every 1000th run are caught (${bad1.ok?'NOT caught':'frame '+bad1.f+': '+bad1.d.slice(0,60)})`, !bad1.ok);
const bad2=run(worlds[1][1],FR,b=>{ const ne=b.nextEvent.bind(b); b.nextEvent=function(){ const e=ne(); return (this.scan===100&&e===1)?2:e; }; });
chk(`known-bad: a picture chip that skips one event (drawing scanline 100) is caught (${bad2.ok?'NOT caught':'frame '+bad2.f+': '+bad2.d.slice(0,60)})`, !bad2.ok);
// known-bad 3: spin-loop skipping that runs 500 dots too far (past the start of vertical blank) must be caught
const bad3=run(worlds[0][1],FR,b=>{ const sp=b.spinPasses.bind(b); b.spinPasses=function(it){ const N=sp(it); return N>0?N+Math.ceil(500/(it*3)):0; }; });
chk(`known-bad: skipping a spin loop 500 dots too far is caught (${bad3.ok?'NOT caught':'frame '+bad3.f+': '+bad3.d.slice(0,60)})`, !bad3.ok);
// the WASM core (Jane's imagining consoles) with its spin-loop skip: from the same power-on moment, RAM, every pixel and the CPU
// (registers and cycle count; a first version compared only RAM and pixels and missed a planted 500-dot overshoot) must
// match the old interpreter frame by frame. Known-bad: its skip allowed 500 dots too far (written into its memory) must be caught.
(async()=>{ const {makeWNES}=require('../src/wnes.js'); global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary')); eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
  const wbytes=fs.readFileSync(path.join(__dirname,'../src/nes.wasm'));
  const wrun=async(file,frames,extra)=>{ const rom=fs.readFileSync(file), a=new OLD.NES(rom); a.apu.synth=false; const w=new WasmNES(await makeWNES(wbytes,rom,NEW)); w.load(a.save()); if(extra) new DataView(w.w.mem().buffer).setInt32(w.w.x.SPIN_EXTRA.value,extra,true); let seed=7;
    for(let f=0;f<frames;f++){ if(f%8===0) seed=(seed*1103515245+12345)&0x7fffffff; const pad=f<60?0:[0,1,8,16,32,64,128,2,0][seed%9]; a.pads[0]=pad; w.pads[0]=pad; a.runFrame(); w.runFrame();
      for(let i=0;i<2048;i++) if(a.ram[i]!==w.ram[i]) return {ok:false,f,d:'ram $'+i.toString(16)}; for(let i=0;i<61440;i++) if(a.frame[i]!==w.frame[i]) return {ok:false,f,d:'pixel '+i};
      const v=w.w.ints(); for(const [k,i] of [['A',0],['X',1],['Y',2],['S',3],['P',4],['PC',5],['cyc',6]]) if(a[k]!==v[i]) return {ok:false,f,d:'CPU '+k+' '+a[k]+' vs '+v[i]}; }
    return {ok:true,spun:w.w.x.spun()}; };
  for(const [n,f] of [...worlds,...pub.slice(0,4)]){ const r=await wrun(f,FR); chk(`WASM ${n}: identical to the old interpreter for ${FR} frames${r.ok?` (${r.spun} spin passes skipped)`:' - FIRST DIFFERENCE frame '+r.f+': '+r.d}`, r.ok); }
  const kb=await wrun(worlds[0][1],FR,500); chk(`known-bad: the WASM spin skip running 500 dots too far is caught (${kb.ok?'NOT caught':'frame '+kb.f+': '+kb.d})`, !kb.ok);
  console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();

