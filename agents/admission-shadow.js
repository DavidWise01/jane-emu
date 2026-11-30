(function(root){'use strict';
function create(reference,wasm){
 for(const k of ['offer','begin','complete','status'])if(typeof wasm[k]!=='function')throw Error('missing WASM export '+k);
 let hold=null,count=0;const receipts=[];
 function state(){const s=reference.status();return [s.pending,s.accepted,s.acknowledged,s.rejected,+s.active]}
 function check(){const a=state(),b=[0,1,2,3,4].map(i=>wasm.status(i));if(a.some((x,i)=>x!==b[i]))throw Error('state divergence');}
 check();
 function transition(op,args,expected,encode){if(hold||receipts.length===1024)return {ok:false,reason:hold||'RECEIPT CAPACITY'};let a,b;try{a=reference[op](...args);b=wasm[op](...encode);if(expected(a)!==b)throw Error('return divergence');check();count++;receipts.push(Object.freeze({sequence:count,op,reference:expected(a),shadow:b,state:Object.freeze(state())}));return {ok:true,value:a}}catch(e){hold=String(e.message||e);receipts.push(Object.freeze({sequence:count+1,op,reason:hold}));return {ok:false,reason:hold}}}
 return Object.freeze({
 offer(f){if(typeof f!=='number')return {ok:false,reason:'INVALID TYPE'};return transition('offer',[f],a=>+a,[f])},
 begin(f,e,v){if(typeof f!=='number'||typeof e!=='number'||typeof v!=='boolean')return {ok:false,reason:'INVALID TYPE'};return transition('begin',[f,e,v],a=>a?.sequence??0,[f,e,+v])},
 complete(s,k){if(typeof s!=='number'||typeof k!=='boolean')return {ok:false,reason:'INVALID TYPE'};return transition('complete',[s,k],a=>+a,[s,+k])},
 status(){return {mode:hold?'HOLD':receipts.length===1024?'CAPACITY HOLD':'SHADOW',count,hold,reference:reference.status(),capacity:1024}},
 export(){return receipts.map(x=>({...x,state:x.state?[...x.state]:undefined}))}
 });
}
root.JaneAdmissionShadow={create};
})(typeof module==='object'?module.exports:globalThis);
