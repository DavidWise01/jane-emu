// wait mode, headless: plan (rollouts, rewound) then 16 real frames, repeat. Every move's buttons emptied. Log buttons on REAL frames only.
const fs=require('fs');const {NES}=require('/home/claude/jane-build/core.js');const {Jane}=require('/home/claude/jane-build/jane.js');
const n=new NES(fs.readFileSync('/tmp/roms/punchout_e.nes'));
const ring=()=>[20,60,128,200,236].every(x=>n.frame[205*256+x]===0x11);
function REAL(){ const s=n.save(); let ok=0; for(let i=0;i<130;i++){ n.pads[0]=i<10?8:0; n.runFrame(); if(i>=100&&ring()) ok++; } n.load(s); return ok>=25; }
const j=new Jane(n); j.goals=JSON.parse(fs.readFileSync('/tmp/goals.json')).goals; j.span=JSON.parse(fs.readFileSync('/tmp/goals.json')).span;
j.P=j.P.map(m=>({...m,pat:[0]}));
const realPads=new Set(); let real=0, verdict=[], checked=0;
const t0=Date.now();
while(real<60*120){
  j.planBegin(); while(!j.planWork(64)); j.cur=j.chosen;
  for(let k=0;k<16;k++){ n.pads[0]=j.padFor(j.cur,j.t); realPads.add(n.pads[0]); j.t++; n.runFrame(); real++;
    if(real%60===0&&ring()){ checked++; if(REAL()) verdict.push(Math.round(real/60)+'s REAL'); } } }
console.log('real frames',real,'buttons ever pressed on real frames:',[...realPads],'ring moments',checked,'REAL verdicts:',verdict.slice(0,8).join(', ')||'none','·',((Date.now()-t0)/1000).toFixed(0)+'s');
