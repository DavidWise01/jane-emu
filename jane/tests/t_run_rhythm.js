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
    return {pads,recalls,trials,simFrames,learned:motorMemory.entries.size};
  }
  const cold=play(),warm=play();
  assert.equal(cold.recalls,0);
  assert.equal(cold.learned,10);
  assert.equal(warm.recalls,cold.learned);
  assert.equal(warm.learned,cold.learned);
  assert.deepEqual(warm.pads,cold.pads);
  assert(warm.trials<cold.trials&&warm.simFrames<cold.simFrames);
  console.log('Repeated both clears on identical inputs with fewer forecasts.');
}
