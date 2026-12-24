// SEE · ACT · REACT (v4.0) -- the user: "scrap all `coded` nonsense, have her see, act, react only".
// Jane gets the picture on the screen and the 8 buttons. Nothing else: no copy of the game to imagine with, no reading the cartridge's
// memory, no rules about sprites, floors, doors, goals, rooms, routes or second thoughts. One loop, every beat (8 frames):
//   SEE    the screen, pixelated: 32 x 30 squares (one per 8x8 tile), each its commonest colour. That pattern is a VIEW.
//          (16 x 15 squares tested DEAD: her own sprite rarely changed a square, so walking looked like standing still)
//   ACT    press one button for 6 frames, let go for 2. Which one: the one her experience says leads somewhere she has seen least.
//   REACT  look again. How new is what she sees now (1/sqrt(times seen))? Write that back onto the view she was in and the button
//          she pressed (Q-learning: value = how new it led + 0.9 x the best value of where she landed). Nothing is scripted.
// What she knows lives in two tables: how many times she has seen each view, and the value of each button in each view.
const SAR_BTNS=[0x80,0x40,0x20,0x10,0x01,0x02,0x08,0x04], SAR_NAMES=['RIGHT','LEFT','DOWN','UP','A','B','START','SELECT'];
class SeeActReact{
  constructor(o={}){ this.beat=o.beat||8; this.hold=o.hold||6; this.alpha=o.alpha||0.3; this.gamma=o.gamma??0.9; this.eps=o.eps??0.2;   /* 1 beat in 5 is a random button: 0.05 tested worse (29.5 vs 41.3 maze cells over 4 seeds) */ this.policy=o.policy||'learn'; this.q0=1/(1-this.gamma);
    this.seen=new Map(); this.Q=new Map(); this.f=0; this.t=0; this.b=-1; this.view=null; this.grid=null; this.rs=(o.seed||13)>>>0;
    this.log=[]; this.newViews=[]; this.lastNovelty=0; this.lastChange=0; }
  rnd(){ this.rs=(this.rs*1103515245+12345)>>>0; return this.rs/4294967296; }
  // SEE
  look(frame){ const N=this.cells, g=new Uint8Array(960), h=new Uint8Array(64); for(let cy=0;cy<30;cy++) for(let cx=0;cx<32;cx++){ h.fill(0); let best=0,bc=0;
      for(let k=0;k<16;k++){ const c=frame[(cy*8+(k>>2)*2+1)*256+cx*8+(k&3)*2+1]&63; if(++h[c]>best){ best=h[c]; bc=c; } } g[cy*32+cx]=bc; }
    let hs=2166136261; for(let i=0;i<960;i++){ hs^=g[i]; hs=Math.imul(hs,16777619); } return {g,key:(hs>>>0).toString(36)}; }
  q(key){ let v=this.Q.get(key); if(!v){ v=new Float32Array(8).fill(this.q0); this.Q.set(key,v); } return v; }   // untried buttons look as good as anything can be: 1/(1-0.9) = 10
  // (starting at 1 tested DEAD: with 0.9 x the next best added every beat, no value could ever fall below 1, so nothing was learned)
  choose(key){ if(this.policy==='random'||this.rnd()<this.eps) return (this.rnd()*8)|0; const v=this.q(key); let b=0; for(let i=1;i<8;i++) if(v[i]>v[b]) b=i; return b; }
  // one frame: returns the pad byte to press
  frame(nes){ const ph=this.f%this.beat; this.f++;
    if(ph===0){ const now=this.look(nes.frame);
      if(this.view){ // REACT to the last beat
        const n=(this.seen.get(now.key)||0)+1; this.seen.set(now.key,n); if(n===1) this.newViews.push(this.t);
        let ch=0; for(let i=0;i<960;i++) if(now.g[i]!==this.grid[i]) ch++;
        const r=1/Math.sqrt(n), qn=this.q(now.key), best=Math.max(...qn), qs=this.q(this.view);
        qs[this.b]+=this.alpha*(r+this.gamma*best-qs[this.b]); this.lastNovelty=r; this.lastChange=ch/960;
        this.log.push([this.t,SAR_NAMES[this.b],+(ch/960).toFixed(3),n,+qs[this.b].toFixed(3)]); if(this.log.length>400) this.log.shift(); }
      else this.seen.set(now.key,(this.seen.get(now.key)||0)+1);
      // ACT
      this.view=now.key; this.grid=now.g; this.b=this.choose(now.key); this.t++; }
    return ph<this.hold?SAR_BTNS[this.b]:0; }
  // REACT, said in words: the last few beats
  say(k=6){ return this.log.slice(-k).map(([t,b,ch,n,q])=>'beat '+t+': I pressed '+b+'; '+Math.round(ch*100)+'% of what I see changed; '+(n===1?'I have never seen this before':'seen this '+n+' times')+'; '+b+' here is now worth '+q.toFixed(2)).join('\n'); }
  dump(){ return {v:4,seen:[...this.seen],Q:[...this.Q].map(([k,v])=>[k,[...v].map(x=>+x.toFixed(3))])}; }
  load(d){ if(!d||d.v!==4) return 0; for(const [k,n] of d.seen) this.seen.set(k,n); for(const [k,v] of d.Q) this.Q.set(k,Float32Array.from(v)); return d.Q.length; }
}
if(typeof module!=='undefined') module.exports={SeeActReact,SAR_BTNS,SAR_NAMES};
