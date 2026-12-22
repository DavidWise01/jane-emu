// Run with node jane/tests/t_second_cortex.js. No downloaded game or browser.
'use strict';
const {NES}=require('../src/core.js');
const {Mind,SecondCortex,Reach,memOf,MIND_NAMES}=require('../src/nav.js');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jane-cortex-'));
let rom;
try{
  const file=path.join(dir,'world.nes');
  require('node:child_process').execFileSync('python3',['-B',path.join(__dirname,'make_world.py'),file,'--alive','--intro','--walker']);
  rom=fs.readFileSync(file);
}finally{fs.rmSync(dir,{recursive:true,force:true});}

function play(mode){
  const real=new NES(rom),sim=new NES(rom);
  real.apu.synth=sim.apu.synth=false;
  const cortex=mode==='off'?null:new SecondCortex(mode);
  const mind=new Mind({sim,cortex}),reach=new Reach();
  reach.probe(sim,real.save(),8);
  mind.setHer(reach.who(memOf(real)));
  const pads=[];let firstLevel=null,revision=null;
  for(let f=0;f<2350;f++){
    const pad=mind.frame(real);
    if(mind.phase==='act'&&mind.af===1){
      const p=mind.cur;
      assert(p.out.includes(mind.choice));
      assert(!p.dropped.includes(pad));
      if(p.review&&p.review.impulse!==p.review.advice&&!revision){
        revision={f,pad,...p.review};
        assert.equal(MIND_NAMES[pad],p.review.hand);
        assert.equal(mind.plan.forChoice,mind.choice);
        assert.equal(mind.plan.state,mind.choice.end);
      }
    }
    pads.push(pad);real.pads[0]=pad;real.runFrame();
    if(firstLevel===null&&real.ram[8])firstLevel=f; // fixture truth only
  }
  assert.notEqual(firstLevel,null);
  if(cortex)assert.equal(cortex.history.length,54);
  console.log(mode,{firstLevel,decisions:mind.decisions,changes:cortex?.turns,revision,lesson:cortex?.lesson});
  return {pads,revision,cortex};
}
const guide=play('guide'),listen=play('listen'),off=play('off');
assert.deepEqual(listen.pads,off.pads);
assert.equal(listen.cortex.turns,0);
assert(guide.revision&&listen.revision);
const f=guide.revision.f;
assert.equal(f,listen.revision.f);
assert.deepEqual(guide.pads.slice(0,f),off.pads.slice(0,f));
assert.notEqual(guide.pads[f],off.pads[f]);
assert.equal(guide.revision.advice,listen.revision.advice);
assert.equal(guide.revision.hand,guide.revision.advice);
assert.equal(listen.revision.hand,listen.revision.impulse);
assert(guide.cortex.lesson.length>0);
assert.equal(guide.cortex.turns,1);

// A repeated failed move can request one fresh look, never an endless veto.
const c=new SecondCortex(),m=new Mind({sim:new NES(rom),cortex:c});
const first={room:'s',x:16,y:8,b:128,e:8,w:8,T:true};
const alt={room:'s',x:8,y:16,b:32,e:2,w:9,T:true};
const p={room0:'s',her:{cx:8,cy:8},out:[first],choice:first};
for(let i=0;i<2;i++){
  assert.equal(c.consider(m,p),first);
  c.reflect(c.current,'s:1,1',false,8,8,false);
}
assert.equal(c.consider(m,p),null);
assert.equal(c.consider(m,p),first);
assert.equal(c.pauses,1);
assert.equal(c.consider(m,{...p,out:[first,alt]}),alt);
assert.equal(c.consider(m,{...p,out:[first,alt],atGoal:true}),first);
const dist=new Int16Array(960).fill(9);dist[34]=1;
const goalPlan={...p,out:[first,alt],goal:{x:2,y:1},dist};
// The alternative would lose progress. Recheck once, then keep the goal-directed move.
assert.equal(c.consider(m,goalPlan),null);
assert.equal(c.consider(m,goalPlan),first);
const ask=new SecondCortex(),tie={...alt,e:8};
ask.asked=true;
assert.equal(ask.consider(m,{...p,out:[first,tie]}),tie);
assert.equal(ask.asked,false);
assert.equal(ask.consider(m,{...p,out:[first,tie]}),first);
ask.asked=true;
assert.equal(ask.consider(m,{...goalPlan,out:[first,tie]}),first);
assert.match(ask.reply,/landmark/);
console.log('Secondary cortex integration passed.');
