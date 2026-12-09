/* Reference-layout v1 — DOM presentation only, NO emulator replacement. */
(()=>{'use strict';
 const head=document.querySelector('body.phosphor-arcade header'),pane=document.querySelector('.phosphor-observers');
 if(!head||!pane)return;
 if(!head.querySelector('.arcade-nav')){
  const nav=document.createElement('nav');nav.className='arcade-nav';nav.setAttribute('aria-label','Arcade navigation');
  nav.innerHTML='<a class="active" href="./arena.html">🎮 ARCADE</a><a href="#chrome-roster">◉ OBSERVERS</a><a href="#chrome-advanced">⚒ TOOLS</a><a href="./">▣ LIBRARY</a><a href="./custody-status.html">⚙ SETTINGS</a>';
  head.insertBefore(nav,head.querySelector('.art-brand')?.nextSibling||null);
  const label=document.createElement('div');label.className='arcade-top-label';label.textContent='NES · MULTI-AGENT ANALYSIS';head.appendChild(label);
 }
 for(const [i,card] of [...pane.querySelectorAll('.phos-card')].entries()){
  if(card.querySelector('.phos-card-body'))continue;
  const canvas=card.querySelector('.phos-view');if(!canvas)continue;
  const body=document.createElement('div');body.className='phos-card-body';
  canvas.parentNode.insertBefore(body,canvas);body.appendChild(canvas);
  const info=document.createElement('div');info.className='phos-info';
  const rows=i===0?['MODE: VISION','TINT: ORANGE','GAIN: +0%','CONTRAST: +10%']:i===1?['MODE: B/W','TINT: GREEN','THRESH: HIGH','INVERT: OFF']:['MODE: VISION','TINT: BLUE','GAIN: +5%','CONTRAST: +12%'];
  rows.forEach(s=>{const x=document.createElement('span');x.textContent=s;info.appendChild(x)});
  const meter=document.createElement('div');meter.className='phos-meter';meter.setAttribute('aria-hidden','true');info.appendChild(meter);body.appendChild(info);
 }
})();