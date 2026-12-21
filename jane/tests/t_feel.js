// t_feel (v3.1): do Jane's feelers {{x(),y(),`z`()}} tell the truth? On the SMB3-like world cartridge (intro, title, moving map),
// a Navigator explores; at each map place she stands on, her feelers fire. The cartridge's RAM is the ground truth, read only here:
//   x() orange: LEFT/RIGHT reach is "open" exactly when the player's x in RAM ($00) changed; its far end lies to the correct side.
//   y() green:  UP/DOWN reach is open exactly when the player's y in RAM ($01) changed; its far end lies above or below.
//  `z`() blue:  at the level panel, A must feel like a doorway (it blacks out the screen and enters the level); START at the title too.
// Known-bad: feelers wired the wrong way round (x pressing UP/DOWN, y pressing LEFT/RIGHT) must FAIL the side check.
// usage: node t_feel.js [frames=20000]
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(os.tmpdir(),'jane_feel.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro']);
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm')), TOTAL=+(process.argv[2]||20000);
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
async function run(swap){ const real=new core.NES(rom); real.apu.synth=false; const sim=await new WasmNES(await makeWNES(wasm,rom,core)), truth=new WasmNES(await makeWNES(wasm,rom,core));
  const nav=new Navigator(sim,{rng:rng(7),eye:'screen'}); if(swap) nav.feelSet={x:[16,32],y:[64,128],z:[1,2,8,4]};
  const S={open:0,openOK:0,side:0,sideOK:0,doorA:null,doorStart:null,introStart:false,feels:0,places:new Set()};
  let lastFelt=null; const audit=()=>{ const F=nav.feelers; if(!F||F===lastFelt) return; lastFelt=F; S.feels++; const c=nav.map.get(F.at); if(!c||!c.s) return;
    truth.load(c.s); const stage=truth.ram[0x10]; if(process.env.DEBUG&&stage<2) console.log('feel at stage',stage,JSON.stringify(F.z.map(z=>[z.a,+z.frac.toFixed(2),z.door])));
    if(stage>=2){ S.places.add(truth.ram[0]+','+truth.ram[1]);
      for(const k of ['x','y']) for(const r of F[k]){ truth.load(c.s); const x0=truth.ram[0], y0=truth.ram[1]; nav.act(truth,r.a); const dx=truth.ram[0]-x0, dy=truth.ram[1]-y0, ramMoved=(k==='x'?dx:dy)!==0, anyMoved=dx!==0||dy!==0;
        S.open++; if(r.moved===ramMoved) S.openOK++;
        if(r.ex!=null&&F.self&&anyMoved){ S.side++; const v=k==='x'?r.ex-F.self.x:r.ey-F.self.y, want=k==='x'?dx:dy, other=k==='x'?Math.abs(r.ey-F.self.y):Math.abs(r.ex-F.self.x);
          if(Math.sign(v)===Math.sign(want)&&Math.abs(v)>other) S.sideOK++; } }
      if(truth.ram[0]===M_LX&&truth.ram[1]===M_LY){ const z=F.z.find(r=>r.a===1); if(z) S.doorA=z.door; } }
    if(stage===1){ const z=F.z.find(r=>r.a===8); if(z&&S.doorStart==null) S.doorStart=z.frac; }
    if(stage===0){ const z=F.z.find(r=>r.a===8); if(z&&z.moved) S.introStart=S.introStart||z.door; } };
  { const f=nav.feel.bind(nav); nav.feel=()=>{ const r=f(); audit(); return r; }; }   // audit every feel, wherever it fires
  let frames=0; nav.see(real.save(),real.frame,real.ram);
  while(frames<TOTAL&&!real.ram[8]){ frames+=nav.imagine(800); audit(); let walk=0;
    while(walk<800&&frames<TOTAL&&!real.ram[8]){ const p=nav.route(); if(!p) break; for(const st of p){ const f=nav.act(real,st.a); frames+=f; walk+=f; if(real.ram[8]) break; const g=nav.see(real.save(),real.frame,real.ram); const r=nav.landed(st,g); if(!nav.felt.has(nav.here)&&nav.map.get(nav.here)&&nav.map.get(nav.here).s){ nav.feel(); } if(r==='miss') break; } } }   // the test feels at every place she arrives at, to audit as many as it can
  return {...S, places:S.places.size, entered:real.ram[8]?frames:-1, feelRefused:nav.feelRefused||0}; }
const M_LX=11, M_LY=3;   // the level panel (make_world.py)
(async()=>{ const t0=Date.now(), res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); };
  const good=await run(false), bad=await run(true); console.log(JSON.stringify({good,bad}));
  const pc=(a,b)=>b?(100*a/b).toFixed(1)+'%':'n/a';
  chk(`feelers fired at ${good.feels} places she stood on (${good.places} distinct map squares audited)`, good.feels>=10&&good.places>=8);
  chk(`x()/y() open-or-stub matches the cartridge's RAM: ${good.openOK}/${good.open} (${pc(good.openOK,good.open)}, need ≥95%)`, good.open>=40&&good.openOK/good.open>=.95);
  chk(`x() reaches across and y() reaches up/down, to the correct side: ${good.sideOK}/${good.side} (${pc(good.sideOK,good.side)}, need ≥90%)`, good.side>=20&&good.sideOK/good.side>=.9);
  chk(`\`z\`() at the intro: START felt as a way through (the screen holds still after it): ${good.introStart}`, good.introStart===true);
  chk(`\`z\`() on the level panel: A feels like a doorway (${good.doorA})`, good.doorA===true);
  chk(`known-bad, feelers wired the wrong way round: the side check FAILS (${bad.sideOK}/${bad.side}, ${pc(bad.sideOK,bad.side)})`, bad.side>=10&&bad.sideOK/bad.side<.5);
  console.log(JSON.stringify({sec:Math.round((Date.now()-t0)/1000)})); console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
