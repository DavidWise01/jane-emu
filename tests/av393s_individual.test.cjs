'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{audit}=require('../dashboard/av393_individual_evidence.js');
const row=(id,actor,button,extra={})=>({id,actor,button,root:'r',rom:'m',kind:'NES_EFFECT_OBSERVED',changed:true,before:{mode:1},after:{mode:1},...extra});
test('individual credit and deduplication',()=>{const a=row('1','JANE','RIGHT'),b=row('2','JANE','A'),c=row('3','JANE','B');const result=audit({rows:[a,b,c,row('4','TOPH','A'),row('5','PATRICIA','B')],proofRows:[a]},'r','m');assert.equal(result[0].movement,1);assert.equal(result[0].qualified,true);assert.equal(result[1].qualified,false);assert.equal(result[2].qualified,false);});
test('reject unrelated ancestry and nonplaying effects',()=>{const result=audit({rows:[row('1','TOPH','RIGHT',{root:'other'}),row('2','TOPH','A',{before:{mode:0}}),row('3','TOPH','B',{changed:false})]},'r','m');assert.equal(result[1].movement,0);assert.equal(result[1].A,false);assert.equal(result[1].B,false);});
