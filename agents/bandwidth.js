// Observation-only FIFO; accepted entries retained until explicit acknowledgement.
(function(root){'use strict';
function create(){
 const queue=[];let next=1,acked=0,rejected=0,active=false;
 return Object.freeze({
 offer(frame){if(!Number.isSafeInteger(frame)||frame<0||queue.length>=32||next===Number.MAX_SAFE_INTEGER){rejected++;return false}queue.push(Object.freeze({sequence:next++,frame}));return true},
 begin(fps,elapsed,visible){if(active||!visible||!Number.isFinite(fps)||fps<30||!Number.isFinite(elapsed)||elapsed<0||elapsed>24||!queue.length)return null;active=true;return queue[0]},
 complete(sequence,ok){if(!active||queue[0]?.sequence!==sequence)return false;active=false;if(ok===true){queue.shift();acked++}return ok===true},
 status(){return {pending:queue.length,accepted:next-1,acknowledged:acked,rejected,active,capacity:32}},
 pending(){return queue.map(x=>({...x}))}
 });
}
root.JaneBandwidth={create};
})(typeof module==='object'?module.exports:globalThis);
