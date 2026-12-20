// t_trio: three agents on one map, each checking the one before it, on the countdown a -6 · b -4 · c -2 · d 0.
// Game: tests/make_maze.py. The TEST reads RAM ($00 x, $01 y) as ground truth; the agents never do. Same total emulated frames for every agent.
//   NAV         one agent, no checking (v2.1)
//   TRIO        three agents, every map entry re-pressed by the next agent before it is kept
//   NAV-LIAR    one agent that writes down the wrong button                          (known-bad: real steps miss)
//   TRIO-LIAR   the middle agent writes down the wrong button; the agent after it checks (its claims must be refused, steps must still land)
// usage: node t_trio.js [seeds=3] [total=36000] [budget=800]
const fs=require('fs'), path=require('path'), cp=require('child_process');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,Trio,navSee,TRIO_COUNTDOWN}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary'));
eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
const ROM=path.join(require('os').tmpdir(),'jane_maze.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_maze.py'),ROM]);
const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm'));
const SEEDS=+(process.argv[2]||3), TOTAL=+(process.argv[3]||36000), BUDGET=+(process.argv[4]||800), R=8;
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
async function wnes(){ return new WasmNES(await makeWNES(wasm,rom,core)); }
async function run(kind,seed){
  const r=rng(seed), S={pos:new Set(),frames:0,landed:0,missed:0};
  const real=new core.NES(rom); real.apu.synth=false; for(let i=0;i<10;i++) real.runFrame();
  const nav=kind.startsWith('TRIO') ? new Trio([await wnes(),await wnes(),await wnes()],{rng:r,repeat:R,liar:kind==='TRIO-LIAR'?1:-1,names:['Jane','Toph','Patricia']})
                                    : new Navigator(await wnes(),{rng:r,repeat:R,liar:kind==='NAV-LIAR'});
  nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0;
  while(S.frames<TOTAL){
    S.frames+=nav.imagine(Math.min(BUDGET,TOTAL-S.frames));
    let walk=0;
    while(walk<BUDGET&&S.frames<TOTAL){ const path_=nav.route(); if(!path_) break;
      for(const st of path_){ if(S.frames>=TOTAL) break; real.pads[0]=st.a; for(let i=0;i<R;i++){ real.runFrame(); S.frames++; S.pos.add(real.ram[0]+','+real.ram[1]); } real.pads[0]=0; for(let i=0;i<nav.S;i++){ real.runFrame(); S.frames++; S.pos.add(real.ram[0]+','+real.ram[1]); } walk+=R+nav.S;
        const sig=nav.see(real.save(),real.frame,real.ram); S.frames+=nav.extra||0; if(sig===st.to) S.landed++; else { S.missed++; break; } } } }
  { const au=await wnes(); let edges=0, wrong=0;   // audit: re-press every map entry on a fresh console
    for(const c of nav.map.values()) for(const [a,to] of c.out){ edges++; au.load(c.s); au.pads[0]=a; for(let i=0;i<R;i++) au.runFrame(); au.pads[0]=0; for(let i=0;i<nav.S;i++) au.runFrame(); if(nav.look(au)!==to) wrong++; }
    S.audit={edges,wrong}; }
  if(nav.agents){ S.agents=nav.agents.map(a=>({name:a.name,made:a.made,ok:a.ok,bad:a.bad,checked:a.checked})); S.maxD=nav.maxD; S.seq=nav.agents.map(a=>a.trace); }
  return S; }
