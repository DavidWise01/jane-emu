'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('../dashboard/av390_observation_budget.js');
test('contracts to floor and recovers to ceiling',()=>{const p=create();for(let i=0;i<9;i++)p.update({pending:256,dropped:1,elapsedMs:3});assert.equal(p.status().limit,16);for(let i=0;i<80;i++)p.update({pending:16,dropped:0,elapsedMs:.1});assert.equal(p.status().limit,256);});
test('invalid measurement leaves budget unchanged',()=>{const p=create();assert.equal(p.update({pending:NaN,dropped:0,elapsedMs:0}),256);});
