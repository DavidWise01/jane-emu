(function(root){'use strict';
function create(w){
let committed={rows:[],next:1,acked:0,rejected:0,active:false},hold=null,receipts=[],last=0;
function fields(s){const a=[s.rows.length,s.next-1,s.acked,s.rejected,+s.active];for(let i=0;i<32;i++)a.push(s.rows[i]?.sequence??-1,s.rows[i]?.frame??-1);return a}
function compare(s,c){const a=fields(s);return a.every((v,i)=>v===w.inspect(c,i))}
if(w.receipt()!==0||w.phase()!==0||!compare(committed,0))throw Error('initial state mismatch');
function run(op,a,b=0,c=false){
 if(hold||receipts.length>=1024)return {ok:false,reason:hold||'CAPACITY'};
 if(typeof a!=='number'||typeof b!=='number'||typeof c!=='boolean')return {ok:false,reason:'TYPE'};
 const id=last+1,prior=fields(committed);const v=structuredClone(committed);let result=0;
 if(op===0){if(!Number.isSafeInteger(a)||a<0||v.rows.length===32||v.next===Number.MAX_SAFE_INTEGER)v.rejected++;else{v.rows.push({sequence:v.next++,frame:a});result=1}}
 else if(op===1){if(!v.active&&c&&Number.isFinite(a)&&a>=30&&Number.isFinite(b)&&b>=0&&b<=24&&v.rows.length){v.active=true;result=v.rows[0].sequence}}
 else if(op===2){if(v.active&&v.rows[0]?.sequence===a){v.active=false;if(c){v.rows.shift();v.acked++;result=1}}}
 try{if(w.prepare(id,op,a,b,+c)!==result||!compare(v,1)||!compare(committed,0))throw Error('candidate divergence');
 if(w.publish()!==1||w.phase()!==2||!compare(v,0))throw Error('publication divergence');
 let ack=false;try{ack=w.seal(id)===1}catch{}if(w.receipt()!==id||w.phase()!==0||!compare(v,0))throw Error('seal divergence');
 committed=v;last=id;receipts.push({id,previous:id-1,prior,op,a,b,c,result,fields:fields(v),acknowledgment:ack?'DIRECT':'RECONCILED'});return {ok:true,value:result};
 }catch(e){hold=String(e.message||e);let recovery='UNVERIFIED';try{if(w.phase()===2)w.rollback();else if(w.phase()===1)w.abort();if(w.receipt()===last&&w.phase()===0&&compare(committed,0))recovery='PRIOR VERIFIED';}catch{}receipts.push({op,reason:hold,recovery});return {ok:false,reason:hold}}
}
return Object.freeze({offer:f=>run(0,f),begin:(f,e,v)=>run(1,f,e,v),complete:(s,k)=>run(2,s,0,k),status:()=>({hold,last,committed:structuredClone(committed),receipts:receipts.length}),export:()=>structuredClone(receipts)});
}
root.JaneReceipt={create};
})(typeof module==='object'?module.exports:globalThis);
