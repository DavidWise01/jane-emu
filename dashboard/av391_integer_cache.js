/* AV-391S: bounded integer tuple cache; hash never grants equality. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.JaneAV391=api;})(globalThis,function(){'use strict';
function hash(op,args){let h=Math.imul(2166136261^op,16777619);for(const a of args)h=Math.imul(h^(a>>>0),16777619);return h>>>0}
function create(capacity=128,hashFn=hash){if(!Number.isInteger(capacity)||capacity<1||capacity>128)throw Error('capacity');const buckets=new Map(),fifo=[];let collisions=0;
function find(op,args){const h=hashFn(op,args)>>>0,b=buckets.get(h);if(!b)return null;for(const e of b){if(e.op===op&&e.args.length===args.length&&e.args.every((v,i)=>v===args[i]))return e;collisions++}return null}
function set(op,args,value){const old=find(op,args);if(old){old.value=value;return false}let evicted=false;if(fifo.length===capacity){const e=fifo.shift(),b=buckets.get(e.h);b.splice(b.indexOf(e),1);if(!b.length)buckets.delete(e.h);evicted=true}const h=hashFn(op,args)>>>0,e={h,op,args:args.slice(),value};if(!buckets.has(h))buckets.set(h,[]);buckets.get(h).push(e);fifo.push(e);return evicted}
return {find,set,clear(){buckets.clear();fifo.length=0},status:()=>({size:fifo.length,capacity,collisions})}}
return {create,hash};});
