// t_reason (v3.7): REASON13, Jane's reasoning skill built on the user's ±13 tensor. Rooms get letters a..z, doorways are facts at addresses
// (from,to) on a 26x26 sheet, and questions are answered by composing the sheet with itself.
//   1  composition is right: reach() agrees with a plain breadth-first search on 400 random room graphs (2..26 rooms)
//   2  the seal is the tensor's bilinear form v'Fw, computed two ways
//   3  every conclusion she writes in the ±13 code decodes back to the same words
//   4  on the test cartridge (intro, title, map, level) she names its rooms from her own map and reasons from where she was switched on
// Known-bad: delete one door on a two-door route; the answer MUST change (silence would mean she isn't reading the sheet).
// Disclosed limit: the seal is a checksum, not a fingerprint; two different sheets with the same seal are searched for and reported.
const fs=require('fs'), path=require('path'), cp=require('child_process'), os=require('os');
const core=require('../src/core.js'), {makeWNES}=require('../src/wnes.js'), {Navigator,Reason13,T13,N13,Witness}=require('../src/nav.js');
global.atob=global.atob||(s=>Buffer.from(s,'base64').toString('binary')); eval(fs.readFileSync(path.join(__dirname,'../src/wasm_adapter.js'),'utf8')+';global.WasmNES=WasmNES;');
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function bfs(F,n,x,y){ if(x===y) return 0; const d=new Array(n).fill(-1); d[x]=0; const q=[x]; for(let i=0;i<q.length;i++){ const u=q[i]; for(let j=0;j<n;j++) if(F[u][j]&&d[j]<0){ d[j]=d[u]+1; q.push(j); } } return d[y]; }
(async()=>{ const r=rng(7); let bad=0, asks=0, sealBad=0;
  for(let g=0;g<400;g++){ const n=2+Math.floor(r()*25), R=new Reason13(); for(let i=0;i<n;i++) R.letter('room'+i); const p=r()*.25;
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) if(i!==j&&r()<p) R.fact(i,j);
    for(let q=0;q<6;q++){ const x=Math.floor(r()*n), y=Math.floor(r()*n); asks++; if(R.reach(x,y)!==bfs(R.F,n,x,y)) bad++; }
    let s=0; for(let i=0;i<26;i++){ let row=0; for(let j=0;j<26;j++) row+=R.F[i][j]*T13.w[j]; s+=T13.v[i]*row; } if(Math.round(s*1e4)!==R.seal()) sealBad++; }
  chk(`composition (sheet x sheet x ...) agrees with breadth-first search on ${asks-bad}/${asks} questions over 400 random graphs`, bad===0);
  chk(`seal = v'Fw two ways on 400 sheets: ${400-sealBad}/400 agree`, sealBad===0);
  { const R=new Reason13(); ['s','t','u'].forEach(x=>R.letter(x)); R.fact(0,1); R.fact(1,2); const before=R.ask('ac').k; R.F[1][2]=0; const after=R.ask('ac').k;
    chk(`known-bad: a reaches c in ${before} doors; delete the b->c door and the answer becomes ${after} (must change)`, before===2&&after===-1); }
  { const seen=new Map(); let pair=null; const r2=rng(3); for(let t=0;t<20000&&!pair;t++){ const R=new Reason13(); for(let i=0;i<4;i++) R.letter('r'+i); const k=[]; for(let i=0;i<4;i++) for(let j=0;j<4;j++) if(i!==j&&r2()<.4){ R.fact(i,j); k.push(i+''+j); }
      const key=k.join(','), s=R.seal(); if(seen.has(s)&&seen.get(s)!==key) pair=[seen.get(s),key,s]; else seen.set(s,key); }
    console.log('  disclosed: two different 4-room sheets with the same seal '+(pair?`[${pair[0]}] and [${pair[1]}] both seal ${pair[2]}`:'not found')+' (the seal is a checksum, not a fingerprint)'); }
  // v3.8 RECOMMEND
  { const R=new Reason13(); 'abcdefghij'.split('').forEach(x=>R.letter(x)); [[0,1],[1,2],[2,3],[3,4],[4,5],[4,6]].forEach(([a,b])=>R.witness('abcdefghij'[a],'abcdefghij'[b],false));
    const K=R.recommend(0); console.log('  the user\'s run (rebuilt):'); K.forEach(r=>console.log('    '+r.kind.padEnd(8)+r.text+'  '+r.why.join(' ')));
    chk('on the user\'s run she recommends the 3 islands h i j first, then skipping the 6-room intro with START in a', K.slice(0,3).every(r=>r.kind==='ISLAND')&&K.slice(0,3).map(r=>r.room).join()==='7,8,9'&&K[3]&&K[3].kind==='INTRO'&&K[3].room===0);
    const R2=new Reason13(); ['a','b','c'].forEach(x=>R2.letter(x)); R2.witness('a','b',true); R2.witness('b','c',true);
    const K2=R2.recommend(0); console.log('  pressed doors a>b>c:'); K2.forEach(r=>console.log('    '+r.kind.padEnd(8)+r.text+'  '+r.why.join(' ')));
    chk('a one-way pressed route gets SAVE-BEFORE for each door and REFLEX to the newest room c, citing addresses', K2.filter(r=>r.kind==='ONEWAY').length===2&&K2.some(r=>r.kind==='REFLEX'&&r.room===2)&&K2.find(r=>r.kind==='ONEWAY').why.length===1);
    const R3=new Reason13(); ['a','b','c'].forEach(x=>R3.letter(x)); for(const [x,y] of [['a','b'],['b','a'],['b','c'],['c','b']]) R3.witness(x,y,true); R3.untried=new Array(26).fill(0);
    const K3=R3.recommend(0); console.log('  known-bad (all open both ways, nothing untried): '+K3.map(r=>r.kind+' '+r.text).join(' | '));
    chk('known-bad for silence: a sheet with nothing open must not invent islands, one-way doors or intros (only REFLEX/NONE may speak)', K3.every(r=>r.kind==='NONE'||r.kind==='REFLEX'));
    chk('every recommendation round-trips through the ±13 code', [...K,...K2,...K3].every(r=>N13.dec(r.code)===r.text)); }
  // on the cartridge
  const ROM=path.join(os.tmpdir(),'jane_reason.nes'); cp.execFileSync('python3',[path.join(__dirname,'make_world.py'),ROM,'--alive','--intro','--walker']);
  const rom=fs.readFileSync(ROM), wasm=fs.readFileSync(path.join(__dirname,'../src/nes.wasm'));
  const real=new core.NES(rom); real.apu.synth=false; const sim=new WasmNES(await makeWNES(wasm,rom,core)); sim.load(real.save());
  const nav=new Navigator(sim,{rng:rng(1),eye:'view'}); nav.see(real.save(),real.frame,real.ram); let frames=0;
  while(frames<40000&&!real.ram[8]){ frames+=nav.imagine(800); let walk=0; while(walk<800&&!real.ram[8]){ const p=nav.route(); if(!p) break; for(const st of p){ const f=nav.act(real,st.a); walk+=f; frames+=f; const g=nav.see(real.save(),real.frame,real.ram); const r=nav.landed(st,g); if(real.ram[8]) break; if(r==='miss') break; } } }   // the step into the level is seen and written down like any other
  const R=new Reason13(); R.fromMap(nav.map); const start=R.letter(Reason13.roomOf(nav.startKeyNow()));
  const rooms=[...R.name.entries()].map(([k,i])=>'abcdefghijklmnopqrstuvwxyz'[i]+'='+k); console.log('  rooms:',rooms.join('  '),'· facts',JSON.stringify(R.facts()),'· seal',R.seal());
  const C=R.conclude(start); C.forEach(c=>console.log('   JANE: '+c.text+'   ⇢ '+c.code));
  chk(`on the cartridge she named ${R.n()} rooms and ${R.facts().length} doors from her own map, starting in room ${'abcdefghijklmnopqrstuvwxyz'[start]}`, R.n()>=2&&R.facts().length>=1&&start===0);
  chk('every conclusion round-trips through the ±13 code', C.length>0&&C.every(c=>N13.dec(c.code)===c.text));
  const levelRoom=(()=>{ for(const c of nav.map.values()){ sim.load(c.s); if(sim.ram[8]) return R.letter(Reason13.roomOf(c.sig)); } return -1; })();
  const k=R.reach(start,levelRoom); chk(`she concludes the room the level is in (${'abcdefghijklmnopqrstuvwxyz'[levelRoom]}, truth read only here) is reachable from power-on: ${k} doors`, k>0);
  // v3.7.1 WITNESS: the real console from power-on, nobody touching it for 900 frames, then START pressed every 30 frames; room changes are
  // witnessed with whether a button was down. Known-bad: the same run with every change marked 'pressed' must report nothing moving by itself.
  { const n2=new core.NES(rom); n2.apu.synth=false; const nv=new Navigator(sim,{rng:rng(2),eye:'view'}); nv.see(n2.save(),n2.frame,n2.ram);
    const W=[], wt=new Witness(3,30); for(let f=0;f<2400;f++){ const pad=(f>=900&&f<904)||(f>=1500&&f<1504)?0x08:0; if(pad) wt.press(f); n2.pads[0]=pad; n2.runFrame();
      if(f%15===0){ const w=wt.step(Reason13.roomOf(nav.look(n2)),f); if(w) W.push([...w,f]); } }
    const R2=new Reason13(); for(const [x,y,p] of W) R2.witness(x,y,p); const C2=R2.conclude(0).map(c=>c.text);
    console.log('  witnessed:',W.map(w=>(w[2]?'PRESS ':'self ')+'f'+w[3]).join(' · ')); C2.forEach(t=>console.log('   JANE: '+t));
    const selfLine=C2.find(t=>t.startsWith('the game moved me by itself')), early=W.filter(w=>w[3]<900), late=W.filter(w=>w[3]>=900);
    chk(`settled room changes: ${W.length} in 2400 frames (with no learned noise mask the same run flickered 149 times); before any press ${early.length}, all called 'by itself'; ${late.length} credited to the two START presses`, W.length<20&&early.every(w=>!w[2])&&late.length>=1&&late.length<=2&&!!selfLine);
    const R3=new Reason13(); for(const [x,y] of W) R3.witness(x,y,true); chk('known-bad: the same run with every change marked pressed reports nothing moving by itself', !R3.conclude(0).some(c=>c.text.startsWith('the game moved')));
    { const w=new Witness(3,30); w.step('A',0); w.press(100); for(let f=105;f<=150;f+=15) w.press(f); let r=null; for(let f=105;f<=150&&!r;f+=15) r=w.step('B',f);
      chk('known-bad for the bug the page caught: pressed at 100, room changes at 105, presses keep coming; the change must still be credited to a press', r&&r[2]===true); }
    const R4=new Reason13(); R4.letter('p'); R4.letter('q'); R4.letter('lonely'); R4.fact(0,1); chk('a room seen with no door in or out is named as such: '+R4.conclude(0).map(c=>c.text).pop(), R4.conclude(0).some(c=>c.text==='i saw c but never a door in or out')); }
  { const R=new Reason13(); R.fromMap(nav.map); const st=R.letter(Reason13.roomOf(nav.startKeyNow())); const K=R.recommend(st);
    console.log('  on the cartridge:'); K.forEach(r=>console.log('    '+r.kind.padEnd(8)+r.text));
    chk('on the cartridge her top recommendation is to explore the room with the most untried presses: '+K[0].text, K[0].kind==='FRONTIER'&&R.untried[K[0].room]>0); }
  console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1); })();
