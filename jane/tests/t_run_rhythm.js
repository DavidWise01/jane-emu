// Optional second phase uses a user-supplied cartridge on this machine only.
'use strict';
const assert=require('node:assert/strict');
const {NES}=require('../src/core.js');
const {Mind,RunRhythm:R,SecondCortex,Reach,memOf}=require('../src/nav.js');
assert.equal(R.matches(new Uint8Array(393232)),false);
assert.equal(R.matches(null),false);
assert.equal(new Mind().rhythm,null);
assert.equal(R.pattern,'AAAABAC');
assert.deepEqual([...R.pattern].map(s=>R.delay[s]),[1,1,1,1,16,1,6]);
assert.deepEqual([R.pad(1,false,0),R.pad(1,false,1),R.pad(6,true,5),R.pad(6,true,6)],[130,131,0,129]);
assert.deepEqual([R.pad(24,false,23,true),R.pad(24,false,24,true)],[66,67]);
console.log('Pattern, pad transitions and cartridge gate passed.');
if(process.argv[2]){
  const bytes=require('node:fs').readFileSync(process.argv[2]);
  assert(R.matches(bytes),'Requires the supported US PRG 0 cartridge');
  const real=new NES(bytes),sim=new NES(bytes),reach=new Reach();
  real.apu.synth=sim.apu.synth=false;
  const mind=new Mind({sim,cortex:new SecondCortex(),rhythm:R.matches(bytes)});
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
    real.pads[0]=pad;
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
  console.log('Cleared both opening courses and kept four lives.');
}
