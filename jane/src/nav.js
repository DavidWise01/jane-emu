// NAV · hand Jane any game and she finds her way around it. Nothing in here knows the game: it sees pixels and presses buttons.
// The loop, in the user's notation:  {{ quad a · sector 1 · SEE  [[ quad b · sector 2 · ACT  (( quad c · sector 3 · REPEAT | quad d · sector 1 · REMEMBER / SEE | )) ]] }}
//   a·1 SEE      the screen becomes a cell: 16×15 blocks, 16 samples each, mean colour index in 8 levels. SEE also says where on the map the real console is.
//   b·2 ACT      in imagination: go back to a remembered cell with buttons never tried there and try one; when all are tried, keep the last button 3 times in 4. On the real console: the next step of the shortest known path.
//   c·3 REPEAT   hold it R frames; in imagination, L presses per visit
//   d·1 REMEMBER a map that is never thrown away: every cell with a save state, every press as cell → button → cell. SEE reads it (same sector: d feeds a).
// Recursive: every cell found is a new place to explore from, and the real console walks to the edge of what is known, which moves the edge.
// Cyclic: REMEMBER hands back to SEE. The walls | | are the edge between the imagined console and the real one: only button presses cross it.
const NAV_ACTIONS=[0,16,32,64,128,1,2,17,33,65,129];   // none · up down left right · A · B · A+direction   (START is the door test's job)
function navSee(frame,blind){ if(blind) return '-';   // known-bad: a blind eye sees one cell everywhere
  let s=''; for(let by=0;by<15;by++) for(let bx=0;bx<16;bx++){ let t=0; for(let k=0;k<16;k++) t+=frame[(by*16+(k>>2)*4+1)*256+bx*16+(k&3)*4+1]&63; s+=String.fromCharCode(48+(t>>7)); }
  return s; }
class Navigator{
  constructor(sim,opt={}){ this.sim=sim; this.R=opt.repeat||8; this.L=opt.steps||16; this.stick=opt.stick==null?.75:opt.stick; this.blind=!!opt.blind; this.noReturn=!!opt.noReturn;
    this.rng=opt.rng||Math.random; this.map=new Map(); this.walked=new Set(); this.here=null; this.cur=null; this.spent=0; this.misses=0; this.steps=0; }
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
      n.pads[0]=cur.a; for(let i=0;i<this.R;i++) n.runFrame(); spent+=this.R; cur.k++;   // c·3
      const sig=navSee(n.frame,this.blind); const had=this.map.has(sig); this.remember(sig,had?null:n.save());   // d·1 → a·1
      this.map.get(cur.from).out.set(cur.a,sig); cur.from=sig; }
    this.spent+=spent; return spent; }
  route(){ // shortest known presses from where the real console is to the nearest cell it has never stood on
    if(!this.here) return null; const prev=new Map([[this.here,null]]), q=[this.here];
    for(let i=0;i<q.length;i++){ const s=q[i]; if(!this.walked.has(s)){ const path=[]; let x=s; while(prev.get(x)){ const [p,a]=prev.get(x); path.unshift({a,to:x}); x=p; } return path; }
      for(const [a,t] of this.map.get(s).out) if(!prev.has(t)){ prev.set(t,[s,a]); q.push(t); } }
    return null; } }
if(typeof module!=='undefined') module.exports={Navigator,navSee,NAV_ACTIONS};
