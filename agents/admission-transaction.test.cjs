const assert=require('node:assert/strict'),fs=require('node:fs');const {JaneTransaction}=require('./admission-transaction.js');
(async()=>{const fresh=async()=> (await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{})).instance.exports;
let w=await fresh(),s=JaneTransaction.create(w);for(let i=0;i<32;i++)assert.equal(s.offer(i).value,1);assert.equal(s.offer(32).value,0);assert.equal(s.begin(29,0,true).value,0);for(let i=1;i<=32;i++){assert.equal(s.begin(60,12,true).value,i);assert.equal(s.complete(i,true).value,1)}assert.equal(s.status().committed.rows.length,0);
w=await fresh();s=JaneTransaction.create({...w,inspect:(c,i)=>c===1&&i===6?999:w.inspect(c,i)});assert(!s.offer(1).ok);assert.equal(w.inspect(0,0),0);assert.equal(s.status().committed.rows.length,0);assert(!s.offer(2).ok);console.log('transaction qualification PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
