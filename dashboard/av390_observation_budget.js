/* AV-390S: opt-in homeostatic observation budget; no gameplay authority. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.JaneAV390=api;})(globalThis,function(){'use strict';
function create(){let limit=256,good=0,changes=0;function update(q){if(!q||![q.pending,q.dropped,q.elapsedMs].every(x=>Number.isFinite(x)&&x>=0))return limit;const old=limit;if(q.dropped>0||q.pending>=192||q.elapsedMs>2){limit=Math.max(16,limit>>1);good=0}else if(q.pending<=32&&q.elapsedMs<=1){if(++good>=4){limit=Math.min(256,limit+16);good=0}}else good=0;if(old!==limit)changes++;return limit}return {update,status:()=>({limit,good,changes,min:16,max:256,authority:'OBSERVATION_ONLY'})}}
return {create};});
