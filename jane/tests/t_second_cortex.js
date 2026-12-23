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

let opening;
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
      if(!opening&&p.review?.fork){
        opening={state:real.save(),plan:p,noise:mind.noise.slice(),prevV:mind.prevV.slice()};
      }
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

// The generated world has a real eight-move detour. Advice never took it.
assert.equal(guide.cortex.routes.size,1);
const dry=[...guide.cortex.routes.values()][0];
assert.equal(dry.helped,false);
assert.equal(dry.steps,8);
assert.equal(dry.from,guide.revision.from);
assert.equal(listen.cortex.routes.size,0);

// Controlled junction. Start with both arms seen previously, then ask for
// DOWN. The subsequent step reaches new ground. Walk back on a long loop.
function junction(){
  const brain=new SecondCortex(), mind=new Mind({sim:new NES(rom),cortex:brain});
  const point=(x,y,b,room='s')=>({x:x*8,y:y*8,b,room,w:8,e:8,T:true});
  const right=point(2,1,128),down=point(1,2,32);
  const fork={room0:'s',her:{cx:8,cy:8},choice:right,out:[right,down]};
  const land=(o,fresh=false)=>{
    assert.equal(brain.current.action,o.b);
    const key=mind.key(o.room,o.x,o.y);
    mind.visits.set(key,(mind.visits.get(key)||0)+1);
    brain.reflect(brain.current,key,true,o.x,o.y,fresh);
  };
  mind.visits.set('s:2,1',1);mind.visits.set('s:1,2',1);
  function around(fresh){
    land(down);
    const walk=[[1,3,32],[2,3,128],[3,3,128],[4,3,128],[4,2,16],
      [4,1,16],[4,0,16],[3,0,64],[2,0,64],[1,0,64],[1,1,32]];
    let her={cx:8,cy:16};
    for(const [i,[x,y,b]] of walk.entries()){
      const step=point(x,y,b);
      assert.equal(brain.consider(mind,{her,room0:'s',choice:step,out:[step]}),step);
      land(step,fresh&&i===0);
      her={cx:step.x,cy:step.y};
    }
  }
  const choose=(plan=fork)=>brain.consider(mind,plan);
  return {brain,mind,fork,right,down,point,land,around,choose};
}
{
  const {brain,mind,fork,right,down,point,around,choose}=junction();
  assert.equal(choose(),right);
  brain.asked=true;assert.equal(choose(),down);
  assert.equal(brain.routes.size,0); // proposal only
  around(true);
  assert.equal(brain.routes.size,1);
  assert.equal([...brain.routes.values()][0].steps,2);
  assert.equal(choose({...fork,atGoal:true}),right);
  assert.equal(choose({...fork,goal:{x:5,y:1}}),right);
  assert.equal(choose({...fork,out:[right,{...down,w:4}]}),right);
  assert.equal(choose({...fork,out:[right,{...down,e:0}]}),right);
  assert.equal(choose({...fork,out:[right,point(1,3,32)]}),right);
  const other=point(2,1,128,'other');
  mind.visits.set('other:2,1',1);
  assert.equal(choose({...fork,room0:'other',choice:other,out:[other,point(1,2,32,'other')]}),other);
  mind.visits.delete('s:2,1');assert.equal(choose(),right);
  mind.visits.set('s:2,1',1);
  brain.mode='listen';assert.equal(choose(),right);
  assert.equal(brain.current.advice,'DOWN');
  brain.mode='guide';assert.equal(choose(),down);
  assert.match(brain.current.recall,/2 moves/);
  console.log('Return to fork',brain.current.impulse,'->',brain.current.hand,brain.current.recall);
  around(false);
  assert.equal(brain.routes.size,1);
  assert.equal([...brain.routes.values()][0].helped,false);
  brain.asked=true;assert.equal(choose(),right);
  assert.match(brain.current.recall,/skipped DOWN/);
  console.log('After dry route',brain.current.hand,brain.current.recall);
  const n=brain.history.length;
  brain.forgetRoutes();assert.equal(brain.history.length,n);
  brain.asked=true;assert.equal(choose(),down);
  brain.forgetRoutes();around(true);
  assert.equal(brain.routes.size,0); // no revival by an in-flight action
}
{
  const {brain,choose,down,land,point}=junction();
  brain.asked=true;assert.equal(choose(),down);land(down);
  assert(brain.trial);
  const step=point(1,3,32);
  choose({her:{cx:8,cy:16},room0:'s',choice:step,out:[step]});
  brain.reflect(brain.current,null,false,-1,-1,false);
  assert.equal(brain.trial,null);
  assert.equal(brain.routes.size,0);
}
{
  const {brain,point,land,choose}=junction();
  for(let k=0;k<33;k++){
    const right=point(2,1,128,'s'+k),down=point(1,2,32,'s'+k);
    brain.asked=true;
    assert.equal(choose({her:{cx:8,cy:8},room0:'s'+k,choice:right,out:[right,down]}),down);
    land(down,true);
  }
  assert.equal(brain.routes.size,32);
  assert.equal([...brain.routes.values()][0].scene,'s1');
  assert.equal([...brain.routes.values()].at(-1).scene,'s32');
}
console.log('Route memory passed.');

