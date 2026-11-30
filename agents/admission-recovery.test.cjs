const assert=require('node:assert/strict'),fs=require('node:fs');const {JaneRecovery}=require('./admission-recovery.js');
(async()=>{const fresh=async()=> (await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{})).instance.exports;
let w=await fresh(),s=JaneRecovery.create(w);assert.equal(s.offer(7).value,1);assert.equal(w.phase(),0);assert.equal(w.inspect(0,6),7);
for(const fault of ['candidate','publish-return','publish-throw','seal-return','seal-after']){
 w=await fresh();let p={...w};
 if(fault==='candidate')p.inspect=(c,i)=>c===1&&i===6?999:w.inspect(c,i);
 if(fault==='publish-return')p.publish=()=>{w.publish();return 0};
 if(fault==='publish-throw')p.publish=()=>{w.publish();throw Error('injected')};
 if(fault==='seal-return')p.seal=()=>0;
 if(fault==='seal-after')p.seal=()=>{w.seal();return 0};
 s=JaneRecovery.create(p);assert(!s.offer(7).ok);assert(!s.offer(8).ok);assert.equal(s.status().committed.rows.length,0);
 assert.equal(s.export()[0].recovery,fault==='seal-after'?'UNVERIFIED':'PRIOR VERIFIED');
 assert.equal(w.inspect(0,0),fault==='seal-after'?1:0);
}
console.log('recovery qualification PASS');
})().catch(e=>{console.error(e);process.exitCode=1});