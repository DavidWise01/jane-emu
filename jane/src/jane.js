// JANE · an agent that reads only the console's 2 KB of RAM. No game-specific addresses are written in here.
// DISCOVER: from one save state she plays each move, rewinds, plays the next; RAM bytes that differ only because of what she did become goals.
// PLAN (slow, careful): before acting she imagines every move a short way ahead from a save state and scores the result on those goals.
// CUBIT (fast): a small neural net, four quads of hidden units around one output layer, learns to copy the planner so it can act at once.
'use strict';
const BTN={A:1,B:2,SELECT:4,START:8,UP:16,DOWN:32,LEFT:64,RIGHT:128};
const hold=(b,on,off)=>[...Array(on).fill(b),...Array(off).fill(0)];
const POLICIES=[ // held presses: the console reads a button only when it is held long enough for the game to see it
  {name:'wait',  pat:[0]},
  {name:'body A',pat:hold(BTN.A,8,8)},
  {name:'body B',pat:hold(BTN.B,8,8)},
  {name:'face A',pat:hold(BTN.UP|BTN.A,8,8)},
  {name:'face B',pat:hold(BTN.UP|BTN.B,8,8)},
  {name:'left',  pat:hold(BTN.LEFT,10,6)},
  {name:'right', pat:hold(BTN.RIGHT,10,6)},
  {name:'block', pat:[BTN.DOWN]},
];   /* the live list: old Jane's moves without 'mash' (fair test: mash removal costs -0.7 ± 1.0; shorter look-ahead costs -30) */
const PLAYBOOK=[
  {name:'mash',  pat:[BTN.A,0,BTN.B,0]},
  // from the guides (read 2026-12-10): dodge his punch, then counter while he is open; duck and counter; START throws the star uppercut once a star is earned
  {name:'dodge L + counter',pat:[...hold(BTN.LEFT,6,18),...hold(BTN.UP|BTN.A,8,4),...hold(BTN.UP|BTN.B,8,4),...hold(BTN.UP|BTN.A,8,8)]},
  {name:'dodge R + counter',pat:[...hold(BTN.RIGHT,6,18),...hold(BTN.UP|BTN.B,8,4),...hold(BTN.UP|BTN.A,8,4),...hold(BTN.UP|BTN.B,8,8)]},
  {name:'duck + counter',pat:[...hold(BTN.DOWN,4,4),...hold(BTN.DOWN,4,14),...hold(BTN.A,8,4),...hold(BTN.B,8,4),...hold(BTN.A,8,4)]},
  {name:'star uppercut',pat:hold(BTN.START,8,8)}];   /* kept, switched off: at a 64-128 frame window it did not beat old Jane (fair test) */
class Cubit{ // inputs -> 4 quads x Q tanh units -> softmax over the moves; plain SGD with momentum
  constructor(nIn,nOut,Q=6,seed=7){ let s=seed>>>0; const r=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296-.5)*.4;
    this.nIn=nIn; this.nH=4*Q; this.nOut=nOut; this.W1=Float32Array.from({length:this.nH*nIn},r); this.b1=new Float32Array(this.nH);
    this.W2=Float32Array.from({length:nOut*this.nH},r); this.b2=new Float32Array(nOut); this.h=new Float32Array(this.nH); this.p=new Float32Array(nOut);
    this.v1=new Float32Array(this.W1.length); this.v2=new Float32Array(this.W2.length); this.seen=0; this.hits=[]; }
  forward(x){ const {nIn,nH,nOut,W1,b1,W2,b2,h,p}=this; for(let j=0;j<nH;j++){ let a=b1[j]; for(let i=0;i<nIn;i++) a+=W1[j*nIn+i]*x[i]; h[j]=Math.tanh(a); }
    let mx=-1e9; for(let k=0;k<nOut;k++){ let a=b2[k]; for(let j=0;j<nH;j++) a+=W2[k*nH+j]*h[j]; p[k]=a; if(a>mx) mx=a; } let z=0; for(let k=0;k<nOut;k++){ p[k]=Math.exp(p[k]-mx); z+=p[k]; } for(let k=0;k<nOut;k++) p[k]/=z; return p; }
  pick(x){ const p=this.forward(x); let b=0; for(let k=1;k<p.length;k++) if(p[k]>p[b]) b=k; return b; }
  learn(x,target,lr=.05){ const guess=this.pick(x); this.hits.push(guess===target?1:0); if(this.hits.length>200) this.hits.shift();
    const {nIn,nH,nOut,W1,b1,W2,b2,h,p,v1,v2}=this; const dh=new Float32Array(nH);
    for(let k=0;k<nOut;k++){ const g=p[k]-(k===target?1:0); for(let j=0;j<nH;j++){ dh[j]+=g*W2[k*nH+j]; const q=k*nH+j; v2[q]=.9*v2[q]+g*h[j]; W2[q]-=lr*v2[q]; } b2[k]-=lr*g; }
    for(let j=0;j<nH;j++){ const g=dh[j]*(1-h[j]*h[j]); if(!g) continue; for(let i=0;i<nIn;i++){ const q=j*nIn+i; v1[q]=.9*v1[q]+g*x[i]; W1[q]-=lr*v1[q]; } b1[j]-=lr*g; } this.seen++; }
  agreement(){ return this.hits.length?this.hits.reduce((a,b)=>a+b,0)/this.hits.length:0; }
  quadEnergy(){ const Q=this.nH/4, e=[0,0,0,0]; for(let j=0;j<this.nH;j++) e[Math.floor(j/Q)]+=Math.abs(this.h[j])/Q; return e; } }

