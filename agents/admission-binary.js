// V2: raw input bits are authoritative; decoded Number is used only for replay.
(function(root){'use strict';
const D='JANE-EMU:PUBLICATION-CRYSTAL:v2',CAP=1024,enc=new TextEncoder();
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hex64=x=>typeof x==='string'&&/^[0-9a-f]{16}$/.test(x);
function decode(x){if(!hex64(x))throw Error('binary64 encoding');const b=new DataView(new ArrayBuffer(8));b.setBigUint64(0,BigInt('0x'+x));return b.getFloat64(0)}
function classify(x){if(!hex64(x))throw Error('binary64 encoding');const u=BigInt('0x'+x),e=(u>>52n)&2047n,f=u&((1n<<52n)-1n);return e===2047n?(f?'nan':u>>63n?'negative-infinity':'positive-infinity'):e===0n?(f?'subnormal':u>>63n?'negative-zero':'positive-zero'):'normal'}
async function hash(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('')}
function fields(s){const a=[s.q.length,s.next-1,s.acked,s.rejected,+s.active];for(let i=0;i<32;i++)a.push(s.q[i]?.[0]??-1,s.q[i]?.[1]??-1);return a}
function replay(inputs){if(!Array.isArray(inputs)||inputs.length>CAP)throw Error('capacity');const s={q:[],next:1,acked:0,rejected:0,active:false};return inputs.map((t,i)=>{if(!Array.isArray(t)||t.length!==4)throw Error('input shape');const [op,ab,bb,c]=t,a=decode(ab),b=decode(bb);if(typeof c!=='boolean')throw Error('flag');const prior=fields(s);let result=0;
switch(op){case 0:if(b!==0||c)throw Error('offer encoding');if(!Number.isSafeInteger(a)||a<0||s.q.length===32)s.rejected++;else{s.q.push([s.next++,a===0?0:a]);result=1}break;
case 1:if(!s.active&&c&&Number.isFinite(a)&&a>=30&&Number.isFinite(b)&&b>=0&&b<=24&&s.q.length){s.active=true;result=s.q[0][0]}break;
case 2:if(b!==0)throw Error('complete encoding');if(s.active&&s.q[0]?.[0]===a){s.active=false;if(c){s.q.shift();s.acked++;result=1}}break;
default:throw Error('operation')}
return [i+1,i,prior,op,ab,bb,c,result,fields(s),classify(ab),classify(bb)];})}
async function seal(inputs,artifact){if(typeof artifact!=='string'||!/^[0-9a-f]{64}$/.test(artifact))throw Error('artifact digest');const records=replay(inputs);let head=await hash([D,'genesis',artifact,CAP]);const links=[];for(const row of records){head=await hash([D,'record',head,row]);links.push(head)}return {domain:D,artifact,capacity:CAP,records,links,head,manifest:await hash([D,'manifest',artifact,CAP,records.length,head])}}
async function verify(p){try{return eq(p,await seal(p.records.map(r=>r.slice(3,7)),p.artifact))}catch{return false}}
root.JaneBinaryWitness={seal,verify,classify};
})(typeof module==='object'?module.exports:globalThis);
