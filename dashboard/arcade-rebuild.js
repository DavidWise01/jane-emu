/* Jane EMU fresh arcade presentation. No additional NES instance and no input interception. */
(()=>{'use strict';
 const game=document.getElementById('game'),roster=document.getElementById('chrome-roster'),stage=document.querySelector('.stage-panel .game');
 const head=document.querySelector('body>header'),main=document.querySelector('body>main');
 if(!game||!roster||!stage||!head||!main)return;
 document.body.classList.add('jane-rebuild');
 // Preserve the existing DOM and scripts for NES/agent operations, while replacing visible roster.
 const nav=document.createElement('nav');nav.className='jr-nav';nav.setAttribute('aria-label','Arcade sections');
 nav.innerHTML='<a href="./arena.html" aria-current="page">🎮 ARCADE</a><a href="#chrome-roster">◉ OBSERVERS</a><a href="#chrome-advanced">⚒ TOOLS</a><a href="./">▣ LIBRARY</a><a href="./custody-status.html">⚙ SETTINGS</a>';
 head.appendChild(nav);
 const label=document.createElement('div');label.className='jr-top';label.textContent='NES · MULTI-AGENT ANALYSIS';head.appendChild(label);
 const overlay=document.createElement('div');overlay.className='jr-empty';overlay.textContent='LOAD A .NES CARTRIDGE';stage.appendChild(overlay);
 const frameCounter=document.getElementById('frames');
 if(frameCounter){const syncOverlay=()=>{if(Number(frameCounter.textContent)>0)overlay.hidden=true};const observer=new MutationObserver(syncOverlay);observer.observe(frameCounter,{childList:true,characterData:true,subtree:true});addEventListener('pagehide',()=>observer.disconnect(),{once:true});syncOverlay();}
 const section=document.createElement('section');section.className='jr-observer-stack';section.setAttribute('aria-label','Color-coded observer previews');
 section.innerHTML='<div class="jr-observer-title"><span>◉ AGENT OBSERVER VIEWS</span><button type="button" id="jr-on" aria-pressed="true">OBSERVERS ON</button></div>'+
 [['JANE','ORANGE VISION','#ff962c'],['TOPH','BLACK ON GREEN','#56ff72'],['PATRICIA','BLUE VISION','#439fff']]
 .map(([n,m,color],i)=>'<article class="jr-card" style="--actor:'+color+'"><div class="jr-card-head"><strong>'+n+'</strong><small>OBS · '+m+'</small></div><div class="jr-card-content"><canvas class="jr-canvas" width="160" height="140" data-actor="'+i+'" aria-label="'+n+' NES color observation"></canvas><div class="jr-card-info"><span>MODE: VISION</span><span>TINT: '+(i===1?'GREEN':i===0?'ORANGE':'BLUE')+'</span><span>CONTRAST: '+(i===1?'HIGH':i===0?'+10%':'+12%')+'</span><div class="jr-meter"></div></div></div></article>').join('')+
 '<div class="jr-controls"><label for="jr-rate">Observer sampling</label><select id="jr-rate"><option value="2000">0.5/sec</option><option value="1000">1/sec</option><option value="500" selected>2/sec</option></select></div><div id="jr-status" class="jr-status" role="status">Waiting for local ROM. Same NES frames, three palettes.</div>';
 roster.prepend(section);
 const cvs=[...section.querySelectorAll('.jr-canvas')],ctxs=cvs.map(c=>c.getContext('2d',{willReadFrequently:true}));
 const sample=document.createElement('canvas');sample.width=160;sample.height=140;const sc=sample.getContext('2d',{willReadFrequently:true});
 const colors=[[255,134,26],[81,255,100],[55,156,255]];
 const status=section.querySelector('#jr-status'),button=section.querySelector('#jr-on'),rate=section.querySelector('#jr-rate');
 let on=true,timer=null,source=null,lastFrame=null;
 button.addEventListener('click',()=>{on=!on;button.setAttribute('aria-pressed',String(on));button.textContent=on?'OBSERVERS ON':'OBSERVERS OFF';cvs.forEach(c=>c.style.opacity=on?'1':'.25');status.textContent=on?'Capture resumed':'Capture suspended; NES continues';lastFrame=null;if(on)render();});
 function findScreen(){
  try{
   const doc=game.contentDocument;if(!doc)return null;
   const named=doc.getElementById('nesCanvas');if(named?.width>=200&&named?.height>=180)return named;
   const candidates=[...doc.querySelectorAll('canvas')].filter(c=>c.width>=200&&c.height>=180&&c.width/c.height>.9&&c.width/c.height<1.45);
   return candidates.sort((a,b)=>(Math.abs(a.width-256)+Math.abs(a.height-240))-(Math.abs(b.width-256)+Math.abs(b.height-240)))[0]||null;
  }catch(_){return null}
 }
 function ensureScreenStyle(c){
  if(c.dataset.jrTint==='1')return;c.dataset.jrTint='1';
  c.style.setProperty('filter','grayscale(1) sepia(1) saturate(10) hue-rotate(62deg) contrast(1.2) brightness(1.12)','important');
  c.style.setProperty('image-rendering','pixelated','important');
 }
 function render(){
  if(!on||document.hidden)return;
  source=findScreen();
  if(!source){status.textContent='Awaiting NES framebuffer · choose local .nes file';return}
  const counter=Number(document.getElementById('frames')?.textContent||0);
  ensureScreenStyle(source);
  // Do not imply ROM play when only a black start screen or static source is present.
  if(counter>0||window.JANE_RUNTIME_LAST?.state==='RUNNING')overlay.hidden=true;
  if(counter>0&&counter===lastFrame)return;lastFrame=counter;
  try{
   sc.drawImage(source,0,0,160,140);
   const frame=sc.getImageData(0,0,160,140);
   for(let j=0;j<3;j++){
    if(!ctxs[j])continue;
    const out=new ImageData(new Uint8ClampedArray(frame.data),160,140),d=out.data,color=colors[j];
    for(let p=0;p<d.length;p+=4){
     const lum=(d[p]*54+d[p+1]*183+d[p+2]*19)>>8;
     const v=lum<16?0:Math.min(255,Math.round((lum-12)*1.38));
     d[p]=color[0]*v/255;d[p+1]=color[1]*v/255;d[p+2]=color[2]*v/255;d[p+3]=255;
    }
    ctxs[j].putImageData(out,0,0);
   }
   status.textContent='One shared game framebuffer · visual transforms only';
  }catch(e){status.textContent='Observer preview unavailable: '+String(e?.message||e)+' · NES unaffected'}
 }
 function schedule(){if(timer!==null)clearInterval(timer);timer=setInterval(render,Number(rate.value));}
 rate.addEventListener('change',()=>{lastFrame=null;schedule();if(on)render()});
 game.addEventListener('load',()=>{source=null;lastFrame=null;overlay.hidden=false;},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();},{passive:true});
 addEventListener('pagehide',()=>{if(timer!==null)clearInterval(timer)},{once:true});
 schedule();render();
})();