// Identical three-way fork, different recent experience. None of the
// options carry simulator objects into the decision record.
function forkChoice(state,mode='guide'){
  const {mind,brain,point,fork,right,down,choose}=junction();
  brain.mode=mode;
  const up=point(1,0,16);
  const safe={...down,w:11};
  const key=brain.routeKey('s:1,1',right.b,'s:2,1');
  brain.routes.set(key,{helped:true,steps:2,hand:'RIGHT'});
  brain.history=prior('s',state);
  const decision=choose({...fork,out:[right,up,safe]});
  assert.deepEqual(brain.lastFork.votes,{Curiosity:'UP',Familiarity:'RIGHT',Caution:'DOWN'});
  assert.equal(brain.lastFork.hand,MIND_NAMES[decision.b]);
  assert.equal(mind.visits.size,2);
  assert.equal(brain.routes.size,1);
  return brain.lastFork;
}
function prior(scene,state){
  return Array.from({length:8},(_,i)=>({
    from:scene+':'+(11+i)+',9',to:scene+':'+(12+i)+',9',action:128,
    scene,hit:!(state==='surprised'&&i===6),discovered:i===5&&state!=='stuck'
  }));
}
for(const [state,lead,button] of [['steady','Familiarity','RIGHT'],['stuck','Curiosity','UP'],['surprised','Caution','DOWN']]){
  const f=forkChoice(state);
  assert.equal(f.lead,lead);assert.equal(f.hand,button);
  const listen=forkChoice(state,'listen');
  assert.equal(listen.advice,button);assert.equal(listen.hand,'RIGHT');
  console.log('Three-way fork',state,lead,f.hand);
}

// Reuse the actual first fork, frames and predicted landings from the
// generated cartridge. Only prior experience and button certainty are
// controlled here. Check the real hand and landing for each deciding voice.
assert(opening);
function replayFork(lead,mode){
  const real=new NES(rom),sim=new NES(rom);
  real.load(opening.state);real.apu.synth=sim.apu.synth=false;
  const brain=new SecondCortex(mode),m=new Mind({sim,cortex:brain});
  const p=opening.plan,scene=p.room0;
  const out=p.out.map(o=>({...o}));
  const [right,down]=out;
  assert.deepEqual(out.map(o=>o.b),[128,32]);
  const from=m.key(scene,p.her.cx,p.her.cy);
  const dest=o=>m.key(scene,o.x,o.y);
  m.visits.set(dest(right),1);
  if(lead!=='Curiosity')m.visits.set(dest(down),1);
  if(lead==='Familiarity'){
    brain.routes.set(brain.routeKey(from,32,dest(down)),{helped:true,hand:'DOWN',steps:2});
  }
  if(lead==='Caution')down.w=right.w+1;
  brain.history=prior(scene,{Curiosity:'stuck',Familiarity:'steady',Caution:'surprised'}[lead]);
  m.her={...p.her};m.prevV=opening.prevV.slice();m.noise=opening.noise.slice();
  m.plan={...p,review:null,out,choice:right};
  const pad=m.frame(real),choice=mode==='guide'?down:right;
  assert.equal(brain.lastFork.lead,lead);
  assert.equal(brain.lastFork.advice,'DOWN');
  assert.equal(pad,choice.b);
  assert.equal(m.plan.forChoice,choice);
  assert.equal(m.plan.state,choice.end);
  real.pads[0]=pad;real.runFrame();
  for(let i=0;i<choice.H;i++){real.pads[0]=m.frame(real);real.runFrame();}
  const step=brain.history.at(-1);
  assert.equal(step.to,dest(choice));assert(step.hit);
  assert.equal(step.hand,MIND_NAMES[pad]);
  console.log('Cartridge fork',lead,mode,step.hand,step.place);
}
for(const lead of ['Curiosity','Familiarity','Caution']){
  replayFork(lead,'guide');replayFork(lead,'listen');
}
console.log('Competing intentions passed.');

