// Optional second phase uses a user-supplied cartridge on this machine only.
'use strict';
const assert=require('node:assert/strict');
const {NES}=require('../src/core.js');
const {MotorMemory, Mind,RunRhythm:R,SecondCortex,Reach,memOf}=require('../src/nav.js');
assert.equal(R.matches(new Uint8Array(393232)),false);
assert.equal(R.matches(null),false);
assert.equal(new Mind().rhythm,null);
assert.equal(R.pattern,'AAAABAC');
assert.deepEqual([...R.pattern].map(s=>R.delay[s]),[1,1,1,1,16,1,6]);
assert.deepEqual([R.pad(1,false,0),R.pad(1,false,1),R.pad(6,true,5),R.pad(6,true,6)],[130,131,0,129]);
assert.deepEqual([R.pad(24,false,23,true),R.pad(24,false,24,true)],[66,67]);
console.log('Pattern, pad transitions and cartridge gate passed.');
const data=new Map();
const store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
// Exercise persistence and fallback without a ROM. This tiny simulation
// accepts any timing and lands two pixels past a remembered destination.
{
  const ram=new Uint8Array(2048);
  ram[0x728]=3;ram[0x729]=16;ram[0x87]=1;
  const start={ram,vram:new Uint8Array([1,2,3])};
  const key=MotorMemory.key(start,0);
  assert.notEqual(key,MotorMemory.key(start,1));
  assert.notEqual(key,MotorMemory.key({...start,vram:[3,2,1]},0));
  const step={key,lag:6,delay:1,left:false,brake:false,x:8,y:0,frames:8,finish:false};
  const memory=new MotorMemory(store);
  memory.confirm({...step,retry:true},true);
  memory.confirm({...step,lag:1},true);
  assert.equal(memory.entries.size,0);
  memory.confirm(step,true);
  const restored=new MotorMemory(store);
  assert.equal(restored.entries.get(key).timing,6);
  const sim={
    pads:[0],save(){return {ram:this.ram.slice(),vram:start.vram};},
    load(s){this.ram=s.ram.slice();},
    runFrame(){
      if(this.ram[0xd8]){this.ram[0xd8]=0;this.ram[0x90]+=10;}
      else if(this.pads[0]&1)this.ram[0xd8]=1;
    }
  };
  const run=new R(sim,restored);
  const real={ram,save:()=>start};
  run.begin(real);
  assert.equal(run.frame(real,{say(){}},Infinity),130);
  assert.equal(run.current.tries,2);
  assert.equal(run.current.lag,1);
  assert.equal(run.recalls,0);
  assert.equal(restored.entries.size,1,'imagined outcomes cannot change storage');
  run.elapsed=run.current.frames;
  run.frame(real,{say(){}},0); // the live console stayed put
  assert.equal(run.misses,1);
  assert.equal(new MotorMemory(store).entries.size,0);

  // Clearing mid-jump must not reinsert it or keep queued instructions.
  restored.confirm(step,true);
  run.current={...step};run.queue=[step];run.elapsed=step.frames;
  run.forget(real);
  assert.equal(run.queue.length,0);
  assert.equal(run.plan,null);
  ram[0x90]=8;
  run.frame(real,{say(){}},0);
  assert.equal(restored.entries.size,0);
  assert.equal(data.has(MotorMemory.slot),false);
  assert(run.plan);

  for(let i=0;i<=MotorMemory.limit;i++)memory.confirm({...step,key:i+'/0/0/0'},true);
  const capped=new MotorMemory(store);
  assert.equal(capped.entries.size,MotorMemory.limit);
  assert(!capped.entries.has('0/0/0'));
  for(const raw of ['[', '{}', JSON.stringify([[key,999,false,8,0,8,false],[key,24,true,8,0,8,false]])]){
    store.setItem(MotorMemory.slot,raw);
    assert.equal(new MotorMemory(store).entries.size,0);
  }
  const denied=()=>{throw Error('unavailable');};
  for(const getItem of [denied,()=>null]){
    const blocked=new MotorMemory({getItem,setItem:denied,removeItem:denied});
    blocked.confirm(step,true);
    assert.equal(blocked.entries.size,1);
    assert.equal(blocked.storage,null);
    blocked.clear();
    assert(blocked.deleteFailed);
  }
  memory.clear();
  console.log('Motor memory persistence, rejection, capacity and erasure passed.');
}
// A death signal, a simulated fall and a counter change in isolation
// must not create a loss record. Test the intervening map transition.
{
  const memory=new MotorMemory(store),ram=new Uint8Array(2048);
  ram[0x728]=3;ram[0x729]=16;ram[0x87]=1;ram[0x736]=5;
  const start={ram,vram:new Uint8Array(2048)},game={ram,frames:90,save:()=>start};
  const place=MotorMemory.approach(start,0);
  const step={key:MotorMemory.key(start,0),place,delay:1,lag:20,left:false,brake:false,
    frames:70,finish:false,x:110,y:0};
  const suspect=(run,until=100)=>{
    run.active=true;run.lastMove={step,lives:5,until};
    ram[0xf1]=2;
    assert.equal(run.frame(game,{},0),0);
    run.active=false;
    ram[0xf1]=0;ram[0x729]=2;
  };
  const run=new R(null,memory);
  memory.confirm(step,true);
  suspect(run);
  assert(run.pending);
  assert.equal(memory.losses.length,0);
  game.frames+=210;ram[0x736]=4;
  run.observe(game,true);
  assert(!run.pending);
  assert(!memory.entries.has(step.key));
  run.observe(game,true);
  const restored=new MotorMemory(store);
  assert.equal(restored.losses.length,1);
  start.vram[1862]++; // life display
  assert.equal(restored.warnings(MotorMemory.approach(start,0)).length,1);
  assert.equal(restored.warnings({...place,x:place.x+4}).length,1);
  assert.equal(restored.warnings({...place,x:place.x+5}).length,0);
  assert.equal(restored.warnings({...place,phase:1}).length,0);
  start.vram[0]++;
  assert.equal(restored.warnings(MotorMemory.approach(start,0)).length,0);
  memory.clear();
  for(const reason of ['expired','disabled','forgotten','old move','new course']){
    const trial=new R(null,memory);
    ram[0x736]=5;ram[0x729]=16;game.frames=90;
    suspect(trial,reason==='old move'?80:100);
    if(reason==='forgotten')trial.forget(game);
    if(reason==='new course')ram[0x729]=16;
    game.frames+=reason==='expired'?361:210;ram[0x736]=4;
    trial.observe(game,reason!=='disabled');
    assert.equal(memory.losses.length,0,reason);
    assert(!trial.pending,reason);
  }
  for(let scene=0;scene<=MotorMemory.lossLimit;scene++)memory.lose({...step,place:{...place,scene}});
  assert.equal(new MotorMemory(store).losses.length,MotorMemory.lossLimit);
  memory.clear();
  assert.equal(new MotorMemory(store).losses.length,0);
  console.log('Life confirmation, context matching, expiry and clearing passed.');
}
if(process.argv[2]){
  const bytes=require('node:fs').readFileSync(process.argv[2]);
  assert(R.matches(bytes),'Requires the supported US PRG 0 cartridge');
  function play(){
    const motorMemory=new MotorMemory(store),pads=[];
    const real=new NES(bytes),sim=new NES(bytes),reach=new Reach();
    real.apu.synth=sim.apu.synth=false;
    const mind=new Mind({sim,motorMemory,cortex:new SecondCortex(),rhythm:R.matches(bytes)});
    reach.probe(sim,real.save(),8);
    mind.setHer(reach.who(memOf(real)));
    const run=mind.rhythm;
    let frames=0,entries=0,active=false,checked=false;
    for(let ticks=0;frames<4500&&ticks<16000;ticks++){
      const pad=mind.frame(real,4);
      assert.equal(real.frames,frames,'forecast must leave the live game alone');
      if(pad===null)continue;
      if(run.active&&!active)entries++;
      active=run.active;
      pads.push(pad);real.pads[0]=pad;
      real.runFrame();
      frames++;
      if(frames===3000){
        assert.equal(entries,2);
        assert(run.active&&run.checked>0);
        assert.equal(real.ram[0x79c],2);
      }
      if(!checked&&run.clears===1){
        assert.equal(run.history.slice(0,7).map(s=>s.letter).join(''),'AAAABAC');
        assert.deepEqual(run.history.slice(0,7).map(s=>s.lag),[1,1,1,1,16,1,6]);
        assert.equal(run.misses,0);
        assert(run.checked>=20&&run.changes>0);
        console.log('First card',run.checked,'landings checked,',run.changes,'timing changes');
        checked=true;
      }
    }
    assert(checked);
    assert.equal(run.clears,2);
    assert.equal(run.misses,0);
    assert(run.history.some(s=>s.left&&s.finish));
    console.log('Second card',run.checked,'landings checked,',run.changes,'timing changes');
    assert.equal(real.ram[0x736],4);
    assert.equal(frames,4500);
    assert.equal(entries,2);
    assert(run.active&&run.checked>0);
    const {recalls,trials,simFrames}=run;
    console.log({learned:motorMemory.entries.size,recalls,trials,simFrames});
    return {real,mind,pads,recalls,trials,simFrames,learned:motorMemory.entries.size};
  }
  const cold=play(),warm=play();
  assert.equal(cold.recalls,0);
  assert.equal(cold.learned,10);
  assert.equal(warm.recalls,cold.learned);
  assert.equal(warm.learned,cold.learned);
  assert.deepEqual(warm.pads,cold.pads);
  assert(warm.trials<cold.trials&&warm.simFrames<cold.simFrames);
  console.log('Repeated both clears on identical inputs with fewer forecasts.');
  // Optional extended test. The checkpoint lives only in this test process.
  // The controller never writes to or rewinds its live console.
  if(process.argv.includes('--loss')){
    const {real,mind}=cold,run=mind.rhythm;
    const advance=(game,controller)=>{
      for(let i=0;i<6000;i++){
        const pad=controller.frame(game,4);
        if(pad===null)continue;
        game.pads[0]=pad;game.runFrame();return;
      }
      assert.fail('forecast exhausted the per-move test budget');
    };
    let checkpoint,box=false,observed=false;
    while(real.frames<8300&&!run.memory.losses.length){
      if(real.frames===7866)checkpoint=real.save();
      advance(real,mind);
      if(run.box)box=true;
      if(run.pending){
        observed=true;
        assert.equal(run.memory.losses.length,0);
      }
    }
    assert(box&&checkpoint&&observed);
    assert.equal(run.clears,3);
    assert.equal(checkpoint.ram[0x736],5);
    assert.equal(real.ram[0x736],4);
    const saved=new MotorMemory(store);
    assert.equal(saved.losses.length,1);
    assert.equal(saved.losses[0].timing,1);
    assert.equal(saved.warnings(MotorMemory.approach(checkpoint,0)).length,1);
    console.log('Third clear, bonus room and one confirmed loss passed.');
    // Repeat the very same approach. The only difference between the
    // two planners is the single warning, with all other lessons retained.
    for(const warn of [false,true]){
      const motorMemory=new MotorMemory(store);
      motorMemory.storage=null;
      if(!warn)motorMemory.losses=[];
      const trial=new Mind({sim:mind.sim,motorMemory,cortex:new SecondCortex(),rhythm:true});
      const game=new NES(bytes);game.apu.synth=false;game.load(checkpoint);
      advance(game,trial);
      assert.equal(trial.rhythm.current.lag,warn?20:1);
      assert.equal(trial.rhythm.avoided,warn?1:0);
      for(let i=1;i<360;i++)advance(game,trial);
      assert.equal(game.ram[0x736],warn?5:4);
      if(warn)assert(trial.rhythm.checked>=5&&R.x(game.ram)>440);
      console.log('Warning',warn,'lives',game.ram[0x736],'landings',trial.rhythm.checked);
    }
  }
}
