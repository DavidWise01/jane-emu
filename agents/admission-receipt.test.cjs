const assert=require('node:assert/strict'),fs=require('node:fs');const {JaneReceipt}=require('./admission-receipt.js');
(async()=>{const fresh=async()=> (await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{})).instance.exports;
for(const fault of ['none','lost-return','lost-throw','not-sealed','wrong-receipt']){
 const w=await fresh();let p={...w};
 if(fault==='lost-return')p.seal=id=>{w.seal(id);return 0};
 if(fault==='lost-throw')p.seal=id=>{w.seal(id);throw Error('lost ack')};
 if(fault==='not-sealed')p.seal=()=>0;
 if(fault==='wrong-receipt')p.receipt=()=>w.receipt()===0?0:999;
 const s=JaneReceipt.create(p),res=s.offer(7);
 if(['none','lost-return','lost-throw'].includes(fault)){
 assert(res.ok);assert.equal(w.receipt(),1);assert.equal(w.inspect(0,0),1);assert.equal(w.seal(1),1);assert.equal(w.inspect(0,0),1);assert.equal(w.prepare(1,0,8,0,0),-1);
 assert.equal(s.export()[0].acknowledgment,fault==='none'?'DIRECT':'RECONCILED');assert(s.offer(8).ok);assert.equal(w.receipt(),2);assert.equal(w.seal(1),0);
 }else{assert(!res.ok);assert(!s.offer(8).ok);assert.equal(s.status().last,0);assert.equal(w.inspect(0,0),fault==='not-sealed'?0:1)}
}
console.log('publication receipt qualification PASS');
})().catch(e=>{console.error(e);process.exitCode=1});