// Controlled ten-step loop. Both paths see a new tile at step nine, so
// neither is stalled on return. Only the first eight moves differ.
function returnTrip({discovery=0,interrupt='',mode='guide'}={}){
  const brain=new SecondCortex(mode),m=new Mind({cortex:brain});
  const p=opening.plan,scene=p.room0,from=m.key(scene,p.her.cx,p.her.cy);
  const [right,down]=p.out.map(o=>({...o}));down.w=right.w+1;
  const plan={...p,choice:right,out:[right,down],review:null};
  const key=o=>m.key(scene,o.x,o.y);
  m.visits.set(key(right),1);m.visits.set(key(down),1);
  brain.routes.set(brain.routeKey(from,128,key(right)),{helped:true,hand:'RIGHT',steps:2});
  assert.equal(brain.consider(m,plan),right);
  assert.equal(brain.current.fork.held.voice,'Caution');
  const x=p.her.cx,y=p.her.cy;
  const path=[[1,0,128],[2,0,128],[2,1,32],[2,2,32],[1,2,64],
    [0,2,64],[-1,2,64],[-1,1,16],[-1,0,16],[0,0,128]];
  let her=p.her;
  for(const [i,[dx,dy,b]] of path.entries()){
    const o=i===0?right:{b,x:x+16*dx,y:y+16*dy,T:true,w:8,e:7,room:scene};
    if(i)brain.consider(m,{room0:scene,her,choice:o,out:[o],atGoal:interrupt==='goal'&&i===3});
    const fresh=i+1===discovery||i===8;
    m.visits.set(key(o),fresh?1:2);
    const lost=interrupt==='lost'&&i===3;
    brain.reflect(brain.current,lost?null:key(o),!lost,o.x,o.y,fresh);
    her={cx:o.x,cy:o.y};
    if(i===6&&mode==='guide'&&!discovery&&!interrupt)assert.equal(brain.history[0].dissent.state,'watching');
    if(i===7&&mode==='guide'&&!discovery&&!interrupt)assert.equal(brain.history[0].dissent.state,'ready');
  }
  assert.equal(m.key(scene,her.cx,her.cy),from);
  return {brain,m,plan,right,down,key};
}
for(const discovery of [0,2,8]){
  const {brain,m,plan,right,down,key}=returnTrip({discovery});
  const original=brain.history[0];
  assert.equal(original.dissent.state,discovery?'released':'ready');
  const real=new NES(rom);real.load(opening.state);real.apu.synth=false;
  m.sim=new NES(rom);m.sim.apu.synth=false;m.plan=plan;
  m.her={...plan.her};m.prevV=opening.prevV.slice();m.noise=opening.noise.slice();
  const pad=m.frame(real),pick=discovery?right:down;
  assert.equal(pad,pick.b);assert.equal(m.plan.forChoice,pick);
  assert.equal(!!brain.lastFork.reconsidered,!discovery);
  real.pads[0]=pad;real.runFrame();
  for(let i=0;i<pick.H;i++){real.pads[0]=m.frame(real);real.runFrame();}
  const landed=brain.history.at(-1);
  assert.equal(landed.to,key(pick));assert(landed.hit);
  if(!discovery){
    assert.equal(original.dissent.state,'tried');
    assert.equal(landed.dissent,undefined);
  }
  console.log('Return to cartridge fork',discovery?'new tile on '+discovery:'eight familiar moves',landed.hand,landed.place);
}
for(const interrupt of ['lost','goal']){
  const {brain,m,plan,right}=returnTrip({interrupt});
  assert.equal(brain.history[0].dissent.state,'interrupted');
  assert.equal(brain.consider(m,plan),right);
}
{
  const {brain,m,plan,right,down,key}=returnTrip();
  const safe=()=>assert.equal(brain.consider(m,plan),right);
  brain.mode='listen';safe();assert.equal(brain.current.advice,'DOWN');
  brain.mode='guide';
  for(const alt of [{...down,w:4},{...down,e:right.e-4},{...down,x:down.x+8},{...down,T:null},{...down,room:'elsewhere'}]){
    assert.equal(brain.consider(m,{...plan,out:[right,alt]}),right);
  }
  assert.equal(brain.consider(m,{...plan,atGoal:true}),right);
  const dry=brain.routeKey(brain.history[0].from,32,key(down));
  brain.routes.set(dry,{helped:false});safe();brain.routes.delete(dry);
  assert.equal(brain.consider(m,plan),down);
  brain.forgetRoutes();safe();
  assert(!brain.history.some(h=>h.dissent));
}
{
  const {brain}=returnTrip({mode:'listen'});
  assert(!brain.history.some(h=>h.dissent));
}
{
  const {brain,m,plan,right,down}=returnTrip();
  for(let i=0;i<45;i++){
    const from=plan.room0+':'+i+',12',to=plan.room0+':'+(i+1)+',12';
    brain.reflect({from,scene:plan.room0,action:128,hand:'RIGHT',impulse:'RIGHT',mode:'guide',
      epoch:0,exploring:true,predicted:to},to,true,8*(i+1),96,true);
    if(i===43)assert.equal(brain.consider(m,plan),down);
  }
  assert.equal(brain.history.length,54);
  assert.equal(brain.consider(m,plan),right);
}
console.log('Internal disagreement passed.');
