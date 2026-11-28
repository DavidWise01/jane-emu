/* AV-385S: synchronous advisory batch admission. No controller authority. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.JaneAV385=api;})(globalThis,function(){'use strict';
function create(kernel,reference){let busy=false,latched=false,accepted=0,rejected=0,mismatches=0;const reject=reason=>{rejected++;return {ok:false,reason}};
const word=x=>Number.isSafeInteger(x)&&x>=-2147483648&&x<=4294967295;
function execute(rows){if(latched)return reject('LATCHED');if(busy)return reject('BUSY');if(!Array.isArray(rows)||rows.length<1||rows.length>256||!rows.every(r=>Array.isArray(r)&&r.length===5&&r.every(word)&&r[0]>=0&&r[0]<=3))return reject('INPUT');
busy=true;try{const e=kernel(),n=rows.length,expected=rows.map(r=>reference(...r));if(!expected.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=4294967295))return reject('REFERENCE');const ip=e.av384_input_ptr()>>>0,op=e.av384_output_ptr()>>>0,mem=e.memory.buffer;if(ip%4||op%4||ip+5120>mem.byteLength||op+1024>mem.byteLength||!(ip+5120<=op||op+1024<=ip))return reject('REGION');
const input=new Uint32Array(mem,ip,1280);for(let i=0;i<n;i++)input.set(rows[i],i*5);
if(e.av384_execute(n)!==n)throw Error('EXECUTION');const results=Array.from(new Uint32Array(e.memory.buffer,op,n));if(results.some((v,i)=>v!==expected[i])){mismatches++;throw Error('PARITY')}accepted++;return {ok:true,results,authority:'ADVISORY_ONLY'};}catch(e){latched=true;return reject(String(e.message||e));}finally{busy=false}}
return {execute,status:()=>({busy,latched,accepted,rejected,mismatches,capacity:256,authority:'ADVISORY_ONLY'})}}
return {create};});
