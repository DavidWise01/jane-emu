'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks'),crypto=require('node:crypto');
(async()=>{const bytes=fs.readFileSync('dashboard/jane_cortex.wasm'),{instance}=await WebAssembly.instantiate(bytes),e=instance.exports;
const rows=Array.from({length:32768},(_,i)=>[i%4,100+i,100+i-(i%11),i%19-9,i%17-8]);
const scalar=([op,a,b,c,d])=>[e.fresh,e.position_match,e.motion_hits,e.recognize][op](a,b,c,d)>>>0;
const expected=rows.map(scalar),results=[];
for(const size of [1,16,64,256])for(let round=0;round<5;round++){let checksum=0;const t=performance.now();for(let start=0;start<rows.length;start+=size){e.av383_reset();for(let i=0;i<size;i++)assert.equal(e.av383_stage(i,...rows[start+i]),1);assert.equal(e.av383_execute(size),size);assert.equal(e.av383_result_count(),size);for(let i=0;i<size;i++){const v=e.av383_result(i)>>>0;assert.equal(v,expected[start+i]);checksum=(checksum+v)>>>0;}}results.push({size,round,ms:performance.now()-t,checksum,operations:rows.length});}
const receipt={schema:'AV-383S',commit:process.env.GITHUB_SHA,wasmSha256:crypto.createHash('sha256').update(bytes).digest('hex'),results};fs.writeFileSync('av383s-batch.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));})().catch(e=>{console.error(e);process.exitCode=1});