(async()=>{ const kinds=['NAV','TRIO','NAV-LIAR','TRIO-LIAR'], R_={}, t0=Date.now();
  for(const k of kinds){ R_[k]=[]; for(let s=1;s<=SEEDS;s++) R_[k].push(await run(k,s)); }
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length, sd=a=>{ const m=mean(a); return Math.sqrt(mean(a.map(x=>(x-m)**2))); };
  const row=k=>{ const P=R_[k].map(s=>s.pos.size); return {k,places:mean(P),sd:sd(P),min:Math.min(...P),landed:R_[k].reduce((x,s)=>x+s.landed,0),missed:R_[k].reduce((x,s)=>x+s.missed,0)}; };
  const T=kinds.map(row); for(const t of T) console.log(`${t.k.padEnd(10)} places ${t.places.toFixed(1).padStart(5)} ± ${t.sd.toFixed(1).padStart(4)} (min ${t.min})  steps as predicted ${t.landed}/${t.landed+t.missed}`);
  const sum=(k,i,f)=>R_[k].reduce((x,s)=>x+s.agents[i][f],0);
  for(const k of ['TRIO','TRIO-LIAR']) console.log(`${k.padEnd(10)} `+['Jane','Toph','Patricia'].map((n,i)=>`${n}: made ${sum(k,i,'made')}, kept ${sum(k,i,'ok')}, refused ${sum(k,i,'bad')}`).join(' · '));
  const res=[], chk=(n,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+n); };
  const [N,Tr,NL,TL]=T;
  const SQ=R_.TRIO[0].seq, lap='-6 -4 -2 0 -6 -4 -2 0 -6 -4 -2 0';
  chk(`countdown: every agent runs -6 -4 -2 0 in order, lap after lap (Jane ${SQ[0].slice(0,4).join(' ')} · Toph ${SQ[1].slice(0,4).join(' ')} · Patricia ${SQ[2].slice(0,4).join(' ')})`,
      SQ.every(q=>q.slice(0,12).join(' ')===lap));
  chk(`never two agents at d 0 on the same tick (max ${Math.max(...R_.TRIO.map(s=>s.maxD))})`, R_.TRIO.every(s=>s.maxD<=1));
  chk(`every agent's work is checked by another (checks made: ${[0,1,2].map(i=>sum('TRIO',i,'ok')+sum('TRIO',i,'bad')).join(', ')})`, [0,1,2].every(i=>sum('TRIO',i,'ok')+sum('TRIO',i,'bad')>0));
  { const bad=[0,1,2].reduce((x,i)=>x+sum('TRIO',i,'bad'),0), all=[0,1,2].reduce((x,i)=>x+sum('TRIO',i,'bad')+sum('TRIO',i,'ok'),0);
    chk(`honest trio refuses almost nothing (${bad} of ${all}; a refusal is a claim the next agent could not reproduce, and the audit below shows the map stays right)`, bad<=all*0.001); }
  chk(`TRIO steps land as predicted (${Tr.landed}/${Tr.landed+Tr.missed})`, Tr.missed===0&&Tr.landed>0);
  chk(`KNOWN-BAD one liar alone: real steps miss (${NL.missed} of ${NL.landed+NL.missed})`, NL.missed>0);
  const aud=k=>R_[k].reduce((x,s)=>[x[0]+s.audit.edges,x[1]+s.audit.wrong],[0,0]);
  chk(`liar inside the trio: Patricia refuses Toph's false claims (${sum('TRIO-LIAR',1,'bad')} refused; the ${sum('TRIO-LIAR',1,'ok')} kept name the wrong button but lead where they say)`, sum('TRIO-LIAR',1,'bad')>0&&[0,2].every(i=>sum('TRIO-LIAR',i,'bad')===0));
  chk(`audit, every map entry re-pressed on a fresh console: TRIO ${aud('TRIO')[1]} wrong of ${aud('TRIO')[0]}, TRIO-LIAR ${aud('TRIO-LIAR')[1]} of ${aud('TRIO-LIAR')[0]}`, aud('TRIO-LIAR')[1]===0&&aud('TRIO')[1]===0);
  console.log(`  FINDING  the single agent's own map (no liar, no checking): ${aud('NAV')[1]} wrong of ${aud('NAV')[0]} entries. It writes a press down from wherever it stands; the trio's check re-presses from the saved state, so it cannot.`);
  chk(`KNOWN-BAD audit catches the lone liar's map (${aud('NAV-LIAR')[1]} wrong of ${aud('NAV-LIAR')[0]})`, aud('NAV-LIAR')[1]>0);
  chk(`liar inside the trio: every real step still lands (${TL.landed}/${TL.landed+TL.missed})`, TL.missed===0&&TL.landed>0);
  console.log(`  TRIO vs NAV at the same frames: ${Tr.places.toFixed(1)} vs ${N.places.toFixed(1)} places (the checking costs frames)`);
  console.log(JSON.stringify({seeds:SEEDS,total:TOTAL,budget:BUDGET,sec:Math.round((Date.now()-t0)/1000),rows:T}));
  console.log(`  ${res.filter(x=>x).length} LIT / ${res.filter(x=>!x).length} DEAD`); process.exit(res.every(x=>x)?0:1); })();
