/* ZERO ARCADE: one layout, one existing NES iframe, no added emulator. */
(()=>{'use strict';
function boot(){
const main=document.querySelector('body>main'),header=document.querySelector('body>header');
const grid=main?.querySelector('.grid'),toolbar=main?.querySelector('.toolbar'),stage=grid?.querySelector('.stage-panel'),game=document.getElementById('game'),roster=document.getElementById('chrome-roster');
if(!main||!header||!grid||!toolbar||!stage||!game||!roster){console.error('ZERO: missing original NES anchors; original view retained');return;}
document.body.classList.add('zero');
/* Original browser tests require clicking the real adaptive-budget and frame-sync
   checkboxes. Legacy cabinet presentation hides their shared parent. Re-expose
   that parent without cloning controls, firing events, or changing NES timing. */
const experimentHost=document.getElementById('av305-experiments');
if(experimentHost){
 experimentHost.style.setProperty('display','inline-flex','important');
 experimentHost.style.setProperty('visibility','visible','important');
 experimentHost.style.setProperty('flex-wrap','wrap','important');
 experimentHost.style.setProperty('min-height','30px','important');
 experimentHost.removeAttribute('hidden');
 /* Move the same node (not a clone) outside the legacy toolbar selector that
    hides it. Its original checkbox listeners and test labels remain intact. */
 const dock=document.createElement('section');
 dock.className='z-experiment-dock';
 dock.setAttribute('aria-label','NES experimental controls');
 dock.setAttribute('data-zero-dock','original-controls');
 dock.style.cssText='display:block!important;visibility:visible!important;padding:10px!important;background:#071a12!important;border:1px solid #398359!important;border-radius:9px!important;';
 const heading=document.createElement('strong');
 heading.textContent='04 / EXPERIMENTAL NES CONTROLS';
 heading.style.cssText='display:block;color:#a8ffc0;margin-bottom:7px;';
 dock.append(heading,experimentHost);
 main.append(dock);
}
const brand=document.createElement('div');brand.className='z-brand';brand.innerHTML='<strong>JANE<span>EMU</span></strong><small>THE PHOSPHOR ARCADE <b id="z-engine-state">● ROM NOT LOADED</b></small>';
const nav=document.createElement('nav');nav.className='z-nav';nav.innerHTML='<a href="./arena.html" aria-current="page">ARCADE</a><a href="../agents/">AGENTS</a><a href="./">ARCHIVE</a><a href="https://github.com/DavidWise01/jane-emu">SOURCE</a>';
header.prepend(brand);header.append(nav);
const title=stage.querySelector('.row');if(title){title.querySelector('h2').textContent='01 / LIVE NES · PHOSPHOR DISPLAY'}
stage.querySelector('.game').setAttribute('aria-label','Single real NES emulator framebuffer');
const words=document.createElement('div');words.className='z-legend';words.innerHTML='<span>ORIGINAL NES · SINGLE SESSION</span><span id="z-load-message">LOAD A LOCAL .NES CARTRIDGE TO PLAY</span>';
stage.querySelector('.game').after(words);
const obs=document.createElement('section');obs.className='z-observers';
obs.innerHTML='<div class="z-observer-head"><span>02 / OBSERVERS</span><button id="z-sample" type="button" aria-pressed="true">PREVIEWS ON</button></div>'+
[['JANE','ORANGE / HYDROGEN','#ff9c38'],['TOPH','GREEN / OXYGEN','#65ff82'],['PATRICIA','BLUE / NITROGEN','#54adff']]
.map((a,i)=>'<article class="z-observer" style="--z-actor:'+a[2]+'"><div class="z-observer-label"><b>'+a[0]+'</b><small>'+a[1]+'</small></div><canvas width="160" height="140" data-z-observer="'+i+'" aria-label="'+a[0]+' visual preview"></canvas><div class="z-observer-foot">SHARED FRAMEBUFFER · '+(i===0?'ORANGE':i===1?'GREEN':'BLUE')+' VIEW</div></article>').join('')+
'<p id="z-observer-status" role="status">Awaiting a local NES ROM · previews contain no simulated gameplay.</p>';
roster.prepend(obs);
const tools=document.getElementById('chrome-advanced');if(tools){tools.open=false;tools.classList.add('z-tools');}
const retained=document.createElement('div');retained.className='z-retained';main.append(retained);if(tools)retained.append(tools);
[...main.children].filter(c=>c!==toolbar&&c!==grid&&c!==retained&&!c.matches('[data-zero-dock]')).forEach(c=>retained.append(c));
const panel=document.createElement('div');panel.className='z-controls-title';panel.textContent='03 / REAL GAME CONTROLS';toolbar.prepend(panel);
const file=document.getElementById('romAll'),engineState=document.getElementById('z-engine-state'),loadMessage=document.getElementById('z-load-message');
let observedFrameCount=0,lastAdvanceTime=0;
function reportCartridge(){
 const selected=file?.files?.[0];const frames=Number(document.getElementById('frames')?.textContent||0);
 if(Number.isFinite(frames)&&frames>observedFrameCount){lastAdvanceTime=performance.now();}
 observedFrameCount=Number.isFinite(frames)?frames:0;
 const active=observedFrameCount>0&&performance.now()-lastAdvanceTime<3000;
 if(engineState)engineState.textContent=active?'● NES FRAMES ADVANCING':selected?'◌ CARTRIDGE SELECTED':observedFrameCount>0?'◌ NES FRAME COUNT IDLE':'○ ROM NOT LOADED';
 if(loadMessage)loadMessage.textContent=active?'NES FRAME COUNTER ADVANCING':selected?selected.name:observedFrameCount>0?'FRAME COUNTER IDLE':'LOAD A LOCAL .NES CARTRIDGE TO PLAY';
}
file?.addEventListener('change',()=>{observedFrameCount=0;lastAdvanceTime=0;previous=-1;ctx.forEach(c=>c?.clearRect(0,0,160,140));reportCartridge();});
const frameCounter=document.getElementById('frames');
const frameWatcher=frameCounter?new MutationObserver(reportCartridge):null;
if(frameCounter)frameWatcher.observe(frameCounter,{childList:true,subtree:true,characterData:true});
reportCartridge();
const cvs=[...obs.querySelectorAll('canvas')],ctx=cvs.map(c=>c.getContext('2d',{willReadFrequently:true}));const sampler=document.createElement('canvas');sampler.width=160;sampler.height=140;const sc=sampler.getContext('2d',{willReadFrequently:true});const status=document.getElementById('z-observer-status');const toggle=document.getElementById('z-sample');
let enabled=true,previous=-1;toggle.addEventListener('click',()=>{enabled=!enabled;toggle.textContent=enabled?'PREVIEWS ON':'PREVIEWS OFF';toggle.setAttribute('aria-pressed',String(enabled));status.textContent=enabled?'Preview sampling enabled':'Preview sampling disabled · emulator continues normally';});
function tick(){if(!enabled||document.hidden)return;try{
reportCartridge();
if(!file?.files?.length&&Number(document.getElementById('frames')?.textContent||0)===0){status.textContent='No ROM loaded · no frame sampling';return;}
const doc=game.contentDocument;if(!doc){status.textContent='Game iframe not yet accessible';return;}
const frame=doc.getElementById('nesCanvas')||[...doc.querySelectorAll('canvas')].find(c=>c.width>=200&&c.height>=180&&c.width/c.height<1.5);
if(!frame){status.textContent='Awaiting the NES framebuffer';return;}
const count=Number(document.getElementById('frames')?.textContent||0);if(count<=0||count===previous)return;previous=count;
sc.drawImage(frame,0,0,160,140);const src=sc.getImageData(0,0,160,140);const shades=[[255,149,47],[94,255,112],[70,164,255]];
ctx.forEach((out,i)=>{if(!out)return;const pixels=new Uint8ClampedArray(src.data);for(let j=0;j<pixels.length;j+=4){const l=(pixels[j]*54+pixels[j+1]*183+pixels[j+2]*19)>>8;const k=Math.max(0,Math.min(1,(l-10)/215));pixels[j]=shades[i][0]*k;pixels[j+1]=shades[i][1]*k;pixels[j+2]=shades[i][2]*k;pixels[j+3]=255;}out.putImageData(new ImageData(pixels,160,140),0,0);});
status.textContent='One NES framebuffer · three color observations · no duplicate emulation';
}catch(e){status.textContent='Preview unavailable: '+String(e.message||e)+' · main emulator unaffected';}}
const timer=setInterval(tick,750);window.addEventListener('pagehide',()=>{clearInterval(timer);frameWatcher?.disconnect();},{once:true});tick();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();