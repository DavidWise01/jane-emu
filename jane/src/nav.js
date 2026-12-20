// NAV · hand Jane any game and she finds her way around it. Nothing in here knows the game: it sees pixels and presses buttons.
// The loop, in the user's notation:  {{ quad a · sector 1 · SEE  [[ quad b · sector 2 · ACT  (( quad c · sector 3 · REPEAT | quad d · sector 1 · REMEMBER / SEE | )) ]] }}
//   a·1 SEE      the screen becomes a cell: 16×15 blocks, 16 samples each, summed colour index in 127 levels (8 until v2.2: too coarse, see README). SEE also says where on the map the real console is.
//   b·2 ACT      in imagination: go back to a remembered cell with buttons never tried there and try one; when all are tried, keep the last button 3 times in 4. On the real console: the next step of the shortest known path.
//   c·3 REPEAT   hold it R frames, then let go S frames before looking (a game may draw before it moves; v2.2 found this); in imagination, L presses per visit
//   d·1 REMEMBER a map that is never thrown away: every cell with a save state, every press as cell → button → cell. SEE reads it (same sector: d feeds a).
// Recursive: every cell found is a new place to explore from, and the real console walks to the edge of what is known, which moves the edge.
// Cyclic: REMEMBER hands back to SEE. The walls | | are the edge between the imagined console and the real one: only button presses cross it.
const NAV_ACTIONS=[0,16,32,64,128,1,2,17,33,65,129];   // none · up down left right · A · B · A+direction   (START is the door test's job)
function navSee(frame,blind){ if(blind) return '-';   // known-bad: a blind eye sees one cell everywhere
  let s=''; for(let by=0;by<15;by++) for(let bx=0;bx<16;bx++){ let t=0; for(let k=0;k<16;k++) t+=frame[(by*16+(k>>2)*4+1)*256+bx*16+(k&3)*4+1]&63; s+=String.fromCharCode(48+(t>>3)); }   // 127 levels (v2.2): at 8 levels a small sprite could vanish into a block's level, and two places shared one cell
  return s; }
class Navigator{
  constructor(sim,opt={}){ this.sim=sim; this.R=opt.repeat||8; this.S=opt.settle==null?1:opt.settle; this.L=opt.steps||16; this.stick=opt.stick==null?.75:opt.stick; this.blind=!!opt.blind; this.noReturn=!!opt.noReturn;
    this.rng=opt.rng||Math.random; this.liar=!!opt.liar; this.map=new Map(); this.walked=new Set(); this.here=null; this.cur=null; this.spent=0; this.misses=0; this.steps=0; }
  remember(sig,state){ let c=this.map.get(sig); if(!c){ c={sig,s:state,n:0,out:new Map(),born:this.spent}; this.map.set(sig,c); } return c; }   // d·1
  see(state,frame){ const sig=navSee(frame,this.blind); this.remember(sig,state); this.here=sig; this.walked.add(sig); return sig; }   // a·1, real console
  untried(c){ return NAV_ACTIONS.filter(a=>!c.out.has(a)); }
  pick(){ let tot=0; const w=[]; for(const c of this.map.values()){ const u=NAV_ACTIONS.length-c.out.size; if(!u) continue; const x=u/(c.n+1); w.push([c,x]); tot+=x; }   // cells with buttons never tried there
    if(!w.length){ for(const c of this.map.values()){ const x=1/Math.sqrt(c.n+1); w.push([c,x]); tot+=x; } }   // all mapped: wander
    let r=this.rng()*tot; for(const [c,x] of w) if((r-=x)<=0) return c; return w[w.length-1][0]; }
  imagine(frames){ const n=this.sim; let spent=0;   // explore in the imagined console
    while(spent<frames&&this.map.size){
      if(!this.cur||this.cur.k>=this.L){ const c=this.pick(); c.n++; if(!this.noReturn||!this.cur) n.load(c.s); this.cur={k:0,from:c.sig,a:0}; }
      const cur=this.cur, u=this.untried(this.map.get(cur.from));   // b·2: a button never pressed here first; otherwise keep the last one 3 times in 4
      if(u.length) cur.a=u[Math.floor(this.rng()*u.length)]; else if(cur.k===0||this.rng()>this.stick) cur.a=NAV_ACTIONS[Math.floor(this.rng()*NAV_ACTIONS.length)];
      n.pads[0]=cur.a; for(let i=0;i<this.R;i++) n.runFrame(); n.pads[0]=0; for(let i=0;i<this.S;i++) n.runFrame(); spent+=this.R+this.S; cur.k++;   // c·3, then let go S frames so the screen catches up
      const sig=navSee(n.frame,this.blind); const had=this.map.has(sig); this.remember(sig,had?null:n.save());   // d·1 → a·1
      this.map.get(cur.from).out.set(this.liar?NAV_SHIFT(cur.a):cur.a,sig); cur.from=sig; }   // known-bad liar: writes down the wrong button
    this.spent+=spent; return spent; }
  route(){ // shortest known presses from where the real console is to the nearest cell it has never stood on
    if(!this.here) return null; const prev=new Map([[this.here,null]]), q=[this.here];
    for(let i=0;i<q.length;i++){ const s=q[i]; if(!this.walked.has(s)){ const path=[]; let x=s; while(prev.get(x)){ const [p,a]=prev.get(x); path.unshift({a,to:x}); x=p; } return path; }
      for(const [a,t] of this.map.get(s).out) if(!prev.has(t)){ prev.set(t,[s,a]); q.push(t); } }
    return null; } }
