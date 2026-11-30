// Canonical, finite-size evidence; integrity only, not authentication.
(function(root){'use strict';
const D='JANE-EMU:PUBLICATION-CRYSTAL:v1',CAP=1024,enc=new TextEncoder();
const num=x=>Number.isNaN(x)?'NaN':x===Infinity?'+Infinity':x===-Infinity?'-Infinity':Object.is(x,-0)?'-0':String(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function hash(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('')}
function fields(s){const a=[s.q.length,s.next-1,s.acked,s.rejected,+s.active];for(let i=0;i<32;i++)a.push(s.q[i]?.[0]??-1,s.q[i]?.[1]??-1);return a}
function replay(rows){if(!Array.isArray(rows)||rows.length>CAP)throw Error('capacity');const s={q:[],next:1,acked:0,rejected:0,active:false};return rows.map((r,i)=>{
if(!r||Object.keys(r).sort().join(',')!=='a,acknowledgment,b,c,fields,id,op,previous,prior,result'||r.id!==i+1||r.previous!==i||!eq(r.prior,fields(s))||typeof r.a!=='number'||typeof r.b!=='number'||typeof r.c!=='boolean'||!['DIRECT','RECONCILED'].includes(r.acknowledgment))throw Error('identity or ancestry '+(i+1));
let result=0;const {a,b,c,op}=r;
switch(op){case 0:if(b!==0||c)throw Error('offer encoding');if(!Number.isSafeInteger(a)||a<0||s.q.length===32||s.next===Number.MAX_SAFE_INTEGER)s.rejected++;else{s.q.push([s.next++,a]);result=1}break;
case 1:if(!s.active&&c&&Number.isFinite(a)&&a>=30&&Number.isFinite(b)&&b>=0&&b<=24&&s.q.length){s.active=true;result=s.q[0][0]}break;
case 2:if(b!==0)throw Error('complete encoding');if(s.active&&s.q[0]?.[0]===a){s.active=false;if(c){s.q.shift();s.acked++;result=1}}break;
default:throw Error('operation')}
if(r.result!==result||!eq(r.fields,fields(s)))throw Error('transition '+(i+1));
return [r.id,r.previous,r.prior,op,num(a),num(b),c,result,r.fields,r.acknowledgment];})}
async function seal(rows,artifact){if(!/^[0-9a-f]{64}$/.test(artifact))throw Error('artifact digest');const records=replay(rows);let head=await hash([D,'genesis',artifact,CAP]);const links=[];for(const row of records){head=await hash([D,'record',head,row]);links.push(head)}return {domain:D,artifact,capacity:CAP,records,links,head,manifest:await hash([D,'manifest',artifact,CAP,records.length,head])}}
async function verify(p){try{const decode=x=>{if(typeof x!=='string'||num(Number(x))!==x&&x!=='+Infinity')throw Error('number');return Number(x)};const rows=p.records.map(r=>({id:r[0],previous:r[1],prior:r[2],op:r[3],a:decode(r[4]),b:decode(r[5]),c:r[6],result:r[7],fields:r[8],acknowledgment:r[9]}));return eq(p,await seal(rows,p.artifact))}catch{return false}}
root.JaneCrystal={seal,verify};
})(typeof module==='object'?module.exports:globalThis);
