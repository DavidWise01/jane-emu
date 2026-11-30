// Run identical deterministic transitions against JS and compiled Rust/WASM.
const fs=require('node:fs');const assert=require('node:assert/strict');const {JaneBandwidth}=require('./bandwidth.js');
(async()=>{const {instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{});const w=instance.exports,j=JaneBandwidth.create();let checks=0;
function state(){const s=j.status();assert.deepEqual([0,1,2,3,4].map(i=>w.status(i)),[s.pending,s.accepted,s.acknowledged,s.rejected,+s.active]);checks++}
function offer(f){assert.equal(w.offer(f),+j.offer(f));state()}
function begin(f,e,v){const a=j.begin(f,e,v);assert.equal(w.begin(f,e,+v),a?.sequence??0);state();return a}
function complete(s,k){assert.equal(w.complete(s,+k),+j.complete(s,k));state()}
for(let i=0;i<33;i++)offer(i);for(const f of [NaN,Infinity,-1,29.9])begin(f,0,true);begin(60,25,true);begin(60,0,false);
let a=begin(60,0,true);complete(a.sequence+1,true);complete(a.sequence,false);
for(let i=0;i<32;i++){a=begin(30,24,true);complete(a.sequence,true)}
for(const f of [-1,NaN,Infinity,0.5,Number.MAX_SAFE_INTEGER+1])offer(f);
for(let i=0;i<4096;i++){offer(i);a=begin(60,1,true);complete(a.sequence,true)}
console.log(checks+' transition snapshots PASS');
})().catch(e=>{console.error(e);process.exitCode=1});