class Jane{
  get cur(){ return this._cur||0; }
  set cur(v){ this._cur=v; this.t0=this.t||0; this.busy=(this.t||0)+Math.max(this.every||16,this.P[v]?this.P[v].pat.length:16); }   /* a chosen move plays from its first frame to its last */
  due(){ return (this.t||0)>=(this.busy||0); }
  pad(){ const pat=this.P[this.cur].pat; return pat[((this.t||0)-(this.t0||0))%pat.length]; }
  constructor(nes,opt={}){ this.nes=nes; this.P=opt.policies||POLICIES; this.H=opt.horizon||32; this.every=opt.every||16; this.blind=!!opt.blind;
    this.goals=null; this.cur=0; this.t=0; this.mode=opt.mode||'plan'; this.feat=null; this.cubit=null; this.log=[]; this.lastScores=null; this.why=''; this.thinkFrames=0; }
  padFor(p,t){ const pat=this.P[p].pat; return pat[t%pat.length]; }
  rollout(S,p,frames){ const n=this.nes; n.load(S); for(let t=0;t<frames;t++){ n.pads[0]=this.padFor(p,t); n.runFrame(); } this.thinkFrames+=frames; return n.ram.slice(); }
  // DISCOVER: counterfactual RAM probes from several starting points
  discover(starts=4,len=240){ const n=this.nes, S0=n.save(), has=(p,m)=>this.P[p].pat.some(x=>x&m), ids=this.P.map((_,p)=>p);
    const attack=ids.filter(p=>has(p,BTN.A|BTN.B)), guard=ids.filter(p=>!has(p,BTN.A|BTN.B)&&has(p,BTN.LEFT|BTN.RIGHT|BTN.DOWN));
    const ev=new Map(), bump=(b,k,d)=>{ const e=ev.get(b)||{up:0,dn:0,idleMoved:0,guardUp:0,idleDn:0,span:1}; e[k]++; e.span=Math.max(e.span,Math.abs(d)); ev.set(b,e); };
    for(let s=0;s<starts;s++){ n.load(S0); for(let k=0;k<s*45;k++){ n.pads[0]=0; n.runFrame(); } const S=n.save(), r0=n.ram.slice();
      const idle=this.rollout(S,0,len), atk=attack.map(p=>this.rollout(S,p,len)), grd=guard.map(p=>this.rollout(S,p,len));
      for(let b=0;b<2048;b++){ if(b>=0x100&&b<0x200) continue; // the stack is not a goal
        if(idle[b]!==r0[b]){ bump(b,'idleMoved',idle[b]-r0[b]); if(idle[b]<r0[b]) bump(b,'idleDn',idle[b]-r0[b]); }
        if(atk.some(r=>r[b]>idle[b])&&!atk.some(r=>r[b]<idle[b])) bump(b,'up',Math.max(...atk.map(r=>r[b]-idle[b])));
        if(atk.some(r=>r[b]<idle[b])&&!atk.some(r=>r[b]>idle[b])) bump(b,'dn',Math.min(...atk.map(r=>r[b]-idle[b])));
        if(grd.some(r=>r[b]>idle[b])&&idle[b]<r0[b]) bump(b,'guardUp',1); } }
    n.load(S0); const need=Math.max(2,starts-1), G={gain:[],theirs:[],mine:[]}; this.span={}; this.evidence={};
    for(const [b,e] of ev){ this.span[b]=e.span; this.evidence[b]=e;
      if(e.up>=need&&e.idleMoved===0) G.gain.push(b); else if(e.dn>=need&&e.idleMoved===0) G.theirs.push(b); else if(e.guardUp>=need-1&&e.idleDn>=need-1) G.mine.push(b); }
    if(!attack.length) return this.goals={gain:[],theirs:[],mine:[]};
    this.goals=G; this.pokeTest(attack,len); n.load(S0); return this.goals; }
  // POKE: zero a "theirs" byte in an imagined copy; if Jane's own attacks then stop scoring, the byte was her fuel, not their health
  pokeTest(attack,len){ const n=this.nes, S=n.save(), G=this.goals; if(!G.gain.length) return; this.pokes={};
    const gainOf=r=>G.gain.reduce((a,b)=>a+Math.max(0,r[b]-S.ram[b]),0);
    const base=attack.map(p=>gainOf(this.rollout(S,p,len))), best=attack[base.indexOf(Math.max(...base))], b0=Math.max(...base); if(b0<=0) return;
    for(const b of [...G.theirs]){ n.load(S); n.ram[b]=0; const P=n.save(); const g=gainOf(this.rollout(P,best,len)); this.pokes[b]=g/b0;
      if(g<=0.25*b0){ G.theirs=G.theirs.filter(x=>x!==b); G.mine.push(b); } }
    n.load(S); }
  score(r0,r){ if(this.blind) return 0; const g=this.goals; if(!g) return 0; let s=0; const sp=this.span||{}, d=b=>(r[b]-r0[b])/(sp[b]||1);
    for(const b of g.gain) s+=d(b); for(const b of g.theirs) s-=d(b); for(const b of g.mine) s+=d(b); return s; }
  features(){ const r=this.nes.ram; if(!this.feat){ const all=[...(this.goals?Object.values(this.goals).flat():[])]; for(let b=0;all.length<48&&b<0x100;b++) if(!all.includes(b)) all.push(b); this.feat=all.slice(0,48); }
    return Float32Array.from(this.feat,b=>r[b]/255); }
  // PLAN: imagine every move H frames ahead; pick the best, ties go to the move already in play
  plan(){ const n=this.nes, S=n.save(), r0=n.ram.slice(); const sc=this.P.map((_,p)=>this.score(r0,this.rollout(S,p,this.H))); n.load(S);
    let best=this.cur; for(let p=0;p<sc.length;p++) if(sc[p]>sc[best]) best=p; this.lastScores=sc; return best; }
  // the same plan, done a slice at a time so a page can keep drawing: returns true when the choice is made
  planBegin(){ const n=this.nes; this.pl={S:n.save(),r0:n.ram.slice(),p:0,t:0,sc:new Array(this.P.length).fill(0)}; n.load(this.pl.S); }
  planWork(frames){ const n=this.nes, pl=this.pl; while(frames-->0){ n.pads[0]=this.padFor(pl.p,pl.t); n.runFrame(); this.thinkFrames++; pl.t++;
      if(pl.t>=this.H){ pl.sc[pl.p]=this.score(pl.r0,n.ram); pl.p++; pl.t=0; n.load(pl.S); if(pl.p>=this.P.length){ let best=this.cur; for(let q=0;q<pl.sc.length;q++) if(pl.sc[q]>pl.sc[best]) best=q; this.lastScores=pl.sc; this.pl=null; this.chosen=best; return true; } } }
    return false; }
  step(){ const n=this.nes; if(this.due()){ const x=this.features(); if(!this.cubit) this.cubit=new Cubit(x.length,this.P.length);
      if(this.mode==='plan'){ const p=this.plan(); this.cubit.learn(x,p); this.cur=p; this.why='imagined '+this.P.map((q,i)=>q.name+' '+this.lastScores[i]).join(' · '); }
      else if(this.mode==='cubit'){ this.cur=this.cubit.pick(x); this.why='cubit, no imagining'; }
      else if(this.mode==='random'){ this.cur=(Math.imul(this.t+1,2654435761)>>>0)%this.P.length; this.why='random'; }
      else { this.cur=0; this.why='waiting'; } }
    n.pads[0]=this.pad(); this.t++; }
}
if(typeof module!=='undefined') module.exports={PLAYBOOK,Jane,Cubit,POLICIES,BTN};
