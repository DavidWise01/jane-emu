'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('../dashboard/av391_integer_cache.js');
test('forced collisions remain distinct',()=>{const c=create(128,()=>0);c.set(0,[1,2],10);c.set(1,[1,2],20);c.set(0,[2,1],30);assert.equal(c.find(0,[1,2]).value,10);assert.equal(c.find(1,[1,2]).value,20);assert.equal(c.find(0,[2,1]).value,30);assert.equal(c.find(0,[1,2,0]),null);assert.ok(c.status().collisions>0);});
test('signed and unsigned aliases remain distinct',()=>{const c=create();c.set(2,[-1],1);c.set(2,[4294967295],2);assert.equal(c.find(2,[-1]).value,1);assert.equal(c.find(2,[4294967295]).value,2);});
test('bounded FIFO and copied inputs',()=>{const c=create(2),a=[1];c.set(0,a,1);a[0]=99;c.set(0,[2],2);assert.equal(c.find(0,[1]).value,1);assert.equal(c.set(0,[3],3),true);assert.equal(c.find(0,[1]),null);assert.equal(c.status().size,2);c.clear();assert.equal(c.status().size,0);});