// ---- TRIO · three agents, one map, each checks the one before it ----
// The countdown {{ a -6 · b -4 · c -2 · d 0 · repeat }}: each agent spends 2 ticks per quad, 8 per lap, and the three start 2 ticks apart,
// so at any tick they stand in three different quads and at most one is at d. d = 0 is the only place the shared map is written.
//   a -6 SEE      pick a remembered place with buttons never tried there
//   b -4 ACT      pick the button
//   c -2 REPEAT   press it (and keep going, L presses) on my own console; write each result down as a CLAIM, not into the map
//   d  0 REMEMBER re-press every claim the agent before me handed over, on my console; what lands the same goes into the map; pass my claims on
// Ring: agent 0's claims are checked by 1, 1's by 2, 2's by 0. Nobody writes the map unchecked.
function NAV_SHIFT(a){ return NAV_ACTIONS[(NAV_ACTIONS.indexOf(a)+1)%NAV_ACTIONS.length]; }
const TRIO_COUNTDOWN=['-6','-4','-2','0'];
class Trio extends Navigator{
  constructor(sims,opt={}){ super(sims[0],opt); this.t=0; this.pend=new Set(); this.L=opt.steps||4; this.dLog=[];
    this.agents=sims.map((sim,k)=>({k,sim,name:(opt.names||['A','B','C'])[k],cur:null,claims:[],inbox:[],made:0,ok:0,bad:0,checked:0,liar:opt.liar===k,quad:0,trace:[]})); }
  phase(k){ return (this.t+2*k)%8; }
  nothingLeft(){ for(const c of this.map.values()) if(c.out.size<NAV_ACTIONS.length) return false; return true; }
  imagine(frames){ let spent=0; if(!this.map.size) return 0;
    let idle=0;
    while(spent<frames&&idle<16){ let atD=0, before=spent;
      for(const ag of this.agents){ const p=this.phase(ag.k); ag.quad=p>>1; if(p&1) continue; if(p===6) atD++; spent+=this.quad(ag,p); }
      this.dLog.push(atD); if(this.dLog.length>64) this.dLog.shift(); this.maxD=Math.max(this.maxD||0,atD); this.t++; idle=spent>before?0:idle+1; }   // two idle laps: stop, never spin
    this.spent+=spent; return spent; }
  quad(ag,p){ const n=ag.sim, R=this.R; if(p!==0&&!ag.cur) return 0;   // joins at its first a -6
    if(ag.trace.length<16) ag.trace.push(TRIO_COUNTDOWN[p>>1]);
    if(p===0){ const c=this.pick(); c.n++; ag.cur={from:c.sig,s:c.s,a:0}; return 0; }   // a -6 SEE
    if(p===2){ const c=this.map.get(ag.cur.from), u=this.untried(c).filter(a=>!this.pend.has(c.sig+'|'+a));   // b -4 ACT: never a button someone already claimed here
      const free=u.length?u:NAV_ACTIONS.filter(a=>!this.pend.has(c.sig+'|'+a)&&!c.out.has(a));
      ag.cur.a=free.length?free[Math.floor(this.rng()*free.length)]:(this.nothingLeft()?NAV_ACTIONS[Math.floor(this.rng()*NAV_ACTIONS.length)]:null); return 0; }   // all tried everywhere: wander
    if(p===4){ let spent=0, from=ag.cur.from, a=ag.cur.a; if(a==null) return 0; n.load(ag.cur.s);   // c -2 REPEAT: claims only, never into ground already mapped or claimed
      for(let i=0;i<this.L;i++){ n.pads[0]=a; for(let f=0;f<R;f++) n.runFrame(); n.pads[0]=0; for(let f=0;f<this.S;f++) n.runFrame(); spent+=R+this.S; const to=navSee(n.frame,this.blind);
        const w=ag.liar?NAV_SHIFT(a):a; ag.claims.push({from,a:w,to}); this.pend.add(from+'|'+w); ag.made++; from=to;
        const c=this.map.get(to); let u=c?this.untried(c):NAV_ACTIONS.slice(); u=u.filter(x=>!this.pend.has(to+'|'+x));
        if(!u.length) break; a=(u.includes(a)&&this.rng()<this.stick)?a:u[Math.floor(this.rng()*u.length)]; }
      return spent; }
    let spent=0; const prev=this.agents[(ag.k+this.agents.length-1)%this.agents.length];   // d 0 REMEMBER: check the agent before me
    for(const cl of ag.inbox){ this.pend.delete(cl.from+'|'+cl.a); const c=this.map.get(cl.from); ag.checked++; if(!c){ prev.bad++; continue; }
      if(c.out.has(cl.a)){ this.dup=(this.dup||0)+1; if(c.out.get(cl.a)===cl.to) prev.ok++; else prev.bad++; continue; }   // the map holds only checked entries: compare, no press
      n.load(c.s); n.pads[0]=cl.a; for(let f=0;f<R;f++) n.runFrame(); n.pads[0]=0; for(let f=0;f<this.S;f++) n.runFrame(); spent+=R+this.S; const to=navSee(n.frame,this.blind);
      if(to===cl.to){ prev.ok++; this.remember(to,this.map.has(to)?null:n.save()); c.out.set(cl.a,to); } else prev.bad++; }
    ag.inbox=[]; this.agents[(ag.k+1)%this.agents.length].inbox.push(...ag.claims); ag.claims=[]; return spent; } }
if(typeof module!=='undefined') module.exports={Navigator,Trio,navSee,NAV_ACTIONS,NAV_SHIFT,TRIO_COUNTDOWN};
