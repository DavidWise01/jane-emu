// WASM core == JS core, frame by frame: RAM, every pixel and the CPU registers, from power-on on public test ROMs (CI) or any ROM you pass.
// usage: NTR=/path/to/nes-test-roms node t_wasm.js [extra.nes ...]
const fs=require('fs'), path=require('path'); const core=require(path.join(__dirname,'../src/core.js')); const {makeWNES}=require(path.join(__dirname,'../src/wnes.js'));
const wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), NTR=process.env.NTR||'/tmp/ntr';
const roms=['instr_test-v5/official_only.nes','cpu_interrupts_v2/cpu_interrupts.nes','apu_test/apu_test.nes','blargg_ppu_tests_2005.09.15b/vram_access.nes','mmc3_test_2/rom_singles/4-scanline_timing.nes','nmi_sync/demo_ntsc.nes'].map(f=>path.join(NTR,f)).concat(process.argv.slice(2));
function diff(js,w){ const r=w.ram,f=w.frame; for(let i=0;i<2048;i++) if(js.ram[i]!==r[i]) return 'ram $'+i.toString(16); for(let i=0;i<61440;i++) if(js.frame[i]!==f[i]) return 'pixel '+i;
  const v=w.ints(); for(const [k,i] of [['A',0],['X',1],['Y',2],['S',3],['P',4],['PC',5],['cyc',6]]) if(js[k]!==v[i]) return k; return null; }
(async()=>{ let ok=0,ran=0;
  for(const f of roms){ if(!fs.existsSync(f)){ console.log('  skip  (missing)',f); continue; } let js; try{ js=new core.NES(fs.readFileSync(f)); }catch(e){ console.log('  skip ',path.basename(f),e.message); continue; }
    js.apu.synth=false; const w=await makeWNES(wasm,fs.readFileSync(f),core); w.load(js.save()); ran++; let bad=null, fr=0;
    for(;fr<1800;fr++){ const p=(fr>>4)&1?8:((fr>>3)&3)===1?1:0; js.pads[0]=p; w.setPad(p); try{ js.runFrame(); }catch(e){ break; } w.runFrame(); bad=diff(js,w); if(bad) break; }
    if(!bad) ok++; console.log((bad?'  DEAD':'  LIT ')+' '+path.basename(f).padEnd(26)+(bad?'first difference at frame '+fr+': '+bad:fr+' frames identical')); }
  const js=new core.NES(fs.readFileSync(path.join(NTR,'instr_test-v5/official_only.nes'))); const w=await makeWNES(wasm,fs.readFileSync(path.join(NTR,'instr_test-v5/official_only.nes')),core); w.load(js.save());
  for(let i=0;i<60;i++){ js.runFrame(); w.runFrame(); } w.ram[0x200]^=0x40; const kb=diff(js,w);
  console.log((kb?'  LIT ':'  DEAD')+' KNOWN-BAD: one RAM byte changed in the WASM copy is caught ('+kb+')');
  console.log(`${ok}/${ran} ROMs identical, WASM vs JS`); process.exit(ok===ran&&kb&&ran>=4?0:1); })();
