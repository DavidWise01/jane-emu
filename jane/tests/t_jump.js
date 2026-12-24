// t_jump (v4.1, the user: "jane is short jumping and cant get over a pipe because she is feathering the jump button and not long pressing").
// A tiny jump world (jump_world.js): a pipe only a LONG press of A clears (tap 17 px, press 33 px, long 48 px; the pipe is 40). She gets
// only the picture and the pad. Every act is a button AND a hold time, and she records what each one does in her lab book.
//   1  she gets over the pipe (truth here only: x > 140)
//   2  her lab book shows A long reaches TALLER than A tap: she measured the difference herself
//   3  known-bad: the same Jane allowed only taps (feathering: every act 2 frames) never gets over
const {SeeActReact,SAR_ACTS}=require('../src/sar.js'), {JumpWorld}=require('./jump_world.js');
const res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
function go(frames,o){ const w=new JumpWorld(), J=new SeeActReact(o); let over=-1; for(let f=0;f<frames;f++){ w.pads[0]=J.frame(w); w.runFrame(); if(over<0&&w.x>140) over=f; } return {J,over,w}; }
const F=30000, R=[1,2,3].map(s=>go(F,{seed:s})), T=[1,2,3].map(s=>go(F,{seed:s,acts:SAR_ACTS.filter(a=>a.hold===2||!a.pad),cortex:false,smooth:false}));
console.log(`  long presses allowed: over the pipe at frame ${R.map(r=>r.over).join(' / ')}`);
console.log(`  taps only (feathering): over the pipe at frame ${T.map(r=>r.over).join(' / ')}`);
const row=(J,n)=>J.labRows().find(r=>r.name===n)||{n:0,tall:0};
const J=R[0].J; console.log('  her lab book (seed 1), A rows:'); for(const n of ['A tap','A press','A long','RIGHT+A tap','RIGHT+A long']){ const r=row(J,n); console.log(`    ${n.padEnd(14)} tried ${String(r.n).padStart(4)} · change reached ${r.tall.toFixed(1)} squares tall`); }
chk(`with long presses she gets over the pipe in all 3 runs (frames ${R.map(r=>r.over).join(', ')})`, R.every(r=>r.over>=0));
chk(`her lab book: A long reaches ${row(J,'A long').tall.toFixed(1)} squares tall, A tap ${row(J,'A tap').tall.toFixed(1)}`, row(J,'A long').tall>row(J,'A tap').tall+1);
chk(`known-bad: feathering (taps only) never gets over in ${F} frames, 3 runs`, T.every(r=>r.over<0));
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
