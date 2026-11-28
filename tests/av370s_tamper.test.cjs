'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const PIN=Object.freeze({commit:'95adc5ae4d9a694bdbba98b355fe0d548ba61c5c',source:'1289d5900f0e5f52b0c8e28a3128a6dd185e46497b46ab2eb52a6adbd4f8593d',semantic:'1be8fe884e3765da2d5106eca8d233bf557e0aba64530de54323a3a411f4b5e1'});
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const semantic=r=>JSON.stringify({schema:r.schema,synthetic:r.synthetic,authority:r.authority,passed:r.passed,total:r.total,suites:r.suites.map(s=>({schema:s.schema,synthetic:s.synthetic,passed:s.passed,total:s.total,trusted:s.trusted??null,checks:s.checks.map(c=>[c.name,c.expected??null,c.actual??null,c.pass])}))});
function verify(ref){try{return ref.schema==='AV-369S-reference'&&ref.origin.commit===PIN.commit&&ref.origin.sourceSha256===PIN.source&&ref.origin.run===46168444120&&ref.origin.job===141051160684&&hash(semantic(ref.report))===PIN.semantic;}catch{return false;}}
const base=JSON.parse(fs.readFileSync('tests/fixtures/av369s-reference.json','utf8')),checks=[];
function test(name,fn,expected=false){const copy=structuredClone(base);fn(copy);const actual=verify(copy);checks.push({name,expected,actual,pass:actual===expected});}
test('original',()=>{},true);
test('source substitution',r=>r.origin.sourceSha256='0'.repeat(64));
test('commit substitution',r=>r.origin.commit='0'.repeat(40));
test('run substitution',r=>r.origin.run++);
test('job substitution',r=>r.origin.job++);
test('suite reorder',r=>r.report.suites.reverse());
test('check reorder',r=>r.report.suites[0].checks.reverse());
test('check rename',r=>r.report.suites[0].checks[0].name='substituted');
test('expected alteration',r=>r.report.suites[0].checks[0].expected=false);
test('actual alteration',r=>r.report.suites[0].checks[0].actual=false);
test('pass alteration',r=>r.report.suites[0].checks[0].pass=false);
test('checkpoint substitution',r=>r.report.suites[0].trusted='0'.repeat(64));
test('duplicate check same count',r=>r.report.suites[0].checks[1]=r.report.suites[0].checks[0]);
test('authority escalation',r=>r.report.authority='CERTIFIED');
test('synthetic flag removal',r=>delete r.report.synthetic);
test('aggregate manipulation',r=>r.report.passed=50);
test('missing suite',r=>r.report.suites.pop());
test('irrelevant metadata ignored',r=>r.report.unboundNote='not part of semantic projection',true);
const evidence={schema:'AV-370S',pin:PIN,checks,passed:checks.filter(x=>x.pass).length,total:checks.length,authority:'HOLD_INDEPENDENT_CUSTODY'};fs.writeFileSync('av370s-evidence.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));assert.equal(evidence.passed,evidence.total);
