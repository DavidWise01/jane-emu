// Jane on Punch-Out from the same fight state: discover, then compare plan / random / wait / blind plan on the same goals.
const fs=require('fs'); const {NES}=require('../src/core.js'); const {Jane}=require('../src/jane.js');
const S=JSON.parse(fs.readFileSync(process.argv[4]||'/tmp/po_live.json')); const rom=fs.readFileSync(process.argv[2]||'/tmp/roms/punchout_e.nes');
const fresh=()=>{ const n=new NES(rom); n.load(S); return n; };
const d=new Jane(fresh()); const t0=Date.now(); const goals=d.discover(); console.log('ground truth used ONLY here, never by Jane: $398 Joe health, $3b1 punches landed, $347 Mac hearts');
console.log('discover ('+((Date.now()-t0)/1000).toFixed(1)+' s):',JSON.stringify(Object.fromEntries(Object.entries(goals).map(([k,v])=>[k,v.map(b=>'$'+b.toString(16).padStart(3,'0'))]))));
const kb=new Jane(fresh(),{policies:[{name:'wait',pat:[0]},{name:'wait2',pat:[0]}]}); const g2=kb.discover(); console.log('KNOWN-BAD (every move is "wait"): goals found',Object.values(g2).flat().length);
const FR=+(process.argv[3]||1200), res={};
for(const [mode,blind] of [['plan',false],['random',false],['wait',false],['plan',true]]){ const n=fresh(), j=new Jane(n,{mode,blind}); j.goals=goals; const r0=n.ram.slice(); const t=Date.now();
  for(let f=0;f<FR;f++){ j.step(); n.runFrame(); } const key=mode+(blind?' (blind)':''); res[key]={joeHealthLost:r0[0x398]-n.ram[0x398], punchesLanded:n.ram[0x3b1]-r0[0x3b1], hearts:n.ram[0x347], think:j.thinkFrames, s:((Date.now()-t)/1000).toFixed(1), agree:j.cubit?j.cubit.agreement().toFixed(2):'-'};
  console.log(key.padEnd(14),JSON.stringify(res[key])); }
