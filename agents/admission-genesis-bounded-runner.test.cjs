const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const exe=path.resolve(process.argv[2]),root=path.resolve('evidence/bounded-runner');fs.mkdirSync(root,{recursive:true});function run(name,ms,script){const d=path.join(root,name);const v=cp.spawnSync(exe,['/bin/sh',d,String(ms),'-c',script],{timeout:10000});assert.equal(v.error,undefined);return {v,receipt:fs.readFileSync(path.join(d,'termination.txt'),'utf8'),d}}
let x=run('clean',2000,'printf hello');assert.equal(x.v.status,0);assert.equal(x.receipt,'EXIT_CODE=0\n');assert.equal(fs.readFileSync(path.join(x.d,'stdout'),'utf8'),'hello');
x=run('nonzero',2000,'exit 7');assert.equal(x.v.status,0);assert.equal(x.receipt,'EXIT_CODE=7\n');
x=run('timeout',100,'while :; do :; done');assert.equal(x.v.status,1);assert.equal(x.receipt,'TIMEOUT\n');
x=run('signal',2000,'kill -TERM $$');assert.equal(x.v.status,1);assert.equal(x.receipt,'SIGNAL=15\n');
x=run('output',2000,'while :; do printf 1234567890; done');assert.equal(x.v.status,1);assert.equal(x.receipt,'OUTPUT_LIMIT\n');assert(fs.statSync(path.join(x.d,'stdout')).size<=65536);
assert.equal(cp.spawnSync(exe,['/bin/sh',path.join(root,'invalid'),'30001','-c','exit 0']).status,1);console.log('Six bounded process fixtures PASS');