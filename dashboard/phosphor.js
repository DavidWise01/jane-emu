/* AV-PHOSPHOR-01: visual-only observer mirrors, one existing NES core. */
(()=>{'use strict';
 const host=document.getElementById('chrome-roster'),frame=document.getElementById('game');
 if(!host||!frame)return;
 document.body.classList.add('phosphor-arcade');
 const panel=document.createElement('section');
 panel.className='phosphor-observers';
 panel.setAttribute('aria-label','Three observer visual palettes');
 panel.innerHTML='<h2>◉ AGENT OBSERVER VIEWS <button id="phos-toggle" type="button" aria-pressed="true" style="float:right;background:#112b18;color:#9cff9d;border:1px solid #5aed63;font:700 10px monospace;padding:3px 7px;cursor:pointer">OBSERVERS ON</button></h2>'+
  [['Jane','ORANGE','#ff942f'],['Toph','BLACK ON GREEN','#5cff6b'],['Patricia','BLUE','#4aa6ff']]
  .map(([name,mode,color],i)=>'<article class="phos-card" style="--phos-color:'+color+'"><div class="phos-head"><span>'+name.toUpperCase()+'</span><small>'+mode+' · OBSERVER</small></div><canvas class="phos-view" width="160" height="140" data-phos="'+i+'" aria-label="'+name+' colorized NES observation"></canvas></article>').join('')+
  '<div class="phos-foot"><label for="phos-rate">Observer sampling: </label><select id="phos-rate" aria-label="Observer sampling rate" style="background:#081c10;color:#b7ffbf;border:1px solid #4ccf69"><option value="2000">0.5/s</option><option value="1000">1/s</option><option value="500" selected>2/s</option></select></div><div class="phos-foot" id="phos-status">Awaiting a browser NES canvas. Views are colorized copies, not independent game sessions.</div>';
 host.insertBefore(panel,host.firstChild);
 const outputs=[...panel.querySelectorAll('canvas')],contexts=outputs.map(c=>c.getContext('2d',{willReadFrequently:true}));
 const temp=document.createElement('canvas');temp.width=160;temp.height=140;
 const tc=temp.getContext('2d',{willReadFrequently:true});let source=null,lastFrame=-1,enabled=true;
 const toggle=panel.querySelector('#phos-toggle');
 toggle.addEventListener('click',()=>{
   enabled=!enabled;
   toggle.setAttribute('aria-pressed',String(enabled));
   toggle.textContent=enabled?'OBSERVERS ON':'OBSERVERS OFF';
   panel.querySelectorAll('.phos-view').forEach(canvas=>{canvas.style.opacity=enabled?'1':'.32'});
   document.getElementById('phos-status').textContent=enabled?'Observer captures resumed · one shared NES':'Observer capture paused · NES remains active';
   if(enabled){lastFrame=-1;tick()}
 });
 const palettes=[[255,137,30],[82,255,99],[45,153,255]];
 function findSource(){
  try{
   const doc=frame.contentDocument;
   if(!doc)return null;
   // Prefer the actual 256×240/256×224 NES picture over any large diagnostics canvas.
   const choices=[...doc.querySelectorAll('canvas')].filter(c=>{
     if(c.width<200||c.height<180||c.width/c.height<0.9||c.width/c.height>1.45)return false;
     const rect=c.getBoundingClientRect();
     const style=doc.defaultView.getComputedStyle(c);
     return rect.width>30&&rect.height>30&&style.display!=='none'&&style.visibility!=='hidden';
   });
   const score=c=>Math.abs(c.width-256)+Math.abs(c.height-240)+Math.abs(c.width/c.height-256/240)*150;
   return choices.sort((a,b)=>score(a)-score(b))[0]||null;
  }catch(_){return null}
 }
 function tintMain(c){
  if(c&&c.dataset.janePhosphor!=='1'){
    c.dataset.janePhosphor='1';
    c.style.setProperty('filter','grayscale(1) sepia(1) saturate(8) hue-rotate(58deg) brightness(1.22)','important');
    c.style.setProperty('image-rendering','pixelated','important');
  }
 }
 function tick(){
  if(document.hidden||!enabled)return;
  source=findSource();
  if(!source){document.getElementById('phos-status').textContent='Awaiting original NES canvas · load a locally owned .nes file';return}
  tintMain(source);
  const frameNum=Number(document.getElementById('frames')?.textContent);
  if(Number.isFinite(frameNum)&&frameNum===lastFrame&&lastFrame>0)return;
  lastFrame=frameNum;
  try{
   tc.drawImage(source,0,0,temp.width,temp.height);
   const base=tc.getImageData(0,0,temp.width,temp.height);
   for(let k=0;k<3;k++){
     const ctx=contexts[k];if(!ctx)continue;
     const img=new ImageData(new Uint8ClampedArray(base.data),temp.width,temp.height);
     const d=img.data,col=palettes[k];
     for(let p=0;p<d.length;p+=4){
       const y=(d[p]*54+d[p+1]*183+d[p+2]*19)>>8;
       const v=y<19?0:Math.min(255,Math.round((y-12)*1.27));
       d[p]=col[0]*v/255;d[p+1]=col[1]*v/255;d[p+2]=col[2]*v/255;d[p+3]=255;
     }
     ctx.putImageData(img,0,0);
   }
   document.getElementById('phos-status').textContent='One shared NES source · 3 palette transforms · observation only';
  }catch(err){document.getElementById('phos-status').textContent='Observer capture unavailable: '+String(err.message||err)+' · NES gameplay remains unaffected'}
 }
 // Operator-selected bounded read-only sampling. No writes to NES RAM, input or clock.
 let timer=null;
 const rate=panel.querySelector('#phos-rate');
 function schedule(){if(timer!==null)clearInterval(timer);timer=setInterval(tick,Number(rate.value));}
 rate.addEventListener('change',()=>{schedule();lastFrame=-1;if(enabled)tick();});
 schedule();
 frame.addEventListener('load',()=>{source=null;lastFrame=-1;},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();},{passive:true});
 addEventListener('pagehide',()=>{if(timer!==null)clearInterval(timer);},{once:true});
 tick();
})();
