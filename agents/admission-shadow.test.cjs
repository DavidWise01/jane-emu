const assert=require('node:assert/strict'),fs=require('node:fs');const {JaneBandwidth}=require('./bandwidth.js'),{JaneAdmissionShadow}=require('./admission-shadow.js');
(async()=>{const fresh=async()=> (await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{})).instance.exports;
let w=await fresh(),s=JaneAdmissionShadow.create(JaneBandwidth.create(),w);
for(let i=0;i<32;i++)assert(s.offer(i).value);assert.equal(s.offer(32).value,false);assert.equal(s.begin(29,0,true).value,null);
for(let i=1;i<=32;i++){assert.equal(s.begin(60,12,true).value.sequence,i);assert(s.complete(i,true).value)}
assert.equal(s.status().reference.pending,0);assert.equal(s.export().length,98);
w=await fresh();s=JaneAdmissionShadow.create(JaneBandwidth.create(),{...w,offer:()=>0});assert(!s.offer(1).ok);assert.equal(s.status().mode,'HOLD');assert(!s.offer(2).ok);assert.equal(s.export().length,1);
w=await fresh();s=JaneAdmissionShadow.create(JaneBandwidth.create(),w);for(let i=0;i<1024;i++)assert(s.offer(i).ok);assert(!s.offer(1025).ok);assert.equal(s.status().mode,'CAPACITY HOLD');assert.equal(s.export().length,1024);console.log('shadow qualification PASS');
})().catch(e=>{console.error(e);process.exitCode=1});