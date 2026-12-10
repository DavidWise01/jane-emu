// old Jane vs new Jane, same live fight, same goals, 2 min of game time. Truth (test-only): Joe health $398, Mac hearts $347.
const fs=require('fs');const {NES}=require('../../src/core.js');const which0=process.argv[2]; const {Jane,POLICIES,BTN}=require(which0==='old'?'../../src/jane.js':'../../src/jane_playbook.js');   /* old Jane pinned to her saved copy */
const which=process.argv[2], MIN=+(process.argv[3]||2);
const hold=(b,on,off)=>[...Array(on).fill(b),...Array(off).fill(0)], gap=n=>Array(n).fill(0);
const FA=BTN.UP|BTN.A, FB=BTN.UP|BTN.B;
const COMBOS=[ // from the guides: dodge the punch, then counter while he's open; star uppercut on START; duck and counter
  {name:'dodge L + counter',pat:[...hold(BTN.LEFT,6,0),...gap(18),...hold(FA,8,4),...hold(FB,8,4),...hold(FA,8,4),...gap(4)]},
  {name:'dodge R + counter',pat:[...hold(BTN.RIGHT,6,0),...gap(18),...hold(FB,8,4),...hold(FA,8,4),...hold(FB,8,4),...gap(4)]},
  {name:'duck + counter',pat:[...hold(BTN.DOWN,4,4),...hold(BTN.DOWN,4,0),...gap(14),...hold(BTN.A,8,4),...hold(BTN.B,8,4),...hold(BTN.A,8,4)]},
  {name:'star uppercut',pat:[...hold(BTN.START,8,8)]}];
const n=new NES(fs.readFileSync('/tmp/roms/punchout_e.nes')); const S=JSON.parse(fs.readFileSync('/tmp/po_live.json')); for(const k of ['ram','vram','pal','oam','prgRam']) S[k]=Uint8Array.from(S[k]); n.load(S);
const OFF=+(process.argv[4]||0); for(let i=0;i<OFF;i++){ n.pads[0]=0; n.runFrame(); }
const G=JSON.parse(fs.readFileSync('/tmp/goals.json'));
const j=new Jane(n); j.goals=G.goals; j.span=G.span;
if(which==='old'){ j.H=32; } console.error(which,'moves',j.P.length,'H',j.H);   /* new Jane brings her own 13 moves and H=64 */
let cur=0,t0=0,busy=0, dmg=0, kd=0, zeroRun=0, tired=0, minHearts=99, picks={}; let prevJoe=n.ram[0x398];
const t=Date.now();
for(let f=0;f<MIN*3600;f++){
  if(f>=busy){ const Sx=n.save(), r0=n.ram.slice(); const sc=j.P.map((_,p)=>j.score(r0,j.rollout(Sx,p,j.H))); n.load(Sx);
    let b=0; for(let q=1;q<sc.length;q++) if(sc[q]>sc[b]) b=q; cur=b; t0=f; picks[j.P[b].name]=(picks[j.P[b].name]||0)+1;
    busy=f+(which==='new'?Math.max(16,j.P[b].pat.length):16); }
  n.pads[0]=j.P[cur].pat[(f-t0)%j.P[cur].pat.length]; n.runFrame();
  const joe=n.ram[0x398]; if(joe<prevJoe&&prevJoe-joe<60) dmg+=prevJoe-joe; prevJoe=joe;
  if(joe===0){ zeroRun++; if(zeroRun===48) kd++; } else zeroRun=0;
  const h=n.ram[0x347]; minHearts=Math.min(minHearts,h); if(h===0) tired++;
}
console.log(JSON.stringify({jane:which,minutes:MIN,damage_to_joe:dmg,knockdowns:kd,frames_tired:tired,min_hearts:minHearts,picks,wall_s:Math.round((Date.now()-t)/1000)}));
