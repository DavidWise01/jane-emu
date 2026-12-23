// NAV · hand Jane any game and she finds her way around it. The general planner sees pixels and presses buttons. RunRhythm is a separate cartridge-specific option.
// The loop, in the user's notation:  {{ quad a · sector 1 · SEE  [[ quad b · sector 2 · ACT  (( quad c · sector 3 · REPEAT | quad d · sector 1 · REMEMBER / SEE | )) ]] }}
//   a·1 SEE      the screen becomes a cell: 16×15 blocks, 16 samples each, summed colour index in 127 levels (8 until v2.2: too coarse, see README). SEE also says where on the map the real console is.
//   b·2 ACT      in imagination: go back to a remembered cell with buttons never tried there and try one; when all are tried, keep the last button 3 times in 4. On the real console: the next step of the shortest known path.
//   c·3 REPEAT   hold it R frames, then let go S frames before looking (a game may draw before it moves; v2.2 found this); in imagination, L presses per visit
//   d·1 REMEMBER a map that is never thrown away: every cell with a save state, every press as cell → button → cell. SEE reads it (same sector: d feeds a).
// Recursive: every cell found is a new place to explore from, and the real console walks to the edge of what is known, which moves the edge.
// Cyclic: REMEMBER hands back to SEE. The walls | | are the edge between the imagined console and the real one: only button presses cross it.
const NAV_ACTIONS=[0,16,32,64,128,1,2,17,33,65,129,18,34,66,130,8,4];   // none · up down left right · A · B · A+direction · B+direction (run) · START · SELECT
// v2.4: START and SELECT are hers too. Almost every game opens on a title screen that waits for START; without it she could play no real game.
const NAV_ACTIONS_V23=[0,16,32,64,128,1,2,17,33,65,129];   // the v2.3 set, kept only as the known-bad in tests
function navSee(frame,blind){ if(blind) return '-';   // known-bad: a blind eye sees one cell everywhere
  let s=''; for(let by=0;by<15;by++) for(let bx=0;bx<16;bx++){ let t=0; for(let k=0;k<16;k++) t+=frame[(by*16+(k>>2)*4+1)*256+bx*16+(k&3)*4+1]&63; s+=String.fromCharCode(48+(t>>3)); }   // 127 levels (v2.2): at 8 levels a small sprite could vanish into a block's level, and two places shared one cell
  return s; }
// ---- TRACK (v2.3): SEE by memory, not pixels, and only the memory YOU move. No reward anywhere.
// Probe from a saved moment: press nothing for 60 frames, and every byte that changes by itself (timers, animation, dice) is noise.
// Then press each button for one step: every byte that ends up different from pressing nothing is yours.
// Then press each button again after a short wait: a byte that comes out different depends on WHEN, not WHERE (scratch, stack), so it is not mine either.
// "Where am I" = the bytes that are yours and mostly hold still on their own.
// Last, a byte stays in "where am I" only if it is NEEDED TO PREDICT: drop it, and if places that now look alike never disagree
// about where a button leads (20+ comparisons, 0 disagreements), it was scratch, not place. The gate survives this; a scratch byte does not. Bytes with many values are read at 1/8 resolution.
// ---- VIEWER (v3.4, the user's "take the memory eye and have it actually view things"). The memory eye used to be a list of bytes
// she moves (Tracker); on SMB3 it tracked dozens of counters and every look was a new place (1,245 places, 20 stood on, 0 steps as
// predicted). The viewer reads the game the way its own memory describes it:
//   the ROOM  = the background tile maps (VRAM), minus the bytes that change by themselves (learned by standing still)
//   HER       = the sprite-table thing whose tiles moved the way she pressed (learned by pressing each direction)
//   PLACE KEY = room + her sprite's 8-px square. Other sprites (enemies, a walker) are things she sees, not part of where she is.
class Viewer{ constructor(){ this.vnoise=new Uint8Array(4096); this.votes=new Map(); this.probes=0; this.ver=0; this.mine=null; }
  update(){ let tn=0; for(const v of this.votes.values()) tn=Math.max(tn,v); const m=tn?new Set([...this.votes].filter(([,v])=>v>=tn/3).map(([k])=>+k)):null;
    const was=this.mine?[...this.mine].sort().join('.'):'', now=m?[...m].sort().join('.'):''; this.mine=m; if(was!==now){ this.ver++; return true; } return false; }
  // her: the thing holding the most of her sprites (any at all), then trimmed to just those (a walker touching her merges in; tested:
  // "more than half hers" lost her whenever the two touched)
  self(mem){ if(!this.mine) return null; let best=null, bn=0, bf=0; for(const T of oamThings(mem.oam,mem.tall)){ const k=T.ps.filter(p=>this.mine.has(p.t)).length, f=k/T.ps.length; if(k>bn||(k===bn&&k&&f>bf)){ bn=k; bf=f; best=T; } }
    if(best&&best.ps.some(p=>!this.mine.has(p.t))) best=thingOf(best.ps.filter(p=>this.mine.has(p.t)),best.h); return best; }
  // the room is also WHICH background screen is shown and where it is scrolled to (32-px steps): a game can keep every screen in
  // video memory and just switch (the test cartridge does; its intro, title and map were one room until this). Rendering off = a blank room.
  room(mem){ let h=0x811c9dc5; const v=mem.vram, z=this.vnoise; for(let i=0;i<v.length;i++) if(!z[i]){ h^=v[i]; h=Math.imul(h,16777619); }
    const shown=mem.ctrl==null?'':((mem.mask&0x18)?'':'off')+(mem.ctrl&3)+'.'+(((mem.t||0)&31)>>2)+'.'+((((mem.t||0)>>5)&31)>>2); return (h>>>0).toString(36)+shown; }
  key(mem){ const T=this.self(mem); return this.room(mem)+(T?':'+((T.cx/8)|0)+','+((T.cy/8)|0):':-'); }
  export(){ return {vnoise:Array.from(this.vnoise),votes:[...this.votes],probes:this.probes,ver:this.ver}; }
  import(e){ this.vnoise=Uint8Array.from(e.vnoise); this.votes=new Map(e.votes); this.probes=e.probes; this.update(); this.ver=e.ver; } }
class Tracker{
  constructor(){ this.probes=0; this.unst=new Uint16Array(2048); this.ctrl=new Uint16Array(2048); this.jit=new Uint16Array(2048); this.drop=new Set(); this.sur=new Uint8Array(2048); this.mis=new Uint8Array(2048); this.seen=Array.from({length:2048},()=>new Set()); this.T=[]; this.q=new Uint8Array(2048); this.ver=0; }
  key(ram){ let s=''; for(const i of this.T) s+=String.fromCharCode(48+(ram[i]>>this.q[i])); return s||'_'; }
  update(){ const T=[], q=new Uint8Array(2048);
    for(let i=0;i<2048;i++) if(this.ctrl[i]>0&&this.unst[i]<this.probes*.5&&this.jit[i]<=this.ctrl[i]*.25&&!this.drop.has(i)){ T.push(i); q[i]=this.seen[i].size>16?3:0; }
    const same=T.length===this.T.length&&T.every((x,k)=>x===this.T[k]&&q[x]===this.q[x]); this.T=T; this.q=q; if(!same) this.ver++; return !same; } }
// ---- SCREEN (v2.5): Jane sees the screen. Pixels only, no game memory.
// RANK, not colour: each frame the colours are ranked by how common they are (most common, second, rare). Colour cycling changes a colour's
// value, not its rank; a player sprite is almost always a rare colour. The screen is 16×15 blocks; each block = its counts of 2nd and rare.
// (v2.5 first try, background vs thing, went blind: the walls were the commonest colour, so floor and player were both 'thing'.)
// NOISE: in imagination, press nothing and watch; a block that changes by itself is noise and is left out of "where am I".
// ME: press each button; the blocks that answer differently from pressing nothing are where she is on screen.
// STRIKES: a block that makes real steps miss three times becomes noise.
function screenShape(frame){ const hist=new Uint16Array(64), idx=new Uint16Array(3840); let j=0;   // colours ranked by how common they are, this frame
  for(let by=0;by<15;by++) for(let bx=0;bx<16;bx++) for(let k=0;k<16;k++){ const c=frame[(by*16+(k>>2)*4+1)*256+bx*16+(k&3)*4+1]&63; idx[j++]=c; hist[c]++; }
  let r0=0; for(let i=1;i<64;i++) if(hist[i]>hist[r0]) r0=i; let r1=r0===0?1:0; for(let i=0;i<64;i++) if(i!==r0&&hist[i]>hist[r1]) r1=i;
  const fc=new Uint16Array(240);   // per block: (samples of the 2nd commonest colour)·17 + (samples of rarer colours). Cycling a colour keeps its rank.
  for(let b=0;b<240;b++){ let c1=0,cr=0; for(let k=0;k<16;k++){ const c=idx[b*16+k]; if(c===r1) c1++; else if(c!==r0) cr++; } fc[b]=c1*17+cr; }
  return fc; }
class ScreenEye{
  constructor(){ this.probes=0; this.noise=new Uint16Array(240); this.mine=new Uint16Array(240); this.mis=new Uint8Array(240); this.struck=new Set(); this.self=null; this.ver=0; this.mask=new Uint8Array(240); this.noiseW=new Float32Array(240); this.wTot=0; }
  update(){ const m=new Uint8Array(240); for(let b=0;b<240;b++) m[b]=(this.struck.has(b)||(this.wTot?this.noiseW[b]>this.wTot*.5:this.noise[b]>this.probes*.5))?1:0;   /* v2.9: newer probes count more (each older one x0.8), so an intro's motion fades from the map's eye after about 3 probes there. (Tried first and dropped: mask what moved in the last 3 probes. It masked her own idle animation wherever she was probed: she went blind to herself) */
    const same=m.every((v,i)=>v===this.mask[i]); this.mask=m; if(!same) this.ver++; return !same; }
  key(fc){ let s=''; for(let b=0;b<240;b++) s+=this.mask[b]?'.':String.fromCharCode(48+fc[b]); return s; }
  units(){ const u=[]; for(let b=0;b<240;b++) u.push(b); return u; } }
class Navigator{
  constructor(sim,opt={}){ this.sim=sim; this.R=opt.repeat||8; this.fixedLook=!!opt.fixedLook; this.noDoor=!!opt.noDoor; this.noOrder=!!opt.noOrder; this.effN=new Map(); this.tryN=new Map(); this.doorN=new Map(); this.vw=new Viewer(); this.noLive=!!opt.noLive; this.missRun=0; this.sceneProbes=9; this.noFront=!!opt.noFront; this.noFeel=!!opt.noFeel; this.noMoment=!!opt.noMoment; this.felt=new Set(); this.feelers=null; this.noReach=!!opt.noReach; this.A=opt.actions||NAV_ACTIONS; this.eye=opt.eye||'track'; this.tr=new Tracker(); this.scr=new ScreenEye(); this.lastFC=null; this.newSince=0; this.S=opt.settle==null?1:opt.settle; this.L=opt.steps||16; this.stick=opt.stick==null?.75:opt.stick; this.blind=!!opt.blind; this.noReturn=!!opt.noReturn;
    this.rng=opt.rng||Math.random; this.liar=!!opt.liar; this.map=new Map(); this.walked=new Set(); this.here=null; this.cur=null; this.spent=0; this.misses=0; this.steps=0; }
  // WAIT UNTIL STILL (v2.6): after a press, let go and keep looking until the screen (or her tracked memory) holds still for 3 frames, at most 48.
  // A world map walks the player for many frames after one tap; a level entrance blacks out for longer. Looking 1 frame after letting go saw mid-walk.
  stillSig(n){ if(this.eye==='view'){ const M=memOf(n), T=this.vw.self(M); return this.vw.room(M)+(T?':'+T.cx+','+T.cy:':-'); }   // exact pixels: her 8-px square stays the same mid-walk (tested: looks taken mid-walk) if(this.eye==='track') return this.tr.key(n.ram); if(this.eye==='pixel') return navSee(n.frame,false);
    const f=n.frame, hist=new Uint16Array(64); for(let i=0;i<61440;i+=7) hist[f[i]&63]++; let r0=0; for(let i=1;i<64;i++) if(hist[i]>hist[r0]) r0=i; let r1=r0?0:1; for(let i=0;i<64;i++) if(i!==r0&&hist[i]>hist[r1]) r1=i;
    let h=2166136261>>>0; const m=this.scr.mask;   // every 2nd pixel of every block not marked noise, as its colour RANK (cycling a colour is not motion)
    for(let y=0;y<240;y+=2){ const by=(y>>4)*16; for(let x=0;x<256;x+=2){ if(m[by+(x>>4)]) continue; const v=f[y*256+x]&63; h=Math.imul(h^(v===r0?1:v===r1?2:3),16777619)>>>0; } } return h; }
  blank(n){ const f=n.frame, hist=new Uint16Array(64); let t=0; for(let i=0;i<61440;i+=13){ hist[f[i]&63]++; t++; } let m=0; for(let i=0;i<64;i++) if(hist[i]>m) m=hist[i]; return m>=t*.97; }   // one colour covers the screen: a fade, not a place
  stepper(a){ const R=this.R, S=this.S, MAX=48, BLANK=300, self=this; let k=0, prev=null, stable=0;
    const st={ sawBlank:false, pad:()=>k<R?a:0, after:n=>{ k++; if(k<R) return false; if(self.fixedLook) return k>=R+S;   /* known-bad for tests: the v2.5 look */ if(k<R+BLANK&&self.blank(n)){ st.sawBlank=true; stable=0; prev=null; return false; }   /* a blank screen is never a place: keep waiting (the game is busy, not still) */
      const s=self.stillSig(n); stable=s===prev?stable+1:0; prev=s; return (k>=R+S&&stable>=2)||k>=R+MAX; } }; return st; }
  act(n,a){ const st=this.stepper(a); let spent=0; for(;;){ n.pads[0]=st.pad(); n.runFrame(); spent++; if(st.after(n)){ this.lastBlank=st.sawBlank; return spent; } } }
  // DOORWAYS (v2.7): a press that blanked the screen, or after which most of the screen changed, went through a doorway.
  // The place beyond it is marked; imagination explores from doorway places first, and the real console walks to an unvisited one before anything nearer.
  isDoor(from,to,blank){ if(this.noDoor||!from||!to||from===to) return false; if(blank) return true; if(this.eye==='view') return from.split(':')[0]!==to.split(':')[0]; if(this.eye!=='screen') return false; if(from.length!==to.length) return true;
    let d=0, n=0; for(let i=0;i<to.length;i++){ if(to[i]==='.'||from[i]==='.') continue; n++; if(to[i]!==from[i]) d++; } return n>0&&d>n*.5; }
  // DUPLICATE BUTTONS (v2.7): a button that has done exactly what a simpler button did, in 8+ places and never differently, is a duplicate
  // (on a map, A+RIGHT is just RIGHT). Duplicates are still tried, rarely (weight 0.08), so a level where A+RIGHT means "jump right" can show it.
  // (Tried first and dropped: ordering buttons by how often they did anything. It pushed A to the end and made entering a level slower.)
  tally(a,changed){ this.tryN.set(a,(this.tryN.get(a)||0)+1); if(changed) this.effN.set(a,(this.effN.get(a)||0)+1); }
  dupes(){ if(this.noOrder) return new Set(); const bits=a=>{ let c=0; while(a){ c+=a&1; a>>=1; } return c; }, out=new Set();
    for(const a of this.A){ if(bits(a)<2&&a!==8&&a!==4) continue;   // only combinations can be duplicates
      for(const b of this.A){ if(b===a||bits(b)>=bits(a)) continue; let n=0, d=0; for(const c of this.map.values()){ if(c.out.has(a)&&c.out.has(b)){ n++; if(c.out.get(a)!==c.out.get(b)) d++; } }
        if(n>=8&&d===0){ out.add(a); break; } } }
    return out; }
  weight(a){ return this._dup&&this._dup.has(a)?.08:1; }
  choose(u){ if(u.length<2) return u[0]; let tot=0; const w=u.map(a=>{ const x=this.weight(a); tot+=x; return x; }); let r=this.rng()*tot; for(let i=0;i<u.length;i++) if((r-=w[i])<=0) return u[i]; return u[u.length-1]; }
  markDoor(from,to,blank,a){ const c=this.map.get(to); if(c&&this.isDoor(from,to,blank)){ if(a!==undefined) this.doorN.set(a,(this.doorN.get(a)||0)+1); if(!c.door){ c.door=true; this.doors=(this.doors||0)+1; } } }
  // LIVE (v2.9, "she still doesn't do anything" on SMB3): an intro or cutscene moves by itself, so every look is a place never seen
  // before, with no known presses out of it. route() then had no path and returned nothing, and she pressed NOTHING until it ended.
  // Now, with no path, she presses a button right here on the real console: one never tried here, favouring buttons that have
  // opened doors before (START at a title). What she sees after it goes straight on the map: it was seen, not imagined.
  live(){ const c=this.map.get(this.here); if(!c) return null; const u=this.untried(c), pool=u.length?u:this.A;
    let tot=0; const w=pool.map(a=>{ const x=this.weight(a)*(1+3*(this.doorN.get(a)||0)); tot+=x; return x; }); let r=this.rng()*tot, a=pool[pool.length-1];
    for(let i=0;i<pool.length;i++) if((r-=w[i])<=0){ a=pool[i]; break; } this.lives=(this.lives||0)+1; return [{a,to:null,live:true,from:this.here}]; }
  // a real step's result: 'land' (where the map said), 'live' (a live press, written down now), or 'miss' (strikes the eye)
  landed(st,got){ if(st.live){ const c=this.map.get(st.from); if(c){ c.out.set(st.a,got); this.tally(st.a,got!==st.from); this.markDoor(st.from,got,this.lastBlank,st.a); } return 'live'; }
    if(got===st.to) return 'land'; this.noteMiss(st.to,got); if(++this.missRun>=2){ this.missRun=0; this.needProbe=true; } return 'miss'; }
  remember(sig,state,fc){ let c=this.map.get(sig); if(!c){ c={sig,s:state,n:0,out:new Map(),born:this.spent,fc:fc||null}; this.map.set(sig,c); } return c; }   // d·1
  look(n){ if(this.blind) return '-'; if(this.eye==='view') return this.vw.key(memOf(n)); if(this.eye==='screen'){ this.lastFC=screenShape(n.frame); return this.scr.key(this.lastFC); } return this.eye==='pixel'?navSee(n.frame,false):this.tr.key(n.ram); }   // a·1: the one place the eye is chosen
  probe(state){ const n=this.sim, R=this.R, S=this.S, t=this.tr; let spent=0;   // TRACK: what moves by itself, what moves because I pressed
    n.load(state); const r0=n.ram.slice(); n.pads[0]=0; for(let f=0;f<60;f++) n.runFrame(); spent+=60; const r1=n.ram;
    for(let i=0;i<2048;i++){ if(r1[i]!==r0[i]) t.unst[i]++; if(t.seen[i].size<=16) t.seen[i].add(r0[i]); }
    const step=a=>{ n.load(state); spent+=this.act(n,a); return n.ram.slice(); };
    const late=(a,k)=>{ n.load(state); n.pads[0]=0; for(let f=0;f<k;f++) n.runFrame(); spent+=k+this.act(n,a); return n.ram.slice(); };
    const base=step(0); let k=1+(t.probes*3)%7;
    for(const a of this.A) if(a){ const r=step(a), r2=late(a,k); k=1+(k+2)%7;
      for(let i=0;i<2048;i++){ if(r[i]!==base[i]) t.ctrl[i]++; if(r[i]!==r2[i]) t.jit[i]++; } }   // mine = responds the same if I press a few frames later
    t.probes++; return spent; }
  probeScreen(state){ const n=this.sim, R=this.R, S=this.S, e=this.scr; let spent=0;   // SCREEN: what moves by itself, what answers my buttons
    n.load(state); n.pads[0]=0; n.runFrame(); spent++; const f0=screenShape(n.frame), chg=new Uint8Array(240);
    for(let t=0;t<10;t++){ for(let f=0;f<6;f++) n.runFrame(); spent+=6; const f1=screenShape(n.frame); for(let b=0;b<240;b++) if(f1[b]!==f0[b]) chg[b]=1; }
    for(let b=0;b<240;b++) if(chg[b]) e.noise[b]++; for(let b=0;b<240;b++) e.noiseW[b]=e.noiseW[b]*.8+chg[b]; e.wTot=e.wTot*.8+1; this.sceneProbes=(this.sceneProbes||0)+1; this.probeFC=f0;
    const step=a=>{ n.load(state); spent+=this.act(n,a); return screenShape(n.frame); };
    const base=step(0); for(const a of this.A) if(a){ const r=step(a); for(let b=0;b<240;b++) if(r[b]!==base[b]) e.mine[b]++; }
    e.probes++; return spent; }
  rekeyScreen(){ if(!this.scr.update()) return; const old=this.map, re=new Map(), nm=new Map();   // re-key every place from the shape it was seen with
    for(const c of old.values()){ const k=c.fc?this.scr.key(c.fc):c.sig; re.set(c.sig,k); if(!nm.has(k)) nm.set(k,{sig:k,s:c.s,n:c.n,out:new Map(),born:c.born,fc:c.fc}); }
    this.map=nm; this.walked=new Set([...this.walked].map(x=>re.get(x)).filter(Boolean)); if(this.here) this.here=re.get(this.here); this.cur=null; this.onRekey&&this.onRekey(); }
  // VIEWER PROBE: from a saved moment, (1) stand still 60 frames: tile-map bytes that change are the room's own motion, not the room;
  // (2) press each direction: a sprite-table thing whose middle moved that way (2 px or more, more along than across) is her: vote its tiles.
  probeView(state){ const n=this.sim, v=this.vw; let spent=0; n.load(state); const a=Uint8Array.from(memOf(n).vram); n.pads[0]=0;
    // compared EVERY frame, not just first and last: the test map's animated row toggles every 16 frames and was back where it started
    // 60 frames later, so first-vs-last saw nothing (tested)
    // v3.6: a quarter of the screen memory changing BY ITSELF is the game changing scene (an intro running on), not noise; tested on the page:
    // such a probe masked the whole picture, the map and the level got one room name, and standing on the map counted as arriving in the level
    const ch=new Set(); for(let f=0;f<60;f++){ n.runFrame(); const b=memOf(n).vram; for(let i=0;i<b.length;i++) if(a[i]!==b[i]&&!v.vnoise[i]) ch.add(i); } spent+=60;
    if(ch.size<=1024) for(const i of ch){ v.vnoise[i]=1; v.dirty=true; }
    // her = what moved the way she pressed, compared with NOT pressing from the same moment for the same frames (a walker moves
    // either way; tested: before this, the first probe voted for the walker)
    // vote per SPRITE, not per thing (a walker touching her merged into one thing and got her votes; tested)
    const sprites=M=>{ const o=M.oam, out=[]; for(let i=0;i<64;i++){ if(o[i*4]>=0xEF) continue; out.push({t:o[i*4+1],x:o[i*4+3]+4,y:o[i*4]+5}); } return out; };
    for(const [d,ux,uy] of [[128,1,0],[64,-1,0],[32,0,1],[16,0,-1]]){ n.load(state); const fr=this.act(n,d); spent+=fr; const S1=sprites(memOf(n)); let found=null;
      n.load(state); n.pads[0]=0; for(let f=0;f<fr;f++) n.runFrame(); spent+=fr; const Sn=sprites(memOf(n));   // not pressing, the SAME number of frames (a walker walks either way)
      n.load(state); spent+=this.act(n,d);   // back to the pressed result, to follow her from there
      for(const p of S1){ let q=null, bd=64; for(const r of Sn){ if(r.t!==p.t) continue; const dd=Math.hypot(r.x-p.x,r.y-p.y); if(dd<bd){ bd=dd; q=r; } }
        if(!q) continue; const along=(p.x-q.x)*ux+(p.y-q.y)*uy, across=Math.abs((p.x-q.x)*uy-(p.y-q.y)*ux); if(along>=2&&along>across){ v.votes.set(p.t,(v.votes.get(p.t)||0)+1); if(!found) found=p; } }
      // then follow her 16 frames, standing still, and vote the tile of the sprite within 3 px of her each frame (animations swap tiles)
      if(found){ let px=found.x, py=found.y; n.pads[0]=0; for(let f=0;f<16;f++){ n.runFrame(); spent++; let near=null, nd=3.01; for(const r of sprites(memOf(n))){ const dd=Math.hypot(r.x-px,r.y-py); if(dd<nd){ nd=dd; near=r; } }
        if(near){ px=near.x; py=near.y; v.votes.set(near.t,(v.votes.get(near.t)||0)+.25); } } } }
    v.probes++; return spent; }
  // the viewer learned something: every remembered place gets its key again from its own saved moment (presses relearned, as in retrack)
  review(){ const changed=this.vw.update(); if(!changed&&!this.vw.dirty) return; if(!changed) this.vw.ver++; this.vw.dirty=false; const n=this.sim, old=this.map, re=new Map(), nm=new Map();
    for(const c of old.values()){ n.load(c.s); const k=this.vw.key(memOf(n)); re.set(c.sig,k); if(!nm.has(k)) nm.set(k,{sig:k,s:c.s,n:c.n,out:new Map(),born:c.born,fc:c.fc,door:c.door,moment:c.moment}); }
    // v3.6: the presses between places come along, renamed to the new keys (they used to be dropped: then nothing led back to
    // power-on, and the reflex found no route from the start to any doorway; tested)
    for(const c of old.values()){ const from=nm.get(re.get(c.sig)); for(const [a,t] of c.out){ const k=re.get(t); if(k&&!from.out.has(a)) from.out.set(a,k); } }
    this.map=nm; this.walked=new Set([...this.walked].map(k=>re.get(k)).filter(Boolean)); this.here=this.here&&re.get(this.here); this.cur=null; this.felt=new Set(); this.feelAt=new Map(); this.reviews=(this.reviews||0)+1; this.onRekey&&this.onRekey(); }
  retrack(){ // the tracked bytes changed: every remembered place gets its key again from its own saved moment
    if(!this.tr.update()) return; const n=this.sim, old=this.map, re=new Map(), nm=new Map();
    for(const c of old.values()){ n.load(c.s); const k=this.tr.key(n.ram); re.set(c.sig,k); if(!nm.has(k)) nm.set(k,{sig:k,s:c.s,n:c.n,out:new Map(),born:c.born}); }
    // the presses are NOT carried over: each was learned from whichever moment wore the old key, and old keys could hide several places (v2.3 bug: impossible jumps). Relearn them.
    this.map=nm; this.walked=new Set([...this.walked].map(x=>re.get(x)).filter(Boolean)); if(this.here) this.here=re.get(this.here); this.cur=null; this.onRekey&&this.onRekey(); }
  surprised(r0,r1){ const t=this.tr; if(this.eye!=='track') return false;   // a press changed a byte nobody has seen move, by itself or by a button: probe the moment before it
    for(let i=0;i<2048;i++) if(r0[i]!==r1[i]&&t.ctrl[i]===0&&!t.drop.has(i)&&t.unst[i]<t.probes*.5&&t.sur[i]<2){ t.sur[i]++; return true; } return false; }
  noteMiss(pred,got){ if(this.eye==='screen'){ if(!pred||!got||pred.length!==got.length) return false; const e=this.scr; let out=false;
      let diff=0; for(let b=0;b<240;b++) if(pred[b]!==got[b]) diff++; if(diff>48) return false;   /* most of the screen is different: wrong place, not a bad block */
      const selfB=new Set(e.self?e.self.blocks:[]); for(let b=0;b<240;b++) if(pred[b]!==got[b]&&!selfB.has(b)&&!e.mine[b]&&++e.mis[b]>=3&&!e.struck.has(b)){ e.struck.add(b); out=true; }   /* v3.0: never strike her own blocks, or blocks that answer her buttons: striking them blinded her to herself */ if(out) this.rekeyScreen(); return out; } // a real step landed somewhere else than the map said: every tracked byte that differs gets a strike; 3 strikes and it is not place
    if(this.eye!=='track'||!pred||!got||pred.length!==got.length) return false; const t=this.tr; let out=false;
    { let diff=0; for(let j=0;j<pred.length;j++) if(pred[j]!==got[j]) diff++; if(diff>Math.max(2,pred.length/2)) return false; }   // most bytes differ: wrong place, not a bad byte
    for(let j=0;j<t.T.length;j++) if(pred[j]!==got[j]){ const i=t.T[j]; if(++t.mis[i]>=3&&!t.drop.has(i)){ t.drop.add(i); (this.struck=this.struck||[]).push(i); out=true; } }
    if(out) this.retrack(); return out; }   // retrack sees the drop and re-keys every place
  minimize(){ const T=this.tr.T; if(this.eye!=='track'||T.length<2) return false;
    for(let j=0;j<T.length;j++){ const red=k=>k.slice(0,j)+k.slice(j+1), groups=new Map();
      for(const c of this.map.values()){ const r=red(c.sig); let g=groups.get(r); if(!g) groups.set(r,g=[]); g.push(c); }
      let comps=0, conf=0;
      for(const g of groups.values()) if(g.length>1){ const seen=new Map(); for(const c of g) for(const [a,to] of c.out){ const rt=red(to); if(seen.has(a)){ comps++; if(seen.get(a)!==rt){ conf++; break; } } else seen.set(a,rt); } if(conf) break; }
      if(comps<20||conf) continue; if(new Set([...this.map.keys()].map(k=>k[j])).size<3) continue;   // a switch (two values) may matter in one rare place: never drop it
      this.tr.drop.add(T[j]); this.tr.T=T.slice(0,j).concat(T.slice(j+1)); this.tr.ver++; this.dropped=(this.dropped||[]).concat(T[j]);   // merge: the presses agree, so they carry over
      const nm=new Map(); for(const c of this.map.values()){ const k=red(c.sig); if(!nm.has(k)) nm.set(k,{sig:k,s:c.s,n:c.n,out:new Map(),born:c.born}); }
      for(const c of this.map.values()){ const f=nm.get(red(c.sig)); for(const [a,to] of c.out) if(!f.out.has(a)) f.out.set(a,red(to)); }
      this.map=nm; this.walked=new Set([...this.walked].map(red)); if(this.here) this.here=red(this.here); this.cur=null; this.onRekey&&this.onRekey(); return true; }
    return false; }
  see(state,frame,ram){ if(this.eye==='screen'){ if(!this.scr.probes){ this.extra=(this.extra||0)+this.probeScreen(state); this.scr.update(); }
      const fc=screenShape(frame); if(this.probeFC){ let d=0; for(let b=0;b<240;b++) if(fc[b]!==this.probeFC[b]) d++; if(d>96){ this.needProbe=true; this.sceneProbes=0; } }   /* v2.9: a new scene (most of the screen differs from where she last probed): learn its motion where she stands */
      if(this.lastReal){ const d=[]; for(let b=0;b<240;b++) if(fc[b]!==this.lastReal[b]&&!this.scr.mask[b]) d.push(b); if(d.length&&d.length<24) this.scr.self={x:d.reduce((a,b)=>a+b%16,0)/d.length,y:d.reduce((a,b)=>a+((b/16)|0),0)/d.length,blocks:d}; } this.lastReal=fc;
      const sig=this.blind?'-':this.scr.key(fc); this.remember(sig,state,fc); this.here=sig; this.walked.add(sig); return sig; }
    if(this.eye==='track'&&!this.tr.probes){ this.extra=(this.extra||0)+this.probe(state); this.tr.update(); }   // first look: learn what is mine
    if(this.eye==='view'&&!this.vw.probes){ this.extra=(this.extra||0)+this.probeView(state); this.vw.update(); }
    if(!this.startState){ this.startState=state; }
    if(this.eye==='view'){ const M=memOfState(state); this.vwSelf=this.vw.self(M); const rm=this.vw.room(M); if(rm!==this.vwRoom||!this.vwSelf){ this.vwRoom=rm; this.vwNeed=true; }   /* a new room, or she can't find herself: probe where she stands */ const sig=this.blind?'-':this.vw.key(M); this.remember(sig,state); this.here=sig; this.walked.add(sig); return sig; }
    const sig=this.blind?'-':this.eye==='pixel'?navSee(frame,false):this.tr.key(ram); this.remember(sig,state); this.here=sig; this.walked.add(sig); return sig; }   // a·1, real console
  untried(c){ return this.A.filter(a=>!c.out.has(a)); }
  // v2.9 REACHABLE FIRST: imagine only from places she could walk to from where she stands. An intro's moments are gone for good
  // (time moved on, nothing leads back), and they were soaking up all her imagination while she stood on the map.
  reach(){ if(!this.here||!this.map.has(this.here)) return null; if(this._reachFor===this.here&&this._reachN===this.map.size) return this._reach;
    const seen=new Set([this.here]), q=[this.here]; for(let i=0;i<q.length;i++){ const c=this.map.get(q[i]); if(c) for(const t of c.out.values()) if(!seen.has(t)&&this.map.has(t)){ seen.add(t); q.push(t); } }
    this._reachFor=this.here; this._reachN=this.map.size; return this._reach=seen; }
  pick(){ const R=this.noReach?null:this.reach(); if(R&&R.size>1){ const c=this.pickFrom([...R].map(k=>this.map.get(k)),true); if(c) return c; } return this.pickFrom([...this.map.values()],false); }
  pickFrom(cells,strict){ let tot=0; const w=[]; for(const c of cells){ let u=0; for(const a of this.A) if(!c.out.has(a)) u+=this.weight(a); if(!u) continue; const x=u/(c.n+1)*(c.door?25:1); w.push([c,x]); tot+=x; }   // doorway places first; duplicates count little   // cells with buttons never tried there
    if(!w.length){ if(strict) return null; for(const c of cells){ const x=1/Math.sqrt(c.n+1); w.push([c,x]); tot+=x; } }   // all mapped: wander
    let r=this.rng()*tot; for(const [c,x] of w) if((r-=x)<=0) return c; return w[w.length-1][0]; }
  imagine(frames){ const n=this.sim; let spent=0; if(!this.ghost){ while(this.minimize()); this._dup=this.dupes(); }   // explore in the imagined console; first, forget any byte that predicts nothing
    while(spent<frames&&this.map.size){
      if(!this.ghost&&!this.noFeel&&this.here&&!this.felt.has(this.here)&&this.map.get(this.here)&&this.map.get(this.here).s){ spent+=this.feel(); this.cur=null; continue; }   /* v3.1: feelers first */
      if(!this.ghost&&this.eye==='screen'&&(this.scr.probes<4||this.newSince>=80||this.needProbe||this.sceneProbes<3)){ const hc=(this.needProbe||this.sceneProbes<3)&&this.map.get(this.here); this.needProbe=false; this.newSince=0; spent+=this.probeScreen(hc&&hc.s?hc.s:this.pick().s); this.cur=null; this.rekeyScreen(); continue; }
      if(!this.ghost&&this.eye==='view'&&(this.vw.probes<4||this.newSince>=80||this.vwNeed)){ const hc=this.vwNeed&&this.map.get(this.here); this.vwNeed=false; this.newSince=0; spent+=this.probeView(hc&&hc.s?hc.s:this.pick().s); this.cur=null; this.review(); continue; }   /* v3.4 */
      if(!this.ghost&&this.eye==='track'&&(this.tr.probes<4||this.newSince>=80)){ this.newSince=0; spent+=this.probe(this.pick().s); this.cur=null; this.retrack(); continue; }   // keep learning what is mine; the probe moved the console, so any chain in progress is void (v2.3 bug)
      if(!this.cur||this.cur.k>=this.L){ const c=this.pick(); c.n++; if(!this.noReturn||!this.cur) n.load(c.s); this.cur={k:0,from:c.sig,a:0}; }
      const cur=this.cur, u=this.untried(this.map.get(cur.from));   // b·2: a button never pressed here first; otherwise keep the last one 3 times in 4
      if(u.length) cur.a=this.choose(u); else if(cur.k===0||this.rng()>this.stick) cur.a=this.A[Math.floor(this.rng()*this.A.length)];
      const pre=this.eye==='track'?n.save():null, r0=pre?n.ram.slice():null;
      spent+=this.act(n,cur.a); cur.k++;
      if(pre&&!this.ghost&&this.surprised(r0,n.ram)){ spent+=this.probe(pre); this.surprises=(this.surprises||0)+1; this.cur=null; this.retrack(); continue; }   // c·3, then let go S frames so the screen catches up
      const sig=this.look(n); const had=this.map.has(sig); this.remember(sig,had?null:n.save(),this.lastFC); if(!had) this.newSince++;   // d·1 → a·1
      this.map.get(cur.from).out.set(this.liar?NAV_SHIFT(cur.a):cur.a,sig); this.tally(cur.a,sig!==cur.from); this.markDoor(cur.from,sig,this.lastBlank,cur.a); cur.from=sig; }   // known-bad liar: writes down the wrong button
    this.spent+=spent; return spent; }
  route(){ // shortest known presses to an unvisited DOORWAY place if one is reachable, else to the nearest place never stood on
    if(!this.here) return null; const prev=new Map([[this.here,null]]), q=[this.here]; let near=null, door=null, front=null;
    for(let i=0;i<q.length;i++){ const s=q[i], c=this.map.get(s); if(!this.walked.has(s)){ if(!near&&!(c&&c.moment)) near=s; if(c&&c.door&&!door){ door=s; break; } }
      if(!front&&c&&!c.moment&&this.untried(c).some(a=>this.weight(a)>=1)) front=s;   /* v3.0: the nearest place with buttons never tried there */
      if(c) for(const [a,t] of c.out) if(!prev.has(t)){ prev.set(t,[s,a]); q.push(t); } }
    const goal=door||near||(this.noFront?null:front); if(!goal||goal===this.here) return this.noLive?null:this.live();   /* v2.9: nowhere known to go: press something HERE. v3.0: or first walk to the nearest place with untried buttons, then press there */ const path=[]; let x=goal; while(prev.get(x)){ const [p,a]=prev.get(x); path.unshift({a,to:x}); x=p; } return path; } }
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
  onRekey(){ this.pend.clear(); for(const ag of this.agents){ ag.claims=[]; ag.inbox=[]; ag.cur=null; } }
  nothingLeft(){ for(const c of this.map.values()) if(c.out.size<this.A.length) return false; return true; }
  imagine(frames){ let spent=0; if(!this.map.size) return 0; while(this.minimize()); this._dup=this.dupes();
    let idle=0;
    while(spent<frames&&idle<16){ let atD=0, before=spent;
      if(!this.noFeel&&this.here&&!this.felt.has(this.here)&&this.map.get(this.here)&&this.map.get(this.here).s){ spent+=this.feel(); continue; }   /* v3.1: feelers first */
      if(this.eye==='view'&&(this.vw.probes<4||this.newSince>=80||this.vwNeed)){ const hc=this.vwNeed&&this.map.get(this.here); this.vwNeed=false; this.newSince=0; spent+=this.probeView(hc&&hc.s?hc.s:this.pick().s); this.review(); continue; }
      if(this.eye==='track'&&(this.tr.probes<4||this.newSince>=80)){ this.newSince=0; spent+=this.probe(this.pick().s); this.retrack(); continue; }
      if(this.eye==='screen'&&(this.scr.probes<4||this.newSince>=80||this.needProbe||this.sceneProbes<3)){ const hc=(this.needProbe||this.sceneProbes<3)&&this.map.get(this.here); this.needProbe=false; this.newSince=0; spent+=this.probeScreen(hc&&hc.s?hc.s:this.pick().s); this.rekeyScreen(); continue; }
      for(const ag of this.agents){ const p=this.phase(ag.k); ag.quad=p>>1; if(p&1) continue; if(p===6) atD++; spent+=this.quad(ag,p); }
      this.dLog.push(atD); if(this.dLog.length>64) this.dLog.shift(); this.maxD=Math.max(this.maxD||0,atD); this.t++; idle=spent>before?0:idle+1; }   // two idle laps: stop, never spin
    this.spent+=spent; return spent; }
  quad(ag,p){ const n=ag.sim, R=this.R; if(p!==0&&!ag.cur) return 0;   // joins at its first a -6
    if(ag.trace.length<16) ag.trace.push(TRIO_COUNTDOWN[p>>1]);
    if(p===0){ const c=this.pick(); c.n++; ag.cur={from:c.sig,s:c.s,a:0}; return 0; }   // a -6 SEE
    if(p===2){ const c=this.map.get(ag.cur.from), u=this.untried(c).filter(a=>!this.pend.has(c.sig+'|'+a));   // b -4 ACT: never a button someone already claimed here
      const free=u.length?u:this.A.filter(a=>!this.pend.has(c.sig+'|'+a)&&!c.out.has(a));
      ag.cur.a=free.length?this.choose(free):(this.nothingLeft()?this.A[Math.floor(this.rng()*this.A.length)]:null); return 0; }   // all tried everywhere: wander
    if(p===4){ let spent=0, from=ag.cur.from, a=ag.cur.a; if(a==null) return 0; n.load(ag.cur.s);   // c -2 REPEAT: claims only, never into ground already mapped or claimed
      for(let i=0;i<this.L;i++){ const pre=this.eye==='track'?n.save():null, r0=pre?n.ram.slice():null;
        spent+=this.act(n,a);
        if(pre&&!this.ghost&&this.surprised(r0,n.ram)){ const sim=this.sim; this.sim=n; spent+=this.probe(pre); this.sim=sim; this.surprises=(this.surprises||0)+1; this.retrack(); return spent; }
        const to=this.look(n);
        const w=ag.liar?NAV_SHIFT(a):a; ag.claims.push({from,a:w,to}); this.pend.add(from+'|'+w); ag.made++; from=to;
        const c=this.map.get(to); let u=c?this.untried(c):this.A.slice(); u=u.filter(x=>!this.pend.has(to+'|'+x));
        if(!u.length) break; a=(u.includes(a)&&this.rng()<this.stick)?a:u[Math.floor(this.rng()*u.length)]; }
      return spent; }
    let spent=0; const prev=this.agents[(ag.k+this.agents.length-1)%this.agents.length];   // d 0 REMEMBER: check the agent before me
    for(const cl of ag.inbox){ this.pend.delete(cl.from+'|'+cl.a); const c=this.map.get(cl.from); ag.checked++; if(!c){ prev.bad++; continue; }
      if(c.out.has(cl.a)){ this.dup=(this.dup||0)+1; if(c.out.get(cl.a)===cl.to) prev.ok++; else prev.bad++; continue; }   // the map holds only checked entries: compare, no press
      n.load(c.s); spent+=this.act(n,cl.a); const to=this.look(n);
      if(to===cl.to){ prev.ok++; if(!this.map.has(to)) this.newSince++; this.remember(to,this.map.has(to)?null:n.save(),this.lastFC); c.out.set(cl.a,to); this.tally(cl.a,to!==cl.from); this.markDoor(cl.from,to,this.lastBlank); } else prev.bad++; }
    ag.inbox=[]; this.agents[(ag.k+1)%this.agents.length].inbox.push(...ag.claims); ag.claims=[]; return spent; } }
// ---- GHOSTS (v2.8): ephemeral Janes. Each lives for one burst in its own worker (its own CPU core): it is handed a few remembered places
// and the eye as it stands, presses buttons nobody tried there, hands back what it found, and is thrown away. Ghosts never write the map:
// their report is a claim. The real agents re-press a sample of it; one wrong answer and the whole report is refused.
Navigator.prototype.eyeVer=function(){ return this.eye==='screen'?this.scr.ver:this.eye==='view'?this.vw.ver:this.tr.ver; };
Navigator.prototype.exportEye=function(){ return {eye:this.eye, ver:this.eyeVer(), vw:this.vw.export(), T:this.tr.T.slice(), q:Array.from(this.tr.q),
  mask:Array.from(this.scr.mask), A:this.A.slice(), R:this.R, S:this.S, dup:[...(this._dup||[])]}; };
Navigator.prototype.ghostCells=function(k){ const out=[], seen=new Set(); for(let i=0;i<k*4&&out.length<k;i++){ const c=this.pick(); if(seen.has(c.sig)||!c.s) continue; seen.add(c.sig);
  out.push({sig:c.sig,s:c.s,fc:c.fc,out:[...c.out]}); } return out; };
function ghostRun(sim,job){ const e=job.eye; let a=job.seed>>>0; const rng=()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; };
  const g=new Navigator(sim,{eye:e.eye,actions:e.A,repeat:e.R,rng}); g.ghost=true; g.S=e.S; g.tr.T=e.T; g.tr.q=Uint8Array.from(e.q); g.scr.mask=Uint8Array.from(e.mask); if(e.vw) g.vw.import(e.vw); g._dup=new Set(e.dup);
  const given=new Map(); for(const c of job.cells){ given.set(c.sig,new Set(c.out.map(x=>x[0]))); g.map.set(c.sig,{sig:c.sig,s:c.s,n:0,out:new Map(c.out),born:0,fc:c.fc}); }
  const spent=g.imagine(job.budget), cells=[], edges=[];
  for(const c of g.map.values()){ if(!given.has(c.sig)&&c.s) cells.push({sig:c.sig,s:c.s,fc:c.fc}); for(const [b,to] of c.out) if(!(given.get(c.sig)||new Set()).has(b)) edges.push([c.sig,b,to]); }
  return {ver:e.ver, eye:e.eye, cells, edges, spent}; }
// v3.1: feelers in a worker, so the page never stalls (one feel is about 8 presses, ~90 ms of console time)
function feelRun(sim,job){ const e=job.eye; let a=job.seed>>>0; const rng=()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; };
  const g=new Navigator(sim,{eye:e.eye,actions:e.A,repeat:e.R,rng}); g.ghost=true; g.S=e.S; g.tr.T=e.T; g.tr.q=Uint8Array.from(e.q); g.scr.mask=Uint8Array.from(e.mask); if(e.vw) g.vw.import(e.vw); g.scr.self=job.self||null;
  const c=job.cell; g.map.set(c.sig,{sig:c.sig,s:c.s,n:0,out:new Map(),born:0,fc:c.fc}); g.here=c.sig; const spent=g.feel(), cells=[], edges=[];
  for(const d of g.map.values()){ if(d.sig!==c.sig&&d.s) cells.push({sig:d.sig,s:d.s,fc:d.fc}); }
  for(const [b,to] of g.map.get(c.sig).out) edges.push([c.sig,b,to]);
  return {ver:e.ver, eye:e.eye, cells, edges, spent, feelers:g.feelers}; }
Navigator.prototype.takeGhost=function(rep,checks){ // spot-check a ghost's report on my own console; all or nothing
  const ver=this.eyeVer(); if(rep.eye!==this.eye||rep.ver!==ver){ this.ghostStale=(this.ghostStale||0)+1; return false; }
  const states=new Map(); for(const c of rep.cells) states.set(c.sig,c); const n=this.sim, cand=rep.edges.filter(([f])=>this.map.has(f)||states.has(f));
  for(let i=0;i<Math.min(checks||4,cand.length);i++){ const [f,b,to]=cand[Math.floor(this.rng()*cand.length)], st=this.map.has(f)?this.map.get(f).s:states.get(f).s; if(!st) continue;
    n.load(st); this.act(n,b); if(this.look(n)!==to){ this.ghostRefused=(this.ghostRefused||0)+1; return false; } }
  for(const c of rep.cells) if(!this.map.has(c.sig)){ this.remember(c.sig,c.s,c.fc); this.newSince++; }
  for(const [f,b,to] of rep.edges){ const c=this.map.get(f); if(c&&!c.out.has(b)&&this.map.has(to)){ c.out.set(b,to); this.markDoor(f,to,false); } }
  this.ghostKept=(this.ghostKept||0)+1; this.ghostFrames=(this.ghostFrames||0)+rep.spent; return true; };
// ---- FEELERS (v3.1, the user's "{{x(),y(),`z`()}} feelers to see; x orange, y green, z blue"). Before she walks anywhere from a place she
// is standing on, she reaches out from it in the imagined console, one press each, and feels what is there:
//   x()  orange · LEFT and RIGHT: how far she moved across (a stub means a wall)
//   y()  green  · UP and DOWN: how far she moved up or down
//  `z`() blue   · A, B, START, SELECT: depth, not distance. How much of the screen turned into something else. Over half (or a blank
//                 screen) is a doorway into another scene, so it's quoted: it doesn't measure space, it measures a way through.
// Every reach is a real press in the imagined console from that place's saved moment, so it also goes on the map like any imagined press.
// Measured on the screen's blocks whichever eye she uses, so the feelers work with the memory eye too.
const FEEL={x:[64,128],y:[16,32],z:[1,2,8,4]};
Navigator.prototype.feel=function(){ const n=this.sim, here=this.here, c=this.map.get(here); this.felt.add(here); let spent=0;
  n.load(c.s); spent+=this.act(n,0); const f0=screenShape(n.frame); const moment=!this.noMoment&&this.look(n)!==here; spent+=this.act(n,0); const f0b=screenShape(n.frame), mask=this.scr.mask.slice();   // moment: standing still changed where she is, so this is a moment of a show, not a place
  for(let b=0;b<240;b++) if(f0[b]!==f0b[b]) mask[b]=1;   // what is moving by itself right now, here, is not her
  const cen=D=>D.length?{x:D.reduce((a,b)=>a+b%16,0)/D.length,y:D.reduce((a,b)=>a+((b/16)|0),0)/D.length}:null;
  const out={at:here,moment,x:[],y:[],z:[],self:this.scr.self?{x:this.scr.self.x,y:this.scr.self.y}:null}, edges=[];
  for(const k of ['x','y','z']) for(const a of (this.feelSet||FEEL)[k]){ if(!this.A.includes(a)) continue;
    n.load(c.s); spent+=this.act(n,a); const f1=screenShape(n.frame), D=[]; for(let b=0;b<240;b++) if(f1[b]!==f0[b]&&!mask[b]) D.push(b);
    const sig=this.look(n); edges.push({a,sig,st:this.map.has(sig)?null:n.save(),fc:this.lastFC,blank:this.lastBlank});
    const frac=D.length/240, moved=sig!==here;
    if(k==='z'){ const blank=this.lastBlank; let still=false; if(moment&&moved){ spent+=this.act(n,0); still=this.look(n)===sig; }
      out.z.push({a,frac,door:blank||frac>.5||still,still,moved}); }   // in a show, a button after which the screen holds still is a way out of it
    else { const m=cen(D); out[k].push({a,moved,small:D.length>0&&D.length<24,cx:m?m.x:null,cy:m?m.y:null,n:D.length,D}); } }
  // with three agents, the ring holds for feelers too: Toph re-presses every reach on his own console, and only reaches he agrees with go on the map
  // memory eye: feelers look, but write nothing on the map. Tested: writing their presses made her miss 2 steps in 5 and fail a seed
  // (a press that moves a byte the tracker hasn't learned yet gives a key that won't hold); the screen eye has no such gap.
  if(this.eye==='track'){ edges.length=0; out.moment=false; }
  let ok=edges; if(this.agents&&this.agents[1]){ const t=this.agents[1].sim; ok=[]; for(const e of edges){ t.load(c.s); spent+=this.act(t,e.a); if(this.look(t)===e.sig) ok.push(e); else this.feelRefused=(this.feelRefused||0)+1; } }
  for(const e of ok){ const had=this.map.has(e.sig); this.remember(e.sig,had?null:e.st,e.fc); if(!had) this.newSince++; c.out.set(e.a,e.sig); this.tally(e.a,e.sig!==here); this.markDoor(here,e.sig,e.blank,e.a); }
  // where she is: the blocks that change whichever way she goes (she always leaves the spot she stood on).
  // Where she went: what a reach changed, minus that spot. With only one way open she can't separate the two: her eye's crosshair stands in.
  const mv=[...out.x,...out.y].filter(r=>r.small&&r.D);
  if(mv.length>=2){ let S0=new Set(mv[0].D); for(const r of mv.slice(1)) S0=new Set(r.D.filter(b=>S0.has(b)));
    if(S0.size){ out.self=cen([...S0]); out.selfFrom='feelers'; for(const r of mv){ const nb=r.D.filter(b=>!S0.has(b)); if(nb.length){ const m=cen(nb); r.ex=m.x; r.ey=m.y; } } } }
  if(out.self) for(const r of mv) if(r.ex==null){ r.ex=out.self.x+2*(r.cx-out.self.x); r.ey=out.self.y+2*(r.cy-out.self.y); }
  for(const r of mv) delete r.D;
  this.applyFeel(out); this.feels=(this.feels||0)+1; return spent; };
// what feelers teach the map: a way through is a doorway; a moment of a show, and the moments its presses lead to, are never walked to
Navigator.prototype.applyFeel=function(out){ const c=this.map.get(out.at); this.feelers=out; (this.feelAt||(this.feelAt=new Map())).set(out.at,out); if(!c) return;
  for(const r of out.z) if(r.door&&r.moved){ const t=c.out.get(r.a), tc=t&&this.map.get(t); if(tc&&!tc.door){ tc.door=true; this.doors=(this.doors||0)+1; this.doorN.set(r.a,(this.doorN.get(r.a)||0)+1); } }
  if(out.moment){ c.moment=true; for(const t of c.out.values()){ const tc=this.map.get(t); if(tc&&!tc.door&&t!==out.at) tc.moment=true; } } };
// ---- RUNNING MEMORY (v3.3, the user's "jane should have access to the running memory of the emu"). Live views, not copies,
// of the console she is looking at, the same for both cores: RAM (2 KB), the sprite table OAM (64 sprites x 4 bytes), the background
// tile maps (VRAM, 4 KB), the palette (32 B), and the cartridge's save RAM (PRG-RAM, 8 KB).
// v3.4: also the picture chip's registers: ctrl (which background screen is shown, sprite size), mask (rendering on/off), t (scroll).
// In the WASM core they sit after the byte arrays: ctrl at +22852, mask +22856, t +22872 (checked against the JS core).
const PPU_OFF={ctrl:22852,mask:22856,t:22872};
function memOf(n){ if(n&&n.w&&n.w.mem){ const b=n.w.mem(), o=n.w.base, dv=new DataView(b.buffer,b.byteOffset); const ctrl=dv.getInt32(o+PPU_OFF.ctrl,true);
    return {ram:b.subarray(o,o+2048),vram:b.subarray(o+2048,o+6144),pal:b.subarray(o+6144,o+6176),oam:b.subarray(o+6176,o+6432),prg:b.subarray(o+6432,o+14624),ctrl,mask:dv.getInt32(o+PPU_OFF.mask,true),t:dv.getInt32(o+PPU_OFF.t,true),tall:!!(ctrl&0x20)}; }
  return n?{ram:n.ram,vram:n.vram,pal:n.pal,oam:n.oam,prg:n.map&&n.map.prgRam,ctrl:n.ctrl,mask:n.mask,t:n.t,tall:!!(n.ctrl&0x20)}:null; }   // tall: 8x16 sprites (PPU control bit 5; the JS core only)
// the same views from a SAVED moment (a JS-core save has the arrays; a WASM save is its memory block, same offsets as memOf)
function memOfState(st){ if(st.vram) return {ram:st.ram,vram:st.vram,pal:st.pal,oam:st.oam,prg:st.prgRam,ctrl:st.ppu[0],mask:st.ppu[1],t:st.ppu[5],tall:!!(st.ppu[0]&0x20)};
  const r=st.raw, dv=new DataView(r.buffer,r.byteOffset), ctrl=dv.getInt32(PPU_OFF.ctrl,true); return {ram:r.subarray(0,2048),vram:r.subarray(2048,6144),pal:r.subarray(6144,6176),oam:r.subarray(6176,6432),prg:r.subarray(6432,14624),ctrl,mask:dv.getInt32(PPU_OFF.mask,true),t:dv.getInt32(PPU_OFF.t,true),tall:!!(ctrl&0x20)}; }
// the sprite table as things: each shown sprite (y below $EF) is an 8x8 box; boxes that touch are one thing (a metasprite).
// A stack of 4 or more identical sprites is parked, not shown (some games park unused sprites on screen with a blank tile).
function oamThings(oam,tall){ const h=tall?16:8, sp=[]; for(let i=0;i<64;i++){ const y=oam[i*4]; if(y>=0xEF) continue; sp.push({i,x:oam[i*4+3],y:y+1,t:oam[i*4+1],a:oam[i*4+2]}); }
  const dup=new Map(); for(const p of sp){ const k=p.x+','+p.y+','+p.t; dup.set(k,(dup.get(k)||0)+1); } const vis=sp.filter(p=>dup.get(p.x+','+p.y+','+p.t)<4);
  const par=vis.map((_,i)=>i), f=i=>par[i]===i?i:(par[i]=f(par[i]));
  for(let a=0;a<vis.length;a++) for(let b=a+1;b<vis.length;b++){ const A=vis[a], B=vis[b]; if(A.x<=B.x+9&&B.x<=A.x+9&&A.y<=B.y+h+1&&B.y<=A.y+h+1) par[f(a)]=f(b); }
  const g=new Map(); vis.forEach((p,i)=>{ const r=f(i); if(!g.has(r)) g.set(r,[]); g.get(r).push(p); });
  return [...g.values()].map(ps=>{ const x0=Math.min(...ps.map(p=>p.x)), y0=Math.min(...ps.map(p=>p.y)), x1=Math.max(...ps.map(p=>p.x))+8, y1=Math.max(...ps.map(p=>p.y))+h;
    return {x0,y0,x1,y1,cx:(x0+x1)/2,cy:(y0+y1)/2,n:ps.length,slots:ps.map(p=>p.i),pal:ps[0].a&3,sig:[...new Set(ps.map(p=>p.t))].sort((a,b)=>a-b).join('.'),ps,h}; }); }
function thingOf(ps,h){ const x0=Math.min(...ps.map(p=>p.x)), y0=Math.min(...ps.map(p=>p.y)), x1=Math.max(...ps.map(p=>p.x))+8, y1=Math.max(...ps.map(p=>p.y))+h;
  return {x0,y0,x1,y1,cx:(x0+x1)/2,cy:(y0+y1)/2,n:ps.length,slots:ps.map(p=>p.i),pal:ps[0].a&3,sig:[...new Set(ps.map(p=>p.t))].sort((a,b)=>a-b).join('.'),ps,h}; }
// ---- RAYS {{x,y:z}} (v3.2, the user's screenshot of another trainer: "see how it has the lines from the character to define the
// environment"). From where she is, lines to what her eye can pick out on the screen, each labelled {{x,y:z}}: x and y the offset in
// pixels (right and down are +), z the straight-line distance. Drawn in her feeler colours: x leg orange, y leg green, z line blue.
// From the PIXELS only: the screen in 4-pixel cells, each cell its commonest colour; cells of one colour that touch make a region.
//   floor   the region she stands in (the one her own sprite sits inside)
//   wall    a colour that makes a big region (more than 192 cells) other than the floor's; every region of it is wall. Rays go 4 ways
//           and 4 diagonals, 1 px at a time, to the first wall pixel
//   object  a small region (4 to 192 cells) of a non-terrain colour that is not her: a line to its middle, with line of sight
//   mover   an object most of whose cells move by themselves (her eye's noise mask)
// d/dt: how fast z changed since the last look, matched to the nearest object of the same tag (negative = getting closer).
function sceneRays(frame,self,mask,prev,t,mem){ const Q=4, CW=256/Q, CH=240/Q, BIG=192, col=new Int16Array(CW*CH);   // 4-pixel cells: at 8, an 8x8 sprite that straddles cells owned none of them (tested)
  const h=new Uint8Array(64); for(let cy=0;cy<CH;cy++) for(let cx=0;cx<CW;cx++){ let best=-1, bn=0; for(let yy=0;yy<Q;yy++) for(let xx=0;xx<Q;xx++){ const v=frame[(cy*Q+yy)*256+cx*Q+xx]&63; if(++h[v]>bn){ bn=h[v]; best=v; } }
    for(let yy=0;yy<Q;yy++) for(let xx=0;xx<Q;xx++) h[frame[(cy*Q+yy)*256+cx*Q+xx]&63]=0; col[cy*CW+cx]=best; }
  const reg=new Int32Array(CW*CH).fill(-1), regs=[];
  for(let i=0;i<CW*CH;i++) if(reg[i]<0){ const r={id:regs.length,c:col[i],cells:[]}; regs.push(r); const q=[i]; reg[i]=r.id;
    while(q.length){ const j=q.pop(); r.cells.push(j); const x=j%CW, y=(j/CW)|0; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const X=x+dx, Y=y+dy; if(X<0||Y<0||X>=CW||Y>=CH) continue; const k=Y*CW+X; if(reg[k]<0&&col[k]===col[j]){ reg[k]=r.id; q.push(k); } } } }
  let sx=Math.max(0,Math.min(255,self.x)), sy=Math.max(0,Math.min(239,self.y));
  // SNAP: her eye's crosshair is rough (it is the middle of her last move). The sprite she is: the small region, not of a terrain
  // colour, nearest that guess (within 24 px), favouring the colour she has been before. Its middle is where the rays start.
  const terr0=new Set(regs.filter(r=>r.cells.length>BIG).map(r=>r.c)), sv=new Map(prev&&prev.selfVotes||[]); let me=null, snapped=false;
  // with the running memory, the sprite table says exactly where each sprite is: snap to the thing nearest the guess (within 24 px)
  const things=mem&&mem.oam?oamThings(mem.oam,mem.tall):null; let meT=null;
  // which one is her: the thing whose tiles she has been before (voted every look), then the nearest. Nearest alone snapped to a walker
  // passing by (tested: 1 square in 60)
  const tv=new Map(prev&&prev.tileVotes||[]);
  // her tiles: the most-voted signature's tiles. A thing that holds some of hers and some not is two things touching: split it
  // (votes are per TILE, not per set of tiles: a walking animation changes the set every few frames)
  if(things&&tv.size){ let tn=0; for(const v of tv.values()) tn=Math.max(tn,v); const mine=new Set([...tv].filter(([,v])=>v>=tn/4).map(([k])=>+k));
    for(let i=things.length-1;i>=0;i--){ const T=things[i], a=T.ps.filter(p=>mine.has(p.t)), b=T.ps.filter(p=>!mine.has(p.t)); if(a.length&&b.length&&tn>=3){ things.splice(i,1,thingOf(a,T.h),thingOf(b,T.h)); } } }
  if(things&&!self.exact){ let bs=-1e9; for(const T of things){ const d=Math.hypot(T.cx-sx,T.cy-sy); if(d>24) continue; const sc=Math.min(T.ps.reduce((a,p)=>a+(tv.get(p.t)||0),0)/T.ps.length,8)*6-d; if(sc>bs){ bs=sc; meT=T; } }
    if(meT){ sx=meT.cx; sy=meT.cy; snapped='oam'; for(const p of meT.ps) tv.set(p.t,(tv.get(p.t)||0)+1); } }
  if(!meT) { let best=null, bs=-1e9; for(const r of regs){ if(terr0.has(r.c)||r.cells.length>BIG) continue; let mx=0,my=0; for(const j of r.cells){ mx+=(j%CW)*Q+Q/2; my+=((j/CW)|0)*Q+Q/2; } mx/=r.cells.length; my/=r.cells.length;
      const d=Math.hypot(mx-sx,my-sy); if(d>24||self.exact) continue; const sc=(sv.get(r.c)||0)*4-d; if(sc>bs){ bs=sc; best={r,mx,my}; } }
    if(best){ me=best.r; sx=best.mx; sy=best.my; snapped=true; sv.set(best.r.c,(sv.get(best.r.c)||0)+1); } }
  if(meT&&!me){ const r=regs[reg[((Math.min(239,sy)/Q)|0)*CW+((Math.min(255,sx)/Q)|0)]]; if(r&&!terr0.has(r.c)&&r.cells.length<=BIG) me=r; }
  const si=((sy/Q)|0)*CW+((sx/Q)|0); if(!me) me=regs[reg[si]];
  // her own region: if it is small (her sprite), the floor is the region that borders it most
  // the floor: vote among 16 points on a ring around her middle (6 and 10 px out), counting only big regions. Her sprite can overlap
  // a wall's edge, so "the region beside her sprite" was not enough (tested: 41 of 240 wall rays wrong, all where the sprite overlapped)
  let floor=me; { const v=new Map(); for(const R of [6,10]) for(let k=0;k<8;k++){ const x=Math.round(sx+R*Math.cos(k*Math.PI/4)), y=Math.round(sy+R*Math.sin(k*Math.PI/4)); if(x<0||y<0||x>255||y>239) continue;
      const r=regs[reg[((y/Q)|0)*CW+((x/Q)|0)]]; if(r.cells.length>BIG) v.set(r.c,(v.get(r.c)||0)+1); }
    // ...summed over every look so far (she only ever moves through floor), so one look where she straddles an edge can't flip it
    const votes=new Map(prev&&prev.votes||[]); for(const [c,k] of v) votes.set(c,(votes.get(c)||0)+k); var VOTES=votes;
    let bn=0, fc=null; for(const [c,k] of votes) if(k>bn){ bn=k; fc=c; } if(fc!==null) floor={c:fc,cells:[]}; }
  // a colour that makes any big region is terrain: every region of that colour is wall (an island of wall is still wall; tested: the
  // maze's inner island read as an object and rays passed through it)
  const big=r=>r.cells.length>BIG, terr=new Set(regs.filter(big).map(r=>r.c)), isWall=i=>{ const r=regs[reg[i]]; return terr.has(r.c)&&r.c!==floor.c; };
  const out=[], mk=(tag,x,y,extra)=>{ const dx=Math.round(x-sx), dy=Math.round(y-sy); out.push(Object.assign({tag,dx,dy,z:Math.round(Math.hypot(dx,dy))},extra)); };
  // walls: march 1 pixel at a time from her middle; stop at the first pixel inside a wall cell
  for(const [ux,uy,nm] of [[1,0,'→'],[-1,0,'←'],[0,-1,'↑'],[0,1,'↓'],[1,-1,'↗'],[-1,-1,'↖'],[1,1,'↘'],[-1,1,'↙']]){ let x=sx, y=sy, hit=null;
    for(let k=0;k<400;k++){ x+=ux; y+=uy; if(x<0||y<0||x>255||y>239) break; if(isWall(((y/Q)|0)*CW+((x/Q)|0))){ hit=[x,y]; break; } }
    if(hit) mk('wall',hit[0],hit[1],{dir:nm,los:'CLEAR'}); }
  // objects: small regions other than hers
  const underSprite=(x,y)=>things&&things.some(T=>x>=T.x0-2&&x<=T.x1+2&&y>=T.y0-2&&y<=T.y1+2);
  const los=(mx,my,skip)=>{ const n=Math.ceil(Math.hypot(mx-sx,my-sy)); for(let k=1;k<n;k++){ const x=sx+(mx-sx)*k/n, y=sy+(my-sy)*k/n; if(x<0||y<0||x>255||y>239) break; const i=((y/Q)|0)*CW+((x/Q)|0); if(skip&&skip(x,y)) break; if(isWall(i)) return 'BLOCKED'; } return 'CLEAR'; };
  if(things) for(const T of things){ if(T===meT) continue; const pv=prev&&prev.things; let moved=false, dzdt=null;
    if(pv){ let bp=null, bd=12; for(const P of pv){ const d=Math.hypot(P.cx-T.cx,P.cy-T.cy); if(d<bd){ bd=d; bp=P; } } if(bp&&(bp.cx!==T.cx||bp.cy!==T.cy)) moved=true;
      if(bp&&t>prev.t){ const z0=Math.hypot(bp.cx-prev.sx,bp.cy-prev.sy), z1=Math.hypot(T.cx-sx,T.cy-sy); dzdt=(z1-z0)/(t-prev.t); } }
    mk(moved?'mover':'sprite',T.cx,T.cy,{los:los(T.cx,T.cy,(x,y)=>x>=T.x0&&x<T.x1&&y>=T.y0&&y<T.y1),cells:T.n,from:'oam',slots:T.slots,dzdt}); }
  for(const r of regs){ if(r===me||terr.has(r.c)||r.cells.length<4) continue; if(things){ let mx=0,my=0; for(const j of r.cells){ mx+=(j%CW)*Q+Q/2; my+=((j/CW)|0)*Q+Q/2; } if(underSprite(mx/r.cells.length,my/r.cells.length)) continue; } let mx=0, my=0, mv=0; for(const j of r.cells){ mx+=(j%CW)*Q+Q/2; my+=((j/CW)|0)*Q+Q/2; const b=((((j/CW)|0)*Q)>>4)*16+(((j%CW)*Q)>>4); if(mask&&mask[b]) mv++; }
    mx/=r.cells.length; my/=r.cells.length; let los='CLEAR'; const n=Math.ceil(Math.hypot(mx-sx,my-sy));
    for(let k=1;k<n;k++){ const x=sx+(mx-sx)*k/n, y=sy+(my-sy)*k/n, i=((y/Q)|0)*CW+((x/Q)|0); if(reg[i]===r.id) break; if(isWall(i)){ los='BLOCKED'; break; } }
    mk(mv>r.cells.length/2?'mover':'object',mx,my,{los,cells:r.cells.length,colour:r.c}); }
  // d/dt against the last look
  for(const o of out) if(o.tag!=='wall'&&o.from!=='oam'&&prev&&prev.list){ let best=null, bd=24; for(const p of prev.list) if(p.tag===o.tag){ const d=Math.hypot(p.dx+prev.sx-(o.dx+sx),p.dy+prev.sy-(o.dy+sy)); if(d<bd){ bd=d; best=p; } } if(best&&t>prev.t) o.dzdt=(o.z-best.z)/(t-prev.t); }
  for(const o of out) o.pri=(o.tag==='mover'?40:o.tag==='object'?25:10)+(o.los==='CLEAR'?20:0)+Math.max(0,30-o.z/8)+(o.dzdt<0?15:0);
  out.sort((a,b)=>b.pri-a.pri); return {list:out,sx,sy,t,floor:floor.c,votes:[...VOTES],selfVotes:[...sv],snapped,things,me:meT,tileVotes:[...tv]}; }
// ---- REFLEX (v3.6, the user's "i want this level of action from a standalone .html"). Go-Explore's second half, ROBUSTIFY: her
// map found a way to a doorway; now she distills it into a small neural network she can play by alone, in real time, from power-on,
// with no map, no save states and no planning: what she sees -> which button. Trained here, in plain JavaScript (no library).
//   sees:    the screen's 240 blocks (her eye's shape values), where her sprite is (the memory eye's viewer), rendering on/off
//   network: 244 -> 64 (tanh) -> one score per button (softmax), Adam
//   teacher: the map. From any remembered place, the first press of the shortest known route to the goal (DAgger: she plays, the
//            map says what it would have pressed, and those become training examples too, so she learns to recover from her own slips)
//   tested:  from power-on, after a random 0-30 frame wait, with 5% of presses repeated by accident (sticky buttons, as Go-Explore did)
class Reflex{ constructor(nIn,nH,nOut,rng){ this.nIn=nIn; this.nH=nH; this.nOut=nOut; const r=rng||Math.random, g=()=>{ let u=0,v=0; while(!u) u=r(); v=r(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
    this.W1=Float32Array.from({length:nH*nIn},()=>g()*Math.sqrt(1/nIn)); this.b1=new Float32Array(nH); this.W2=Float32Array.from({length:nOut*nH},()=>g()*Math.sqrt(1/nH)); this.b2=new Float32Array(nOut);
    this.m=[this.W1,this.b1,this.W2,this.b2].map(a=>new Float32Array(a.length)); this.v=this.m.map(a=>new Float32Array(a.length)); this.t=0; }
  forward(x){ const {nIn,nH,nOut,W1,b1,W2,b2}=this, h=new Float32Array(nH), o=new Float32Array(nOut);
    for(let j=0;j<nH;j++){ let z=b1[j]; const r=j*nIn; for(let i=0;i<nIn;i++) z+=W1[r+i]*x[i]; h[j]=Math.tanh(z); }
    let mx=-1e9; for(let k=0;k<nOut;k++){ let z=b2[k]; const r=k*nH; for(let j=0;j<nH;j++) z+=W2[r+j]*h[j]; o[k]=z; if(z>mx) mx=z; }
    let s=0; for(let k=0;k<nOut;k++){ o[k]=Math.exp(o[k]-mx); s+=o[k]; } for(let k=0;k<nOut;k++) o[k]/=s; return {h,p:o}; }
  // one Adam step on a batch of [x, target index]; returns the mean cross-entropy
  train(batch,lr){ const {nIn,nH,nOut,W1,W2}=this, G=[new Float32Array(W1.length),new Float32Array(nH),new Float32Array(W2.length),new Float32Array(nOut)]; let loss=0;
    for(const [x,y] of batch){ const {h,p}=this.forward(x); loss-=Math.log(p[y]+1e-9); const dh=new Float32Array(nH);
      for(let k=0;k<nOut;k++){ const d=p[k]-(k===y?1:0); G[3][k]+=d; const r=k*nH; for(let j=0;j<nH;j++){ G[2][r+j]+=d*h[j]; dh[j]+=d*W2[r+j]; } }
      for(let j=0;j<nH;j++){ const d=dh[j]*(1-h[j]*h[j]); if(!d) continue; G[1][j]+=d; const r=j*nIn; for(let i=0;i<nIn;i++) if(x[i]) G[0][r+i]+=d*x[i]; } }
    this.t++; const P=[this.W1,this.b1,this.W2,this.b2], b1=.9, b2=.999, n=batch.length;
    for(let q=0;q<4;q++){ const w=P[q], g=G[q], m=this.m[q], v=this.v[q]; for(let i=0;i<w.length;i++){ const gi=g[i]/n; m[i]=b1*m[i]+(1-b1)*gi; v[i]=b2*v[i]+(1-b2)*gi*gi; w[i]-=lr*(m[i]/(1-Math.pow(b1,this.t)))/(Math.sqrt(v[i]/(1-Math.pow(b2,this.t)))+1e-8); } }
    return loss/n; }
  export(){ return {nIn:this.nIn,nH:this.nH,nOut:this.nOut,W1:Array.from(this.W1),b1:Array.from(this.b1),W2:Array.from(this.W2),b2:Array.from(this.b2)}; }
  static import(e){ const r=new Reflex(e.nIn,e.nH,e.nOut); r.W1=Float32Array.from(e.W1); r.b1=Float32Array.from(e.b1); r.W2=Float32Array.from(e.W2); r.b2=Float32Array.from(e.b2); return r; } }
// what the reflex sees
// (her position as ONE-HOT 8-px column (32) and row (30): as two decimals, one map square was 0.06 apart and the network could not tell
//  squares apart; tested: it pressed UP into a wall forever where the teacher said RIGHT)
const REFLEX_IN=240+32+30+2;
function reflexObs(n,vw){ const fc=screenShape(n.frame), M=memOf(n), x=new Float32Array(REFLEX_IN); for(let b=0;b<240;b++) x[b]=fc[b]/288;
  const T=vw?vw.self(M):null; if(T){ x[240+Math.min(31,(T.cx/8)|0)]=1; x[272+Math.min(29,(T.cy/8)|0)]=1; x[302]=1; } x[303]=(M.mask&0x18)?1:0; return x; }
// the goal: of the doorways her map can reach from where she first stood, the one found last (the deepest)
Navigator.prototype.startKeyNow=function(){ if(!this.startState) return null; this.sim.load(this.startState); return this.look(this.sim); };   // keys move when the eye relearns: ask again
// v3.6: search from EVERY remembered moment in the start's room, not one exact key: in an intro the game moves her sprite by itself, so the
// power-on key wobbles (tested on the page: '1,6' one run, '2,6' the next, and from '2,6' only the overworld's first door was reachable)
Navigator.prototype.reflexGoal=function(){ const sk=this.startKeyNow(); if(!sk) return null; const room=sk.split(':')[0], q=[sk]; for(const k of this.map.keys()) if(k!==sk&&k.split(':')[0]===room) q.push(k);
  // the newest doorway anywhere on her map (outside the start's own room) is the goal; whether a route to it is known is the teacher's
  // question, and Robustify says 'not yet' when none is (tested on the page: requiring the route here fell back to the overworld's first door)
  const st=new Set(q); let best=null; for(const c of this.map.values()) if(c.door&&!st.has(c.sig)&&(!best||c.born>best.born)) best=c;
  return best?best.sig:null; };
// the teacher: for every remembered place, the first press of a shortest known route to the goal (one backward search)
Navigator.prototype.teacher=function(goal){ const back=new Map(); for(const c of this.map.values()) for(const [a,t] of c.out){ if(t===c.sig) continue; if(!back.has(t)) back.set(t,[]); back.get(t).push([c.sig,a]); }
  const T=new Map([[goal,{d:0,a:null}]]), q=[goal]; for(let i=0;i<q.length;i++){ const d=T.get(q[i]).d; for(const [s,a] of back.get(q[i])||[]) if(!T.has(s)){ T.set(s,{d:d+1,a}); q.push(s); } } return T; };
// ROBUSTIFY: rounds of (play, ask the teacher, train). `tick(ms)` does at most ms of work, so a page can run it between frames.
class Robustify{ constructor(nav,opt={}){ this.nav=nav; this.sim=opt.sim||nav.sim; this.goal=opt.goal||nav.reflexGoal(); this.start=opt.start||nav.startState; this.A=nav.A;
    this.rng=opt.rng||Math.random; this.net=opt.net||new Reflex(REFLEX_IN,64,this.A.length,this.rng); this.T=this.goal?nav.teacher(this.goal):new Map(); this.data=[];
    // a place the teacher has never seen: use the best known move anywhere in the same ROOM (in an intro the game walks her sprite
    // around by itself, so its moments are all different places; tested: the teacher got lost in the intro 8 times of 8)
    this.R=new Map(); for(const [k,t] of this.T){ if(t.a==null) continue; const r=k.split(':')[0], b=this.R.get(r); if(!b||t.d<b.d) this.R.set(r,t); }
    this.rounds=opt.rounds||5; this.eps=opt.episodes||12; this.maxSteps=opt.maxSteps||160; this.sticky=opt.sticky==null?.05:opt.sticky; this.delay=opt.delay==null?30:opt.delay;
    this.round=0; this.ep=0; this.phase='play'; this.epoch=0; this.epochs=opt.epochs||25; this.lr=opt.lr||3e-3; this.loss=null; this.log=[]; this.done=!this.goal||!(()=>{ const k=nav.look(this.at0()); return this.T.has(k)||this.R.has(k.split(':')[0]); })();
    if(this.done) this.why=!this.goal?'no doorway reachable from where she started yet':'the map has no route from the start to the goal'; }
  at0(){ const n=this.sim; n.load(this.start); return n; }
  // one episode: power-on moment, a random wait, then she presses; the teacher labels every remembered place she passes through.
  // mix = chance of following the teacher instead of the net this round (all teacher in round 0, then fading out: DAgger)
  episode(mix,label){ const n=this.sim, nav=this.nav, vw=nav.vw; n.load(this.start); n.pads[0]=0; const w=Math.floor(this.rng()*(this.delay+1)); for(let f=0;f<w;f++) n.runFrame();
    let prev=0, steps=0, got=false; const seenK=new Map();
    for(;steps<this.maxSteps;steps++){ const k=nav.look(n); if(k===this.goal){ got=true; break; } const x=reflexObs(n,vw), t=this.T.get(k)||this.R.get(k.split(':')[0]);
      if(label&&t&&t.a!=null) this.data.push([x,this.A.indexOf(t.a)]);
      let a; if(t&&t.a!=null&&this.rng()<mix) a=t.a; else { const {p}=this.net.forward(x); let bi=0; for(let i=1;i<p.length;i++) if(p[i]>p[bi]) bi=i; a=this.A[bi]; }
      if(this.rng()<this.sticky) a=prev; prev=a; nav.act(n,a);
      seenK.set(k,(seenK.get(k)||0)+1); if(seenK.get(k)>12) break; }   // stuck in one place: give up the episode
    return {got,steps}; }
  tick(ms){ const t0=performance.now(); while(!this.done&&performance.now()-t0<ms){
      if(this.phase==='play'){ const mix=Math.max(0,1-this.round/Math.max(1,this.rounds-1)); this.episode(mix,true); if(++this.ep>=this.eps){ this.ep=0; this.phase='train'; this.epoch=0; } }
      else { // one epoch of shuffled minibatches
        const D=this.data; for(let i=D.length-1;i>0;i--){ const j=Math.floor(this.rng()*(i+1)); [D[i],D[j]]=[D[j],D[i]]; } let L=0, nb=0;
        for(let i=0;i<D.length;i+=32){ L+=this.net.train(D.slice(i,i+32),this.lr); nb++; } this.loss=L/Math.max(1,nb);
        if(++this.epoch>=this.epochs){ this.log.push({round:this.round,examples:D.length,loss:+this.loss.toFixed(3)}); this.phase='play'; if(++this.round>=this.rounds) this.done=true; } } }
    return this.done; }
  // test the reflex ALONE: no teacher, no map lookups for choosing, no save states during play (the map is used only to know the goal was reached)
  evaluate(n_){ let ok=0, steps=0; const R=[]; for(let i=0;i<n_;i++){ const r=this.episode(0,false); R.push(r); if(r.got){ ok++; steps+=r.steps; } } return {ok,of:n_,meanSteps:ok?steps/ok:null,R}; } }
// ---- THE ±13 CODE (v3.6, the user's {{ a1..m13 [[ n-13..z-1 (( .01-.26 )) ]] }}: "should be able to communicate anything in code").
//   {{ }}  a..m = +1..+13          [[ ]]  n..z = -13..-1          so  -x  is the mirror letter (a<->z, b<->y, m<->n): Atbash
//   0      the gap between words (no letter is 0)
//   (( ))  anything else (capitals, digits, punctuation, any language, emoji): each UTF-8 byte as two base-26 digits written as
//          the ordinals .01-.26 (digit d -> .(d+1)), so a byte is a pair like .03.14 (= 2*26+13 = 65, "A")
// A message is numbers separated by spaces: plain digits, signs and dots, which no text encoding can garble.
const N13={ enc(text){ const out=[], b=new TextEncoder().encode(text);
    for(let i=0;i<b.length;i++){ const v=b[i]; if(v>=97&&v<=122){ const o=v-96; out.push(String(o<=13?o:o-27)); } else if(v===32) out.push('0');
      else { const h=Math.floor(v/26), l=v%26, f=d=>'.'+String(d+1).padStart(2,'0'); out.push(f(h)+f(l)); } } return out.join(' '); },
  dec(code){ const bytes=[]; for(const t of code.trim().split(/\s+/)){ if(!t) continue;
      if(t[0]==='.'){ const m=t.match(/^\.(\d\d)\.(\d\d)$/); if(!m) throw Error('not a byte pair: '+t); const h=+m[1]-1, l=+m[2]-1; if(h<0||h>25||l<0||l>25||h*26+l>255) throw Error('out of range: '+t); bytes.push(h*26+l); }
      else { const x=+t; if(!Number.isInteger(x)||x<-13||x>13) throw Error('not a letter number: '+t); bytes.push(x===0?32:96+(x>0?x:x+27)); } }
    return new TextDecoder().decode(Uint8Array.from(bytes)); },
  mirror(code){ return code.split(' ').map(t=>/^-?\d+$/.test(t)&&t!=='0'?String(-t):t).join(' '); } };   // flip every letter: Atbash
// ---- MEMORY POOL (v3.0, the user's "start a memory pool"): what she has learned about a game outlives the page.
// One pool per game (keyed by the cartridge's SHA-256) and per eye, shared by Jane, Toph, Patricia and the ghosts, kept in the browser.
// It holds the map (each place's key, saved moment, presses out of it, doorway mark), where she has stood, and the eye's own learning.
// Nothing comes back in unchecked: poolIn re-presses a sample of remembered presses on the imagining console first;
// one that lands anywhere else and the whole pool is refused (a changed emulator, or a different eye, makes old keys lie).
const POOL_VERSION=1;
Navigator.prototype.poolOut=function(cap){ const s=this.scr, t=this.tr;
  let cells=[...this.map.values()].filter(c=>c.s);
  if(cap&&cells.length>cap){ const keep=c=>(c.door?1e6:0)+(this.walked.has(c.sig)?1e5:0)+c.out.size; cells=cells.sort((a,b)=>keep(b)-keep(a)).slice(0,cap); }
  const keepSet=new Set(cells.map(c=>c.sig));
  return {v:POOL_VERSION, eye:this.eye, saved:Date.now(), vw:this.vw.export(),
    scr:{probes:s.probes,noise:Array.from(s.noise),mine:Array.from(s.mine),mis:Array.from(s.mis),struck:[...s.struck],noiseW:Array.from(s.noiseW),wTot:s.wTot,ver:s.ver},
    tr:{probes:t.probes,unst:Array.from(t.unst),ctrl:Array.from(t.ctrl),jit:Array.from(t.jit),drop:[...t.drop],sur:Array.from(t.sur),mis:Array.from(t.mis),seen:t.seen.map(x=>[...x]),T:t.T.slice(),q:Array.from(t.q),ver:t.ver},
    cells:cells.map(c=>({sig:c.sig,s:c.s,n:c.n,fc:c.fc?Array.from(c.fc):null,door:!!c.door,moment:!!c.moment,out:[...c.out].filter(([,to])=>keepSet.has(to))})),
    walked:[...this.walked].filter(k=>keepSet.has(k)), doorN:[...this.doorN], tryN:[...this.tryN], effN:[...this.effN], doors:this.doors||0, lives:this.lives||0 }; };
Navigator.prototype.poolIn=function(p,checks){ if(!p||p.v!==POOL_VERSION||p.eye!==this.eye||!p.cells||!p.cells.length) return {ok:false,why:'no pool for this eye'};
  const s=this.scr, t=this.tr, back={map:this.map,walked:this.walked};
  // the eye first: keys only mean anything under the eye that wrote them
  Object.assign(s,{probes:p.scr.probes,noise:Uint16Array.from(p.scr.noise),mine:Uint16Array.from(p.scr.mine),mis:Uint8Array.from(p.scr.mis),struck:new Set(p.scr.struck),noiseW:Float32Array.from(p.scr.noiseW),wTot:p.scr.wTot});
  Object.assign(t,{probes:p.tr.probes,unst:Uint16Array.from(p.tr.unst),ctrl:Uint16Array.from(p.tr.ctrl),jit:Uint16Array.from(p.tr.jit),drop:new Set(p.tr.drop),sur:Uint8Array.from(p.tr.sur),mis:Uint8Array.from(p.tr.mis),seen:p.tr.seen.map(x=>new Set(x)),T:p.tr.T.slice(),q:Uint8Array.from(p.tr.q)});
  s.update(); s.ver=p.scr.ver; t.ver=p.tr.ver; if(p.vw) this.vw.import(p.vw);
  const map=new Map(); for(const c of p.cells) map.set(c.sig,{sig:c.sig,s:c.s,n:c.n,out:new Map(c.out),born:0,fc:c.fc?Uint8Array.from(c.fc):null,door:c.door,moment:!!c.moment});
  // the check: re-press remembered presses from their saved moments; every one must land where the pool says
  const cand=[]; for(const c of map.values()) for(const [a,to] of c.out) cand.push([c,a,to]);
  const n=this.sim, k=Math.min(checks||6,cand.length); let ok=0;
  for(let i=0;i<k;i++){ const [c,a,to]=cand[Math.floor(this.rng()*cand.length)]; n.load(c.s); this.act(n,a); if(this.look(n)!==to){ this.map=back.map; this.walked=back.walked; this.poolRefused=(this.poolRefused||0)+1;
      this.scr=new ScreenEye(); this.tr=new Tracker(); return {ok:false,why:`press ${a} from a remembered place landed somewhere else (${ok}/${k} checked before it)`}; } ok++; }
  this.map=map; this.walked=new Set(p.walked); this.doorN=new Map(p.doorN); this.tryN=new Map(p.tryN); this.effN=new Map(p.effN); this.doors=p.doors; this.lives=p.lives;
  this.here=null; this.cur=null; this.sceneProbes=9; this.fromPool={places:map.size,checked:k,saved:p.saved}; this.onRekey&&this.onRekey();
  return {ok:true,places:map.size,checked:k}; };
// ---- REASON13 (v3.7, the user's "build it into jane as a reasoning skill"): his tensor {-+{.01|.13 [ -+[.13|.01 ((a-z)) ]] }} as Jane's
// scratchpad for reasoning about her own map.  Rooms she has seen get letters a..z in the order she first saw them.  A doorway she has
// walked from room x into room y is a FACT at ADDRESS (x,y) of a 26x26 sheet F.  Reasoning = composing the sheet: (F^k)[x][y] > 0 means
// "x reaches y through k doors".  The tensor T = v(x)w carries no facts by its VALUES (rev1-1221: 144 values in 676 slots); it gives one
// number for everything she knows, the seal  v'Fw = sum over facts of T[x][y]  (a checksum: two different fact sheets CAN share it).
const T13=(()=>{ const v=[], w=[]; for(let i=0;i<26;i++){ v.push(i<13?(i+1)/100:(i-26)/100); w.push(i<13?(13-i)/100:-(i-12)/100); } return {v,w,at:(i,j)=>v[i]*w[j]}; })();
const ABC='abcdefghijklmnopqrstuvwxyz';
// v3.7.1 the witness: a room change counts only when the new room HOLDS for `stable` looks in a row (tested: without it an intro's animation
// flipped the room name 149 times in 2400 frames and made doors both ways). pressed = a button went down between the last settled room and the
// moment the new one first showed (minus `lead` frames: a press acts a little before the screen changes)
class Witness{ constructor(stable=3,lead=30){ this.stable=stable; this.lead=lead; this.room=null; this.cand=null; this.n=0; this.candAt=0; this.settledAt=0; this.presses=[]; }
  press(frame){ const P=this.presses; if(P[P.length-1]!==frame) P.push(frame); if(P.length>256) P.shift(); }
  step(room,frame){ if(this.room==null){ this.room=room; this.settledAt=frame; return null; }
    if(room===this.room){ this.cand=null; this.n=0; return null; }
    if(room!==this.cand){ this.cand=room; this.n=1; this.candAt=frame; } else this.n++;
    if(this.n<this.stable) return null;
    // ANY press in the window (fixed: v3.7.1 first used only the LATEST press, and she keeps pressing after the screen changes, so on the
    // page the START that took her into the map was called 'by itself')
    const lo=this.settledAt-this.lead, hi=this.candAt; const out=[this.room,room,this.presses.some(p=>p>=lo&&p<=hi)]; this.room=room; this.settledAt=frame; this.cand=null; this.n=0; return out; } }
class Reason13{
  constructor(){ this.name=new Map(); this.F=Array.from({length:26},()=>new Uint8Array(26)); this.over=0; this.byPress=new Set(); this.byItself=new Set(); }
  // v3.7.1: a room change SEEN on the real console (whoever played: Jane, the reflex, you). pressed = a button was down just before.
  // tested on the user's real run: 3 of 10 rooms had no door in or out, because moves made while someone else held the pad never reached
  // her map; and a 6-room chain with 'no way back' was the game's intro running by itself (time, not places)
  witness(fromRoom,toRoom,pressed){ const x=this.letter(fromRoom), y=this.letter(toRoom); if(x<0||y<0||x===y) return false; this.fact(x,y); (pressed?this.byPress:this.byItself).add(x*26+y); return true; }
  static roomOf(k){ if(k==null) return null; const i=String(k).indexOf(':'); return i<0?String(k):String(k).slice(0,i); }
  letter(room){ if(!this.name.has(room)){ if(this.name.size>=26){ this.over++; return -1; } this.name.set(room,this.name.size); } return this.name.get(room); }
  fact(x,y){ if(x<0||y<0||x===y) return false; const had=this.F[x][y]; this.F[x][y]=1; return !had; }
  // read her map: name rooms in order of birth, record every move whose result lies in another room
  fromMap(map){ const cells=[...map.values()].sort((a,b)=>(a.born||0)-(b.born||0)); let added=0;
    for(const c of cells) this.letter(Reason13.roomOf(c.sig));
    this.untried=new Array(26).fill(0); this.nA=0; for(const c of cells){ const x=this.letter(Reason13.roomOf(c.sig)); if(x<0) continue; const A=c.nA||17; this.nA=A; this.untried[x]+=Math.max(0,A-c.out.size); }
    for(const c of cells){ const x=this.letter(Reason13.roomOf(c.sig)); for(const t of c.out.values()){ if(!map.has(t)) continue; if(this.fact(x,this.letter(Reason13.roomOf(t)))) added++; } }
    return added; }
  n(){ return this.name.size; }
  // fewest doors from x to y by composing the sheet (boolean matrix powers), or -1; k up to n
  reach(x,y){ if(x===y) return 0; const n=this.n(); let P=this.F.map(r=>Uint8Array.from(r));
    for(let k=1;k<=n;k++){ if(P[x][y]) return k; const Q=Array.from({length:26},()=>new Uint8Array(26));
      for(let i=0;i<n;i++) for(let m=0;m<n;m++) if(P[i][m]) for(let j=0;j<n;j++) if(this.F[m][j]) Q[i][j]=1; P=Q; } return -1; }
  seal(){ let s=0; for(let i=0;i<26;i++) for(let j=0;j<26;j++) if(this.F[i][j]) s+=T13.at(i,j); return Math.round(s*1e4); }
  facts(){ const out=[]; for(let i=0;i<26;i++) for(let j=0;j<26;j++) if(this.F[i][j]) out.push([i,j]); return out; }
  // her conclusions, plain and in the ±13 code.  start = the letter of the room she was switched on in
  conclude(start){ const n=this.n(), lines=[]; if(start==null||start<0) return lines;
    let far=-1, farK=0; const cant=[];
    for(let y=0;y<n;y++){ if(y===start) continue; const k=this.reach(start,y); if(k<0) cant.push(ABC[y]); else if(k>farK){ farK=k; far=y; } }
    const nf=this.facts().length; lines.push('i know '+n+' room'+(n===1?'':'s')+' and '+nf+' door'+(nf===1?'':'s'));
    if(far>=0) lines.push(ABC[start]+' reaches '+ABC[far]+' in '+farK+' door'+(farK===1?'':'s'));
    if(cant.length) lines.push('from '+ABC[start]+' i cannot reach '+cant.join(' '));
    const back=[]; for(let y=0;y<n;y++) if(y!==start&&this.reach(start,y)>0&&this.reach(y,start)<0) back.push(ABC[y]);
    if(back.length) lines.push('no way back from '+back.join(' '));
    const self=[...this.byItself].filter(d=>!this.byPress.has(d)).map(d=>ABC[(d/26)|0]+' to '+ABC[d%26]);
    if(self.length) lines.push('the game moved me by itself '+self.join(' '));
    const alone=[]; for(let y=0;y<n;y++){ let any=false; for(let x=0;x<n;x++) if(this.F[x][y]||this.F[y][x]) any=true; if(!any) alone.push(ABC[y]); }
    if(alone.length) lines.push('i saw '+alone.join(' ')+' but never a door in or out');
    return lines.map(t=>({text:t, code:N13.enc(t)})); }
  // v3.8 RECOMMEND (the user: "start making recomends"): what to do next, ranked, each with the facts (addresses) it rests on.
  // Kinds: ISLAND (seen, no door in or out: find one) · FRONTIER (reachable room with the most untried presses) · ONEWAY (a door with no way
  // back: save before it) · INTRO (a chain the game ran by itself: try START early to skip it) · REFLEX (the newest reachable room: train the
  // reflex to it). Silence is possible: a sheet with nothing open gets 'nothing to recommend'. Scores are my ordering (AMBER), not measured.
  recommend(start,opt={}){ const n=this.n(), out=[]; if(start==null||start<0||!n) return [{kind:'NONE',text:'nothing to recommend yet',score:0,why:[]}].map(r=>({...r,code:N13.enc(r.text)}));
    const reach=y=>this.reach(start,y);
    for(let y=0;y<n;y++){ let any=false; for(let x=0;x<n;x++) if(this.F[x][y]||this.F[y][x]) any=true; if(!any&&y!==start) out.push({kind:'ISLAND',room:y,score:90,text:'find a door to '+ABC[y]+' i saw it but never walked in',why:[]}); }
    if(this.untried){ let best=-1; for(let y=0;y<n;y++) if(reach(y)>=0&&this.untried[y]>0&&(best<0||this.untried[y]>this.untried[best])) best=y;
      if(best>=0) out.push({kind:'FRONTIER',room:best,score:60+Math.min(30,this.untried[best]/10),text:'explore '+ABC[best]+' it has '+this.untried[best]+' presses i never tried',why:[]}); }
    const self=new Set([...this.byItself].filter(d=>!this.byPress.has(d)));
    for(const [x,y] of this.facts()){ if(self.has(x*26+y)) continue; if(reach(x)>=0&&this.reach(y,x)<0) out.push({kind:'ONEWAY',room:y,score:50,text:'save before '+ABC[x]+' to '+ABC[y]+' there is no way back',why:['('+(x+1)+','+(y+1)+')']}); }
    const chain=[...self].map(d=>[(d/26)|0,d%26]); if(chain.length>=2){ const first=chain.map(c=>c[0]).sort((a,b)=>a-b)[0];
      out.push({kind:'INTRO',room:first,score:40+chain.length,text:'the game ran '+chain.length+' rooms by itself try start in '+ABC[first]+' to skip it',why:chain.map(([x,y])=>'('+(x+1)+','+(y+1)+')')}); }
    let newest=-1, nk=0; for(let y=0;y<n;y++){ if(y===start) continue; const k=reach(y); const pressedIn=this.facts().some(([a,b])=>b===y&&!self.has(a*26+b)); if(k>0&&pressedIn&&y>newest){ newest=y; nk=k; } }
    if(newest>=0) out.push({kind:'REFLEX',room:newest,score:30,text:'train the reflex to '+ABC[newest]+' '+nk+' door'+(nk>1?'s':'')+' from '+ABC[start],why:[]});
    out.sort((a,b)=>b.score-a.score);
    if(!out.length) out.push({kind:'NONE',text:'nothing to recommend every room is open both ways',score:0,why:[]});
    return out.map(r=>({...r,code:N13.enc(r.text)})); }
  // a question in the code or in letters: two rooms -> the answer
  ask(q){ let t=String(q).trim(); if(/^[-0-9 .]+$/.test(t)) t=N13.dec(t); const r=t.toLowerCase().replace(/[^a-z]/g,''); if(r.length<2) return null;
    const x=ABC.indexOf(r[0]), y=ABC.indexOf(r[1]); if(x>=this.n()||y>=this.n()) return {x,y,k:null,text:'i have not seen room '+(x>=this.n()?r[0]:r[1])+' yet'};
    const k=this.reach(x,y); const text=k<0?r[0]+' never reaches '+r[1]:k===0?'same room':r[0]+' reaches '+r[1]+' in '+k+' door'+(k>1?'s':'');
    return {x,y,k,text,code:N13.enc(text),address:'('+(x+1)+','+(y+1)+')'}; } }
// ---- TRACK1PX (v3.9, the user: "how about a 1px x 240px x 1px x 240px or just the screen size grid where jane can track her movement").
// Her position (the sprite her eye found to be HER) is marked every frame on a 256x240 grid, one cell per screen pixel, one grid per room.
// The four-index version (from x,y -> to x,y at 1 px) is 256*240*256*240 = 3.8e9 cells: it is kept SPARSE, as a list of the moves that
// actually happened. Measured per button: how many pixels a frame of holding it moves her (dx,dy).
class Track1px{ constructor(){ this.rooms=new Map(); this.trail=[]; this.moves=new Map(); this.vel=new Map(); this.last=null; this.frames=0; this.seen=0; this.ab=null; }
  // v3.9.1 the user: "how about 1/3 of a pixel lol. 1/3r 1/3b 1/3g". Each pixel holds THREE layers, drawn as R G B subpixel stripes (768x240):
  //   R = she was here · G = she moved here with a button down · B = she moved here with NOTHING down (the game carried her).
  // Her 1/3-px x is a GUESS from her motion (alpha-beta filter on whole-pixel marks): the NES draws sprites on whole pixels only.
  grid(room){ let g=this.rooms.get(room); if(!g){ g={R:new Uint16Array(256*240),G:new Uint16Array(256*240),B:new Uint16Array(256*240)}; this.rooms.set(room,g); } return g; }
  step(room,pos,pad){ this.frames++; if(!pos){ this.last=null; this.ab=null; return null; } const x=Math.max(0,Math.min(255,Math.round(pos.cx))), y=Math.max(0,Math.min(239,Math.round(pos.cy)));
    this.seen++; const g=this.grid(room), i=y*256+x; if(g.R[i]<65535) g.R[i]++; this.trail.push([x,y]); if(this.trail.length>240) this.trail.shift();
    const L=this.last; if(L&&L.room===room){ const dx=x-L.x, dy=y-L.y; if(dx||dy){ const k=L.x+','+L.y+'>'+x+','+y; this.moves.set(k,(this.moves.get(k)||0)+1); const C=L.pad?g.G:g.B; if(C[i]<65535) C[i]++; }
      if(Math.abs(dx)<=16&&Math.abs(dy)<=16){ const v=this.vel.get(L.pad)||{n:0,dx:0,dy:0}; v.n++; v.dx+=dx; v.dy+=dy; this.vel.set(L.pad,v); } }
    if(!this.ab||!L||L.room!==room||Math.abs(x-L.x)>16) this.ab={x,v:0}; else { const p=this.ab.x+this.ab.v, r=x-p; this.ab.x=p+.5*r; this.ab.v+=.1*r; }
    this.last={room,x,y,pad}; return [x,y,Math.round(this.ab.x*3)/3]; }
  visited(room,layer='R'){ const g=this.rooms.get(room); if(!g) return 0; const a=g[layer]; let n=0; for(let k=0;k<a.length;k++) if(a[k]) n++; return n; }
  speeds(minN=20){ const out=[]; for(const [pad,v] of this.vel) if(v.n>=minN) out.push({pad,n:v.n,dx:v.dx/v.n,dy:v.dy/v.n}); return out.sort((a,b)=>a.pad-b.pad); }
  // the 768x240 subpixel image of one room: stripe 3x+0 = R, 3x+1 = G, 3x+2 = B, each scaled by its own max (log)
  stripes(room){ const g=this.rooms.get(room); const img=new Uint8ClampedArray(768*240*4); if(!g) return img; const mx={R:1,G:1,B:1}; for(const L of 'RGB') for(const v of g[L]) if(v>mx[L]) mx[L]=v;
    for(let y=0;y<240;y++) for(let x=0;x<256;x++){ const k=y*256+x; ['R','G','B'].forEach((L,s)=>{ const o=(y*768+x*3+s)*4, v=g[L][k]?60+195*Math.log1p(g[L][k])/Math.log1p(mx[L]):0; img[o]=s===0?v:0; img[o+1]=s===1?v:0; img[o+2]=s===2?v:0; img[o+3]=255; }); }
    return img; } }
// ---- REACH (v3.10, the user on the blank grid: "should match the area jane can manipulate"). From the real moment, a copy of the game is
// run F frames with NO press (the baseline) and F frames holding each button. Every pixel that ends up different from the baseline is a
// pixel her press changed: the area she can manipulate (R). Pixels that change between the 1st and last baseline frame changed BY
// THEMSELVES (B). Her own sprite's positions stay G. (Fixed: v3.9.1 drew only her sprite, and on the user's game she had locked onto a
// sprite that never moved, so the grid was one pixel on black.)
const REACH_BTNS=[0x80,0x40,0x20,0x10,0x01,0x02];   // RIGHT LEFT DOWN UP A B (START/SELECT pause many games: the whole screen would change)
// (v3.10: the 'ever' layers are kept PER SCREEN: on the page the title's whole-screen START change leaked onto the map's walls as dim red)
// v3.16 the camera: the frame's first horizontal-scroll write ($2005) plus the nametable bit, or null where the core does not record it
function camOf(n){ const w=(n.sw&&n.sw.length)?n.sw:(n.swLast&&n.swLast.length?n.swLast:null); return w?w[0]+(((n.ctrl||0)&1)?256:0):null; }
class Reach{ use(room){ room=room||'screen'; let r=this.per.get(room); if(!r){ r={M:new Uint16Array(61440),I:new Uint16Array(61440),S:new Uint16Array(61440)}; this.per.set(room,r); } this.M=r.M; this.I=r.I; this.S=r.S; this.room=room; return r; }
  constructor(){ this.per=new Map(); this.use('screen'); this.lastM=new Uint8Array(61440); this.lastI=new Uint8Array(61440); this.probes=0; this.byBtn=new Map(); this.ms=0; }
  // incremental: start() then tick(k) runs k copy-frames per call, so the page never stalls (one probe = (1+buttons)*F frames)
  // v3.11 fresh press: one released frame first, so a button held when the moment was saved still arrives as a NEW press (games act on
  // the moment a button goes down; tested: from a state saved mid-RIGHT, holding RIGHT changed nothing)
  start(sim,state,F=8,btns=REACH_BTNS,room,fresh){ if(room) this.use(room); this.byBtn=new Map(); this.job={fresh:fresh!==false,room:this.room,sim,state,F,btns,run:-1,f:0,base:null,f0:null,t:0,acc:{M:new Uint8Array(61440)}}; sim.load(state); sim.pads[0]=0; }
  tick(k=2){ const J=this.job; if(!J) return true; const t0=(typeof performance!=='undefined'?performance:Date).now(), sim=J.sim;
    while(k-->0){ if(J.run>=0&&J.fresh) sim.pads[0]=J.f===0?0:J.btns[J.run]; sim.runFrame(); J.f++;
      if(J.run<0&&J.f===1) J.f0=Uint32Array.from(sim.frame);
      if(J.f<J.F) continue;
      if(J.run<0){ J.base=Uint32Array.from(sim.frame); const m=memOf(sim); J.cam0=camOf(sim); J.baseW=oamThings(m.oam,m.tall).map(T=>({cx:T.cx+(J.cam0||0),cy:T.cy})); this.camMoved=new Map(); this.movedSlots=new Map(); }
      else { const b=J.btns[J.run], fr=sim.frame, M=J.acc.M; let n=0; for(let i=0;i<61440;i++) if(fr[i]!==J.base[i]){ n++; M[i]=1; } this.byBtn.set(b,n);
        // world positions: a sprite whose (screen x + camera, y) matches nothing at the baseline moved in the WORLD
        const c=camOf(sim), m=memOf(sim); this.camMoved.set(b,c!=null&&J.cam0!=null&&c!==J.cam0);
        const mv=oamThings(m.oam,m.tall).filter(T=>!J.baseW.some(B=>Math.abs(B.cx-(T.cx+(c||0)))<=2&&Math.abs(B.cy-T.cy)<=2)); this.movedSlots.set(b,mv.flatMap(T=>T.slots)); }
      J.run++; J.f=0; if(J.run>=J.btns.length){ this.finish(); J.t+=(typeof performance!=='undefined'?performance:Date).now()-t0; this.ms=J.t; this.job=null; sim.pads[0]=0; return true; }
      sim.load(J.state); sim.pads[0]=J.btns[J.run]; }
    J.t+=(typeof performance!=='undefined'?performance:Date).now()-t0; return false; }
  finish(){ const J=this.job, LM=this.lastM, LI=this.lastI; this.use(J.room); LM.set(J.acc.M); LI.fill(0); for(let i=0;i<61440;i++){ if(J.f0[i]!==J.base[i]){ LI[i]=1; if(this.I[i]<65535) this.I[i]++; } if(LM[i]&&this.M[i]<65535) this.M[i]++; } this.probes++; }
  probe(sim,state,F=8,btns=REACH_BTNS,fresh){ this.start(sim,state,F,btns,undefined,fresh); while(!this.tick(64)); return this.count(this.lastM); }
  // v3.11 WHO is she: the sprite with the most pixels inside the area her presses changed (what her presses move is her)
  // no identity from a SCENE CHANGE: if her presses changed >= 1/4 of the screen (START on a title), every sprite is 'moved' (tested on the page:
  // she took the intro's sprite for herself, it never paused, so no probe ever corrected it)
  who(mem){ if(this.count(this.lastM)>=61440/4){
      // a big change: if the CAMERA moved, it was her walking (a scrolling game), not a scene change: she is the sprite that moved in the
      // world. (Fixed: on a scrolling cart one step changed 35% of the screen, the old rule named nobody, and she never found herself.)
      if(this.camMoved&&[...this.camMoved.values()].some(Boolean)){ const cnt=new Map(); for(const [b,sl] of this.movedSlots) if(this.camMoved.get(b)) for(const k of sl) cnt.set(k,(cnt.get(k)||0)+1);
        let best=null, bs=0; for(const T of oamThings(mem.oam,mem.tall)){ const n=T.slots.reduce((a,k)=>a+(cnt.get(k)||0),0); if(n>bs){ bs=n; best=T; } } return best; }
      return null; }
    let best=null, bs=0; for(const T of oamThings(mem.oam,mem.tall)){ let n=0; for(let y=Math.max(0,T.y0);y<Math.min(240,T.y1);y++) for(let x=Math.max(0,T.x0);x<Math.min(256,T.x1);x++) if(this.lastM[y*256+x]) n++; if(n>bs){ bs=n; best=T; } } return best; }
  self(x,y){ x=Math.round(x); y=Math.round(y); if(x>=0&&x<256&&y>=0&&y<240){ const i=y*256+x; if(this.S[i]<65535) this.S[i]++; } }
  count(a){ let n=0; for(let i=0;i<a.length;i++) if(a[i]) n++; return n; }
  // 768x240 R/G/B stripes: R = manipulable (this probe bright, earlier ones dim) · G = where she found herself · B = changed by itself (this probe)
  stripes(){ const img=new Uint8ClampedArray(768*240*4); let mM=1,mS=1; for(let i=0;i<61440;i++){ if(this.M[i]>mM) mM=this.M[i]; if(this.S[i]>mS) mS=this.S[i]; }
    for(let i=0;i<61440;i++){ const y=(i/256)|0, x=i%256, o=(y*768+x*3)*4;
      const r=this.lastM[i]?255:this.M[i]?50+90*Math.log1p(this.M[i])/Math.log1p(mM):0, g=this.S[i]?90+165*Math.log1p(this.S[i])/Math.log1p(mS):0, b=this.lastI[i]?230:this.I[i]?60:0;
      img[o]=r; img[o+3]=r?255:0; img[o+5]=g; img[o+7]=g?255:0; img[o+10]=b; img[o+11]=b?255:0; } return img; } }
// ---- MOTION (v3.11, the user: "the character will always be in motion for the most part with maybe interludes of a couple seconds to
// ponder, decide and act on obstacles"). Every frame she is MOVING (her sprite's position changed in the last 4 frames) or PONDERING
// (still). A pause of >= `settle` frames is a decision point: that is where REACH probes (mid-walk many games ignore the pad, so a probe
// there says 0 for every direction: true and useless). Pauses longer than `cap` frames (2 s) are counted as overlong.
class Motion{ constructor(settle=8,cap=120){ this.settle=settle; this.cap=cap; this.her=null; this.hist=[]; this.still=0; this.frames=0; this.moving=0; this.ponders=[]; this.over=0; this.timeline=[]; this.decide=false; }
  // things: this frame's sprites; hint: a sprite named as her (by Reach.who) or null. Follows her by nearest centre (<= 12 px).
  step(things,hint){ this.frames++; let me=null;
    // follow: a sprite that shares one of HER sprite slots and her palette beats one that is merely nearest. (Tried: nearest centre alone
    // jumped onto the walker when it passed close, 786/833 on the page; same TILES lost her, because her tiles animate as she walks.)
    if(hint){ me=hint; this.slots=new Set(hint.slots); this.pal=hint.pal; } else if(this.her){ let best=1e9; for(const T of things){ const d=Math.abs(T.cx-this.her.cx)+Math.abs(T.cy-this.her.cy); if(d>16) continue;
        const sc=d-(this.slots&&T.slots.some(k=>this.slots.has(k))?20:0)-(T.pal===this.pal?5:0); if(sc<best){ best=sc; me=T; } } if(me&&this.slots) this.slots=new Set(me.slots); }
    // lost: not found for 10 frames (a scene change teleported her: tested, every miss on the page was inside the level after the black screen)
    if(me){ this.her={cx:me.cx,cy:me.cy}; this.lost=0; } else if(this.her&&++this.lost>=10){ this.her=null; this.lost=0; this.hist.length=0; }
    this.hist.push(this.her?[this.her.cx,this.her.cy]:null); if(this.hist.length>5) this.hist.shift();
    const a=this.hist[0], b=this.hist[this.hist.length-1]; const mv=!!(a&&b&&(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])>=1));
    this.decide=false;
    if(mv){ if(this.still>=this.settle){ this.ponders.push(this.still); if(this.still>this.cap) this.over++; if(this.ponders.length>500) this.ponders.shift(); } this.still=0; this.moving++; }
    else { this.still++; if(this.still===this.settle) this.decide=true; }
    this.timeline.push(mv?1:0); if(this.timeline.length>600) this.timeline.shift(); return mv; }
  stats(){ const P=this.ponders, n=P.length, mean=n?P.reduce((s,x)=>s+x,0)/n:0; return {moving:this.frames?this.moving/this.frames:0, ponders:n, meanPonder:mean/60, longest:n?Math.max(...P)/60:0, over:this.over, now:this.still}; } }
// ---- MIND (v3.12, the user: "theres a disconnect between what jane can see and what she does lol, a carbon can hesitate and reflect on
// their decision"). Her panels SAW (REACH, MOTION, TRACK) but her hands were driven by a separate explorer that never read them. MIND joins
// them into one loop, run on the real console, one decision at a time:
//   SEE      at a pause, a REACH probe: buttons that change nothing here are dropped (what she sees limits what she does)
//   HESITATE each remaining button is imagined in a copy of the game; she predicts where she ends up and scores it (new places score
//            higher). If the best two are close she looks again, twice as far ahead: hesitation grows with doubt. The real game keeps
//            running while she thinks (pad released), so a long think can make her prediction stale: that is the price of hesitating.
//   ACT      the chosen button, pressed on the real console exactly as imagined
//   REFLECT  where she really ended up vs where she predicted; a miss is a SURPRISE, written in her journal, and she looks again at once
const MIND_NAMES={128:'RIGHT',64:'LEFT',32:'DOWN',16:'UP',1:'A',2:'B',8:'START',4:'SELECT'};
// Cortex II, v3.21. This is a small model of Jane's own decisions. It never
// presses a button itself, reads the cartridge, or runs another simulation.
class SecondCortex {
  constructor(mode='guide') {
    this.mode=mode;
    this.history=[];                 // completed moves only, scoped to this Mind
    this.current=null;
    this.lastTurn=null;
    this.reviews=0; this.turns=0; this.pauses=0;
    this.rechecking=false;
    this.intention='Explore';
    this.sinceTurn=54;
    this.trial=null;
    this.avoidReversing=null;
    this.lesson='';
    this.routes=new Map(); // last 32 distinct evaluated turns, within this THINK session
    this.recall='';
    this.routeEpoch=0;
    this.lastFork=null;
    this.asked=false;this.reply='';
  }
  routeKey(from,button,to){return JSON.stringify([from,button,to]);}
  forgetRoutes(){
    this.routeEpoch++;
    this.routes.clear();
    this.trial=null;this.avoidReversing=null;
    this.lesson='';this.recall='';
    this.lastFork=null;
    for(const h of this.history)delete h.dissent;
  }
  // Pure decision shared with the cartridge-free example. The first entry
  // is Mind's preference. Planner order breaks ties within each intention.
  static weigh(options,{stalled,shaken}){
    if(options.length<2)return null;
    const first=options[0];
    const curiosity=options.find(o=>o.fresh);
    const familiarity=options.find(o=>o.steps);
    const sure=options.reduce((a,b)=>b.w>a.w?b:a);
    const caution=options.some(o=>o.w<sure.w)?sure:null;
    const name=o=>o?(MIND_NAMES[o.b]||String(o.b)):'—';
    const votes={Curiosity:name(curiosity),Familiarity:name(familiarity),Caution:name(caution)};
    function decide(lead,pick,reason){
      // Keep a single distinct runner-up. Never retain the simulated console.
      const other=[curiosity,familiarity,caution].find(o=>o&&o.b!==pick.b&&o.to!==pick.to);
      const held=other?{voice:Object.keys(votes).find(k=>votes[k]===name(other)),
        name:name(other),button:other.b,to:other.to}:null;
      return {lead,button:pick.b,votes,reason,impulse:name(first),advice:name(pick),held};
    }
    if(caution&&(shaken||first.w<=4)){
      return decide('Caution',caution,(shaken?'A recent move surprised me. ':'My first move looks uncertain. ')+
        'I trust my prediction for '+name(caution)+' most.');
    }
    if(stalled&&curiosity){
      return decide('Curiosity',curiosity,'Eight moves without a new tile. '+name(curiosity)+' takes me somewhere I haven’t seen.');
    }
    if(!first.fresh&&familiarity){
      return decide('Familiarity',familiarity,name(familiarity)+' led somewhere new in '+
        familiarity.steps+(familiarity.steps===1?' move':' moves')+' last time I tried it here.');
    }
    if(curiosity===first)return decide('Curiosity',first,'My first choice already points to a new tile.');
    if(caution&&sure.w-first.w>=3){
      return decide('Caution',caution,'I’ve been more reliable at predicting '+name(caution)+'.');
    }
    return null;
  }
  // Revisiting an old fork requires the same proposed move and endpoint.
  // Recheck the dissent against today's filtered choices and preferences.
  reconsider(fork,options,from){
    const old=this.history.findLast(h=>h.from===from&&h.mode==='guide');
    const d=old?.dissent;
    if(d?.state!=='ready'||old.epoch!==this.routeEpoch||old.action!==fork.button||
      old.predicted!==options.find(o=>o.b===fork.button)?.to||
      fork.votes[d.voice]!==d.name||
      !options.some(o=>o.b===d.button&&o.to===d.to&&o.eligible))return fork;
    return {...fork,lead:d.voice,advice:d.name,button:d.button,held:null,reconsidered:true,
      reason:'I chose '+old.hand+' here and found no new tile in eight moves. '+
        d.voice+' suggested '+d.name+'. It still looks possible.'};
  }
  // Each comparison lives on the original completed move. Aging out of
  // the 54-move history removes the option. Only observed results count.
  followDissent(step){
    const guided=step.mode==='guide'&&this.mode==='guide'&&step.epoch===this.routeEpoch;
    if(guided&&step.fork?.held){
      step.dissent={...step.fork.held,state:'watching',steps:0};
    }
    for(const origin of this.history){
      const d=origin.dissent;
      if(!d||!['watching','ready'].includes(d.state))continue;
      if(step.scene!==origin.scene||!step.to||!step.to.startsWith(origin.scene+':')){
        d.state='interrupted';
        continue;
      }
      if(origin!==step&&guided&&origin.from===step.from){
        d.state=step.fork?.reconsidered?'tried':'retired';
        continue;
      }
      if(d.state!=='watching')continue;
      if(!guided||!step.exploring||!step.hit||step.to!==step.predicted||
        (origin!==step&&(step.from!==d.end||step.impulse!==step.hand))){
        d.state='interrupted';
        continue;
      }
      d.end=step.to;
      d.steps++;
      if(step.discovered&&step.to!==origin.from)d.state='released';
      else if(d.steps===8)d.state='ready';
    }
  }
  study(review,to,hit,newPlace){
    if(review.epoch!==this.routeEpoch)return;
    const changed=review.impulse!==review.hand;
    // Do not assign a second intervention, a broken track or a goal to
    // the original turn. A later detour can begin its own observation.
    const tracked=hit&&to===review.predicted&&review.exploring&&
      review.mode==='guide'&&this.mode==='guide';
    if(this.trial&&(changed||!tracked||review.scene!==this.trial.scene||review.from!==this.trial.end)){
      this.trial=null;
      this.lesson='The route changed before I could judge that turn.';
    }
    if(changed&&tracked&&to!==review.from){
      this.trial={scene:review.scene,from:review.from,action:review.action,
        hand:review.hand,to,steps:0};
    }
    const t=this.trial;
    if(!t)return;
    t.end=to;t.steps++;
    if(to===t.from)newPlace=false; // first return to a spawn tile is not a discovery
    if(!newPlace&&t.steps<8){
      this.lesson='I’m watching this route for '+(8-t.steps)+' more '+(t.steps===7?'move.':'moves.');
      return;
    }
    const key=this.routeKey(t.from,t.action,t.to);
    this.routes.delete(key);
    this.routes.set(key,{...t,helped:!!newPlace});
    if(this.routes.size>32)this.routes.delete(this.routes.keys().next().value);
    if(!newPlace)this.avoidReversing=t.scene;
    this.lesson=newPlace?'I reached a new spot in '+t.steps+(t.steps===1?' move.':' moves.'):
      'Eight moves, no new spot. I’ll avoid that detour here.';
    this.trial=null;
  }
  // Compare only choices already imagined by Mind. The pipeline may have
  // finished its next plan before we learned the result of the previous one.
  // Review at commitment so that result counts, even when thinking in motion.
  consider(m,p) {
    const first=p.choice, from=m.key(p.room0,p.her.cx,p.her.cy);
    const recent=this.history.slice(-8), last=recent.at(-1);
    const target=o=>m.key(o.room,o.x,o.y);
    const failures=o=>{
      let n=0;
      for(let i=this.history.length-1;i>=0;i--){
        const h=this.history[i];
        if(h.from!==from||h.action!==o.b)continue;
        if(h.hit&&h.to!==from)break;
        if(++n===2)break;
      }
      return n;
    };
    const repeats=o=>target(o)===from||recent.some(h=>h.from===target(o)||h.to===target(o));
    const atDoor=p.atGoal||first.room!==p.room0;
    const failed=failures(first)>=2;
    const loop=repeats(first);
    const recovery=last&&!last.hit;
    const route=o=>this.routes.get(this.routeKey(from,o.b,target(o)));
    // A lesson may rank safe exploration options, never compete with a
    // landmark, a doorway, recovery or the planner's own failure checks.
    const explore=!atDoor&&!p.goal&&!failed&&!recovery;
    let avoided=null,remembered=null;
    const select=eligible=>{
      if(!explore)return p.out.find(eligible);
      let fallback;
      for(const o of p.out){
        if(!eligible(o))continue;
        const r=route(o);
        if(!r){fallback??=o;continue;}
        if(!r.helped){avoided=r;continue;}
        remembered=r;
        return o;
      }
      return fallback;
    };
    let aim=p.goal?'Reach the landmark':recovery?'Find my bearings':'Explore';
    let reason=p.goal?'I want to reach the landmark at '+p.goal.x+', '+p.goal.y+'.':
      recovery?'My last prediction missed. I want a move I can predict.':
      loop?'This path looks familiar.':'This step takes me beyond my recent path.';
    // A familiar tile is not enough to infer a loop. Match a whole run of
    // four realized steps, ending back here, followed by the same proposal.
    const lap=this.history.findIndex((h,i,H)=>i>=4&&i<=H.length-8&&h.from===from&&
      last?.to===from&&h.action===first.b&&h.to===target(first)&&
      H.slice(i-4,i).every((a,j)=>{
        const b=H[H.length-4+j];
        return a.hit&&b.hit&&a.from===b.from&&a.action===b.action&&a.to===b.to;
      }));
    let alternative=null;
    if(atDoor){
      aim=p.atGoal?'Try the landmark':'Cross the scene';
      reason=p.atGoal?'I came here to try this. I will let the action finish.':'I expect the scene to change. I will see where it leads.';
    }else if(failed||loop||recovery){
      // The extended look estimates further ahead than the actual move.
      // Compare the immediate endpoints, keeping progress toward the active goal.
      const distance=o=>{
        const [x,y]=m.foot(o.x,o.y);
        return p.dist[y*32+x];
      };
      alternative=select(o=>{
        if(o===first||!o.T||o.room!==p.room0||repeats(o)||failures(o)>0)return false;
        if(p.goal&&(!p.dist||distance(o)<0||distance(o)>distance(first)))return false;
        if(o.w<5)return false;
        if(failed)return true;
        if(first.e-o.e>m.steep)return false;
        return loop ? o.w>=first.w : o.w>first.w;
      });
      if(alternative){
        aim=p.goal?aim:failed||recovery?'Find my bearings':'Break the loop';
        reason=failed?'That move failed twice from here. I can try a different path.':
          loop?'I have been there recently. Another way looks just as reliable.':
          'After that surprise, I prefer the move I have predicted more reliably.';
      }else if(failed){
        aim='Look again';
        reason=this.rechecking?'I checked again. I will try the best remaining move.':
          'That choice failed twice here. I want a fresh look before I repeat it.';
      }else if(loop&&!p.goal){
        reason='I recognize this path. I see no better way out yet.';
      }
    }
    // Only arbitrate close exploration choices. Recovery, explicit requests,
    // active detours and protected goals keep their own decision paths.
    let fork=null;
    if(explore&&!alternative&&!this.asked&&!this.trial&&this.sinceTurn>=8&&first.T&&!loop){
      const choices=[first,...p.out.filter(o=>o!==first&&o.T&&o.room===p.room0&&
        target(o)!==target(first)&&!repeats(o)&&o.w>=Math.max(5,first.w)&&
        first.e-o.e<=m.steep&&!failures(o)&&route(o)?.helped!==false)];
      if(choices.length>1){
        const options=choices.map(o=>{
          const r=route(o);
          return {b:o.b,w:o.w,to:target(o),fresh:!m.visits.has(target(o)),steps:r?.helped?r.steps:0,
            eligible:o.w>=5&&!failures(o)&&r?.helped!==false};
        });
        const shaken=recent.slice(-4).some(h=>h.scene===p.room0&&!h.hit);
        fork=SecondCortex.weigh(options,{
          stalled:recent.length===8&&recent.every(h=>h.scene===p.room0&&h.hit&&!h.discovered),
          shaken
        });
        if(fork){
          if(!shaken&&first.w>4)fork=this.reconsider(fork,options,from);
          aim=fork.lead;reason=fork.reason;
          if(fork.button!==first.b){
            alternative=choices.find(o=>o.b===fork.button);
            if(aim==='Familiarity'&&!fork.reconsidered)remembered=route(alternative);
          }
        }
      }
    }
    if(!fork&&!alternative&&explore&&lap>=0&&this.sinceTurn>=8&&this.avoidReversing!==p.room0){
      const other=select(o=>o!==first&&o.T&&o.room===p.room0&&o.w>=5&&
        target(o)!==from&&target(o)!==target(first)&&!failures(o)&&
        !this.history.some(h=>h.from===from&&h.action===o.b));
      if(other){
        alternative=other;aim='Break the loop';
        reason='I remember these four steps. I want to try '+MIND_NAMES[other.b]+' from here before I repeat the circuit.';
      }
    }
    if(!fork&&explore&&!alternative&&this.avoidReversing===p.room0&&lap>=0){
      aim='Stay the course';
      reason='Turning back brought me nowhere new. I’ll skip another reversal on this circuit.';
    }
    // A question is permission to reconsider, never an instruction to press.
    if(this.asked){
      this.asked=false;
      if(!alternative&&!atDoor&&!p.goal&&!failed){
        const other=select(o=>o!==first&&o.T&&o.room===p.room0&&
          target(o)!==target(first)&&target(o)!==from&&o.w>=5&&!failures(o)&&
          first.e-o.e<=m.steep&&!repeats(o));
        if(other){
          alternative=other;aim='Try another way';
          reason='I can try '+MIND_NAMES[other.b]+'. It looks close enough to my first choice.';
        }
      }
      this.reply=alternative?
        (this.mode==='guide'?'I’ll try ':'I would try ')+MIND_NAMES[alternative.b]+' instead of '+MIND_NAMES[first.b]+'.':
        atDoor?'I want to finish checking this doorway first.':
        p.goal?'I want to stay with the landmark I chose.':
        failed?'I need another look before I trust a different move.':
        'I don’t see another path I trust from here.';
    }
    let recall='';
    if(remembered&&alternative){
      recall=remembered.hand+' led somewhere new in '+remembered.steps+(remembered.steps===1?' move':' moves')+' last time I tried it here.';
    }else if(avoided){
      recall='I skipped '+avoided.hand+' here. That detour found nothing new in eight moves.';
    }
    if(recall){reason=recall;this.recall=recall;}
    const pause=failed&&!atDoor&&!alternative&&!this.rechecking;
    const proposed=pause?null:(alternative||first);
    const chosen=this.mode==='guide'?proposed:first;
    const name=o=>o?(MIND_NAMES[o.b]||String(o.b)):'WAIT';
    this.intention=aim;
    if(fork)this.lastFork={...fork,from,hand:name(chosen),mode:this.mode};
    this.current={from,scene:p.room0,aim,reason,recall,fork,epoch:this.routeEpoch,exploring:explore,
      impulse:name(first),advice:name(proposed),hand:name(chosen),
      action:chosen?.b??null,predicted:chosen?target(chosen):null,mode:this.mode,
      expected:chosen?[Math.round(chosen.x),Math.round(chosen.y)]:null};
    this.reviews++;
    if(!chosen){
      this.pauses++;this.rechecking=true;
      return null;
    }
    if(chosen!==first)this.turns++;
    this.rechecking=false;
    return chosen;
  }
  reflect(review,to,hit,x,y,newPlace){
    const place=to?[Math.round(x),Math.round(y)]:null;
    const outcome=!place?'I lost sight of myself.':
      (hit?'I landed where I expected':'I expected '+review.expected.join(', '))+'. I reached '+place.join(', ')+'.';
    const memory={...review,to,hit,outcome,place,discovered:!!newPlace&&to!==review.from};
    this.history.push(memory);
    if(this.history.length>54)this.history.shift();
    this.followDissent(memory);
    this.sinceTurn++;
    if(review.impulse!==review.hand){
      this.lastTurn=memory;this.sinceTurn=0;
      if(!this.trial)this.lesson='';
    }
    if(newPlace)this.avoidReversing=null;
    this.study(review,to,hit,newPlace);
    this.current=null;
  }
}
// A lesson is an alternative takeoff and its confirmed outcome. Store
// neither the game snapshot nor a recording. The store is optional in Node.
class MotorMemory {
  static slot='jane-motor-v1-1471821291';
  static limit=128;
  static lossLimit=64;
  // The life counter and clock change between attempts. Only compare the
  // upper 24 tile rows of each background table, excluding the HUD.
  static approach(state,phase){
    let id=2166136261;
    for(let i=0;i<state.vram.length;i++){
      if((i&1023)<768)id=Math.imul(id^state.vram[i],16777619);
    }
    return {scene:id>>>0,x:RunRhythm.x(state.ram),y:RunRhythm.y(state.ram),phase};
  }
  static nearby(a,b){
    return a.scene===b.scene&&a.phase===b.phase&&Math.abs(a.x-b.x)<=4&&Math.abs(a.y-b.y)<=4;
  }
  static sameMove(a,b){return a.timing===b.timing&&a.left===b.left;}
  warnings(place){return this.losses.filter(row=>MotorMemory.nearby(row,place));}
  lose(step){
    if(!step?.key||!step.place||step.retry)return;
    const row={...step.place,timing:step.brake?-step.lag:step.lag,left:step.left};
    this.losses=this.losses.filter(v=>!MotorMemory.nearby(v,row)||!MotorMemory.sameMove(v,row));
    this.losses.push(row);
    if(this.losses.length>MotorMemory.lossLimit)this.losses.shift();
    const lesson=this.entries.get(step.key);
    if(lesson&&MotorMemory.sameMove(lesson,row))this.entries.delete(step.key);
    this.save();
  }
  static forward=[20,1,6,16,10,24,32,-28,-45,-64,-85,-100,-124,-144];
  static reverse=[24,32,16,40];
  static key(state,phase){
    // Match background layout, takeoff position and rhythm phase. Enemies
    // and momentum can differ, so even a match must pass the simulation.
    let id=2166136261;
    for(const tile of state.vram)id=Math.imul(id^tile,16777619);
    return [id>>>0,RunRhythm.x(state.ram),RunRhythm.y(state.ram),phase].join('/');
  }
  constructor(storage){
    this.backend=this.storage=storage;this.entries=new Map();this.losses=[];this.deleteFailed=false;
    if(!storage)return;
    let raw;
    try{raw=storage.getItem(MotorMemory.slot);}catch{this.storage=null;return;}
    if(!raw||raw.length>32768)return;
    try{
      const rows=JSON.parse(raw);
      if(!Array.isArray(rows))return;
      for(const row of rows.slice(-MotorMemory.limit-MotorMemory.lossLimit)){
        // Loss rows share one local write with the original success rows.
        if(Array.isArray(row)&&row.length===6){
          const [scene,x,y,phase,timing,left]=row;
          if(![scene,x,y,phase].every(Number.isInteger)||scene<0||scene>4294967295||
             x<0||x>65535||y< -256||y>65279||phase<0||phase>6||typeof left!=='boolean'||
             !(left?MotorMemory.reverse:MotorMemory.forward).includes(timing))continue;
          this.losses.push({scene,x,y,phase,timing,left});
          if(this.losses.length>MotorMemory.lossLimit)this.losses.shift();
          continue;
        }
        if(!Array.isArray(row)||row.length!==7)continue;
        const [key,timing,left,x,y,frames,finish]=row;
        if(typeof key!=='string'||!/^\d{1,10}\/\d{1,5}\/-?\d{1,5}\/[0-6]$/.test(key)||
          typeof left!=='boolean'||typeof finish!=='boolean'||(left&&!finish)||
          !(left?MotorMemory.reverse:MotorMemory.forward).includes(timing)||
          ![x,y,frames].every(Number.isSafeInteger)||x<0||x>65535||y< -256||y>65279||frames<1||frames>220)continue;
        this.entries.set(key,{timing,left,x,y,frames,finish});
        if(this.entries.size>MotorMemory.limit)this.entries.delete(this.entries.keys().next().value);
      }
    }catch{} // A malformed local record starts empty.
  }
  save(){
    if(!this.storage)return;
    try{
      const rows=Array.from(this.entries,([key,s])=>[key,s.timing,s.left,s.x,s.y,s.frames,s.finish]);
      for(const s of this.losses)rows.push([s.scene,s.x,s.y,s.phase,s.timing,s.left]);
      this.storage.setItem(MotorMemory.slot,JSON.stringify(rows));
      this.deleteFailed=false;
    }catch{this.storage=null;}
  }
  confirm(step,hit){
    if(!step?.key||step.retry)return;
    const {key,lag,left,brake,x,y,frames,finish}=step;
    const replaced=this.entries.delete(key);
    if(hit&&(brake||left||lag!==step.delay)){
      this.entries.set(key,{timing:brake?-lag:lag,left,x,y,frames,finish});
      if(this.entries.size>MotorMemory.limit)this.entries.delete(this.entries.keys().next().value);
    }else if(!replaced)return;
    this.save();
  }
  clear(){
    this.entries.clear();this.losses=[];
    try{this.backend?.removeItem(MotorMemory.slot);this.deleteFailed=false;}
    catch{this.deleteFailed=true;}
  }
}
// The USA revision 0 cartridge has different physics on the map and in a
// course. Activate only on the matching local bytes, regardless of filename.
class RunRhythm {
  static matches(bytes){
    if(!bytes||bytes.length!==393232)return false;
    let id=2166136261;
    for(const b of bytes)id=Math.imul(id^b,16777619);
    return (id>>>0)===1471821291;
  }
  static pattern='AAAABAC';
  static delay={A:1,B:16,C:6};
  static x(r){return r[0x75]*256+r[0x90];}
  static y(r){return (r[0x87]-1)*256+r[0xa2];}
  static course(r){return r[0x728]===3&&r[0x729]===16;}
  static finish(r){return r[0xc4]===255&&r[0x559]===255;}
  static pad(delay,brake,t,left=false){
    // Run right. Releasing the jump button between landings creates a
    // fresh press. A brake releases the whole pad, then jumps at walking speed.
    if(left)return t<delay?66:67;
    return t<delay?(brake?0:130):(brake?129:131);
  }
  constructor(sim,memory=new MotorMemory()){
    this.memory=memory;this.recalls=0;this.avoided=0;this.pending=null;this.lastMove=null;this.trials=0;this.simFrames=0;
    this.sim=sim;this.index=0;this.active=false;this.queue=[];this.history=[];
    this.clears=0;this.changes=0;this.checked=0;this.misses=0;this.current=null;
  }
  forget(real){
    this.memory.clear();this.recalls=0;this.avoided=0;this.pending=null;this.lastMove=null;
    // Let the pad finish its current action without learning it again.
    // Throw out both queued choices and any partly evaluated suggestion.
    if(this.current){this.current.key=null;this.current.recalled=false;}
    this.queue=[];this.plan=null;
    if(this.active&&!this.lost&&!this.cleared&&!this.current)this.replan(real);
  }
  // The cartridge deducts a life during the transition back to the map.
  // A death animation alone, a simulated fall or a missed prediction is
  // insufficient. Never carry an unconfirmed loss into the next course.
  observe(real,guiding){
    const p=this.pending,r=real.ram;
    if(!guiding){this.pending=null;this.lastMove=null;return;}
    if(!p)return;
    if(real.frames<p.frame||real.frames-p.frame>360||(!this.active&&RunRhythm.course(r))){
      this.pending=null;return;
    }
    if(r[0x736]===((p.lives-1)&255)){
      this.memory.lose(p.step);this.pending=null;
    }
  }
  begin(real){
    this.pending=null;this.lastMove=null;this.boxFrames=0;this.box=false;this.matchRoom=false;
    this.active=true;this.index=0;this.current=null;this.cleared=false;this.lost=false;
    this.history=[];this.changes=0;this.checked=0;this.misses=0;
    // On entry the old map coordinates are still present. Restoring within
    // a course starts at the restored position, without replaying startup.
    const x=RunRhythm.x(real.ram);
    this.wait=x>4096||x===0&&real.ram[0x700]===127?122:0;
    this.replan(real);this.note='Entering the course. I’m checking the first landing.';
  }
  replan(real){
    this.queue=[];this.plan=this.forecast(real.save(),this.index,this.wait);
  }
  *forecast(start,index,wait,probe=false){
    // One existing Mind simulation, advanced in small slices. Only the
    // simulation is rewound. No writes to the player's live state.
    const sim=this.sim,R=RunRhythm;
    const tick=pad=>{sim.pads[0]=pad;sim.runFrame();this.simFrames++;};
    sim.load(start);
    for(let i=0;i<wait;i++){tick(0);yield;}
    while(R.course(sim.ram)&&!R.finish(sim.ram)&&!sim.ram[0xf1]){
      const base=sim.save(),from=R.x(base.ram),letter=R.pattern[index%7],delay=R.delay[letter];
      const key=MotorMemory.key(base,index%7),lesson=this.memory.entries.get(key);
      const place=MotorMemory.approach(base,index%7),warnings=this.memory.warnings(place);
      const risky=move=>warnings.some(w=>MotorMemory.sameMove(w,move));
      const timings=[...new Set([delay,...MotorMemory.forward])];
      // If forward motion is blocked, try jumping back for a missed
      // card. A reverse jump must actually trigger the finish in simulation.
      let selected=null,fallback=null,tries=0;
      const options=timings.map(timing=>({timing,left:false}));
      if(lesson)options.unshift({...lesson,recalled:true});
      // Defer rather than ban a prior losing move. A changed enemy phase
      // may make it the only viable route this time.
      if(warnings.length)options.sort((a,b)=>Number(risky(a))-Number(risky(b)));
      for(const [option,{timing,left,recalled=false}] of options.entries()){
        sim.load(base);
        const lag=Math.abs(timing),brake=timing<0;
        let lifted=false;
        tries++;this.trials++;
        for(let t=0;t<220;t++){
          tick(R.pad(lag,brake,t,left));yield;
          const r=sim.ram;
          if(!R.course(r)||r[0xf1])break;
          const finish=R.finish(r);
          if(r[0xd8])lifted=true;
          if(!finish&&(!lifted||r[0xd8]))continue;
          const x=R.x(r),y=R.y(r);
          if(!finish&&(left||x<from+5)){
            if(!recalled&&timing===delay&&!left&&x===from){
              const reverse=MotorMemory.reverse.map(timing=>({timing,left:true}));
              options.splice(option+1,0,...reverse.filter(v=>!risky(v)));
              options.push(...reverse.filter(risky));
            }
            break;
          }
          if(recalled&&(lesson.x!==x||lesson.y!==y||lesson.frames!==t+1||lesson.finish!==finish))break;
          // A one-frame foothold over a pit is not a usable landing.
          const end=sim.save();
          let safe=true;
          // After a deep drop with little room to move, check longer. A short
          // sample can stop while the character is still sliding into a pit.
          let horizon=32;
          for(let k=0;k<horizon&&!finish;k++){
            tick(k?131:130);yield;
            if(sim.ram[0xf1]){safe=false;break;}
            if(R.finish(sim.ram))break;
            if(k===31&&y-R.y(base.ram)>=80&&R.x(sim.ram)-x<60)horizon=75;
          }
          if(!safe)break;
          sim.load(end);
          const candidate={key,place,recalled,letter,delay,lag,brake,left,tries,from,x,y,frames:t+1,finish};
          if(probe)return candidate;
          if(warnings.length&&!finish){
            // A ledge may be reachable yet have no exit. Check exactly
            // one more stride before committing, without queuing the probe.
            const exit=yield* this.forecast(end,index+1,0,true);
            sim.load(end);
            if(!exit){fallback??={candidate,end};break;}
          }
          selected=candidate;
          break;
        }
        if(selected)break;
      }
      if(probe)return null;
      if(!selected&&fallback){
        selected=fallback.candidate;selected.tries=tries;sim.load(fallback.end);
      }
      if(!selected){
        // No promising landing. Back off briefly and reassess from reality.
        this.queue.push({letter,delay,lag:12,brake:true,tries,from,frames:12,retry:true});
        return;
      }
      selected.avoided=warnings.length>0&&!risky({timing:selected.brake?-selected.lag:selected.lag,left:selected.left});
      this.queue.push(selected);index++;
      if(selected.finish)return;
    }
  }
  frame(real,m,budget){
    const R=RunRhythm,r=real.ram;
    if(!this.active)this.begin(real);
    // The bonus house shares the course flag. Approach a box and press
    // B in short bursts instead of repeatedly jumping into the right wall.
    const bonus=!this.wait&&r[0x739]===255&&R.x(r)<256;
    if(this.matchRoom||(bonus&&r[0x700]===161&&r[0x71d]===43)){
      this.matchRoom=true;this.plan=null;this.queue=[];this.current=null;
      this.note='I’ll tap A to stop each row.';
      return this.boxFrames++%30<5?1:0;
    }
    if(this.box||(bonus&&r[0x700]===138&&r[0x71d]===5)){
      this.box=true;this.plan=null;this.queue=[];this.current=null;
      this.note='I’ll walk to a box and open it.';
      const t=this.boxFrames++;
      return R.x(r)<60?128:t%20<10?2:0;
    }
    if(R.finish(r)||this.cleared){
      if(!this.cleared){
        const s=this.current;
        if(s)this.memory.confirm(s,s.finish&&this.elapsed===s.frames&&R.x(r)===s.x&&R.y(r)===s.y);
        this.clears++;this.cleared=true;this.note='I reached the course card. I’ll wait for the map.';m.say(this.note);}
      this.queue=[];this.plan=null;this.current=null;return 0;
    }
    if(r[0xf1]||this.lost){
      // Brief neutral retries can follow a landing with no way out. Only
      // the most recent movement is eligible, never the queued forecast.
      if(!this.lost&&this.lastMove&&real.frames<=this.lastMove.until){
        this.pending={...this.lastMove,frame:real.frames};
        this.observe(real,true);
      }
      this.lost=true;this.note='I fell. I’ll check the life counter.';
      this.plan=null;this.queue=[];this.current=null;return 0;
    }
    if(this.current&&this.elapsed>=this.current.frames){
      const s=this.current;
      const hit=!s.retry&&!s.finish&&!r[0xd8]&&R.x(r)===s.x&&R.y(r)===s.y;
      this.memory.confirm(s,hit);
      this.current=null;
      if(!hit){
        this.misses++;this.replan(real);
        this.note='That landing changed. I’ll check again from here.';
      }else{
        this.index++;this.checked++;
        if(!this.plan&&!this.queue.length)this.replan(real);
        this.note='Landed at '+s.x+', '+s.y+'.';
      }
    }
    // The page supplies a small frame budget. Tests can run synchronously.
    while(this.plan&&this.queue.length<6&&budget-->0){
      if(this.plan.next().done)this.plan=null;
      if(budget===Infinity&&this.queue.length)break;
    }
    if(this.wait>0){this.wait--;return 0;}
    if(!this.current){
      if(!this.queue.length){
        if(this.plan)return null; // let the browser draw between forecast slices
        this.replan(real);return 0;
      }
      const step=this.queue.shift();
      this.current=step;this.elapsed=0;
      if(!step.retry)this.lastMove={step,lives:r[0x736],until:real.frames+step.frames+72};
      if(step.avoided)this.avoided++;
      const revised=step.left||step.brake||step.lag!==step.delay;
      if(revised)this.changes++;
      const why=step.retry?'No clear landing. Release and check again.':
        step.left?'I passed the card. I’ll jump back for it.':
        step.brake?'I’ll wait '+step.lag+' frames, then jump without sprinting.':
        revised?'I’ll shift takeoff to '+step.lag+' frame'+(step.lag===1?'':'s')+' to clear this stretch.':
        'Run '+step.lag+' frame'+(step.lag===1?'':'s')+', then hold the jump until landing.';
      if(step.recalled)this.recalls++;
      step.why=(step.avoided?'I lost a life here. I’ll try a different move. ':step.recalled?'I remember this jump. ':'')+why;
      this.history.push(step);if(this.history.length>54)this.history.shift();
      m.say('Stride '+(this.index+1)+' · '+step.letter+' · '+step.why);
    }
    const s=this.current;
    return R.pad(s.lag,s.brake,this.elapsed++,s.left);
  }
}
class Mind{ constructor(o={}){ this.rhythm=o.rhythm?new RunRhythm(o.sim,o.motorMemory):null; this.cortex=o.cortex||null; this.sim=o.sim; this.room=o.room||(n=>this.ownRoom(n)); this.onEvent=o.onEvent||null; this.oldBlind=!!o.oldBlind; this.oldRoom=!!o.oldRoom; this.noise=new Uint8Array(2048); this.prevV=null; this.btried=new Map(); this.bphase=null; this.bsaid=0; this.Hmax=o.Hmax||64; this.hold=o.hold||4; this.per=o.per||8; this.tie=o.tie??0.15; this.cap=o.cap||120;
    this.flow=o.flow!==false; this.reach=new Reach(); this.her=null; this.phase='idle'; this.plan=null; this.visits=new Map(); this.journal=[]; this.log=[]; this.f=0; this.wait=0;
    this.decisions=0; this.hits=0; this.surprises=0; this.idleSaid=0; this.pauseF=0; this.pauseWhy='';
    this.unit=o.unit||0.05; this.steep=o.steep??2; this.sure=new Map(); this.sure0=o.sure0||7;
    this.goals=o.goals!==false; this.rare=o.rare??6; this.calib=new Map(); this.samples=0; this.off=[0,0]; this.floorIds=new Set(); this.tried=new Set(); this.goal=null; this.goalSaid=null; this.goalLog=[]; }
  // ---- v3.14 GOALS (the user: "jane should decide what to do. not push random buttons, how does jane see the game, just rewards based").
  // She has no reward. What she SEES is the background tiles. She learns:
  //   FEET    where her feet are on the tile grid: the sprite-to-tile offset that puts her positions on the most consistent kind of tile
  //   FLOOR   the kinds of tile she has stood on (learned, not told)
  //   LANDMARKS kinds of tile that are RARE on the screen (<= 6): what stands out
  // and DECIDES: the nearest landmark she has not tried, reachable over floor she knows, becomes her GOAL. Her moves are scored by progress
  // towards it; at the goal she tries only the action buttons (A, B) that change something; if none does, she crosses it off.
  footSample(cx,cy,vram){ this.samples++; for(let dy=-16;dy<=16;dy+=2) for(let dx=-16;dx<=16;dx+=2){ const tx=Math.floor((cx+dx)/8), ty=Math.floor((cy+dy)/8); if(tx<0||ty<0||tx>31||ty>29) continue;
      const k=dx+','+dy; let m=this.calib.get(k); if(!m){ m=new Map(); this.calib.set(k,m); } const id=vram[ty*32+tx]; m.set(id,(m.get(id)||0)+1); }
    if(this.samples%10===0){ let best=null, bp=-1; for(const [k,m] of this.calib){ let t=0, mx=0; for(const v of m.values()){ t+=v; if(v>mx) mx=v; } const [dx,dy]=k.split(',').map(Number); const p=mx/t-(Math.abs(dx)+Math.abs(dy))*1e-4; if(p>bp){ bp=p; best=k; } }
      this.off=best.split(',').map(Number); this.purity=bp; const m=this.calib.get(best); let t=0; for(const v of m.values()) t+=v; this.floorIds=new Set([...m].filter(([id,v])=>v>=.1*t).map(([id])=>id)); } }
  foot(cx,cy){ return [Math.max(0,Math.min(31,Math.floor((cx+this.off[0])/8))),Math.max(0,Math.min(29,Math.floor((cy+this.off[1])/8)))]; }
  landmarks(vram){ const c=new Map(); for(let i=0;i<960;i++) c.set(vram[i],(c.get(vram[i])||0)+1); const L=[]; for(const [id,n] of c) if(n<=this.rare){ const cells=[]; for(let i=0;i<960;i++) if(vram[i]===id) cells.push(i); L.push({id,n,cells,x:cells[0]%32,y:(cells[0]/32)|0}); } return L; }
  distTo(cells,vram){ const d=new Int16Array(960).fill(-1), q=[]; const goal=new Set(cells); for(const i of cells){ d[i]=0; q.push(i); }
    for(let h=0;h<q.length;h++){ const i=q[h], x=i%32, y=(i/32)|0; for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){ if(nx<0||ny<0||nx>31||ny>29) continue; const j=ny*32+nx; if(d[j]>=0) continue; if(!this.floorIds.has(vram[j])&&!goal.has(j)) continue; d[j]=d[i]+1; q.push(j); } } return d; }
  goalKey(room,L){ return room+'|'+L.id+'@'+L.x+','+L.y; }
  // v3.13 the user: "the {-+{.01-.13}} should be dynamic lol ... its not a room value, its the gradient of choice". REASON13 (v3.7) used the
  // tensor as fixed room addresses; that reading is superseded. Now, every decision:
  //   VALUE v(b)   in +-.01..+-.13: how much better (+) or worse (-) button b looks than the average option, one step per `unit` of score
  //                (0 = the gap: no lean). Recomputed every decision from what she sees and imagines.
  //   CERTAINTY w(b) in .01..13: how often her predictions for b came true (+1 step a hit, -3 a surprise). Learned, so it moves too.
  //   CHOICE       e(b) = v(b) x w(b) / .13, the outer product read along the options; she takes the largest.
  //   STEEPNESS    e1 - e2. Shallow (< `steep` steps): she hesitates and looks twice as far. Steep: she goes at once.
  sureOf(b){ return this.sure.get(b)??this.sure0; }
  gradient(out){ const n=out.length, mean=out.reduce((t,o)=>t+o.s,0)/Math.max(1,n);
    for(const o of out){ o.v=Math.max(-13,Math.min(13,Math.round((o.s-mean)/this.unit))); o.w=this.sureOf(o.b); o.e=o.v*o.w/13; }
    // equal e: the SURER option wins, then the score (fixed: with both values at the gap, v x w was 0 for both and she kept choosing a
    // button at certainty .01 over one at .13)
    out.sort((a,b)=>b.e-a.e||b.w-a.w||b.s-a.s); return out.length>1?out[0].e-out[1].e+(out[0].e===out[1].e?(out[0].w-out[1].w)/13:0):13; }
  gtext(o){ const f=x=>(x<0?'−':'+')+'.'+String(Math.abs(x)).padStart(2,'0'); return (MIND_NAMES[o.b]||o.b)+' '+(o.v===0?' 0  ':f(o.v))+'×.'+String(o.w).padStart(2,'0'); }
  key(room,x,y){ return room+':'+(x>>3)+','+(y>>3); }
  // v3.15 her OWN room sense (so THINK needs no other explorer): the name table minus the bytes she has seen change BY THEMSELVES from one
  // frame to the next. A frame where >= 1/4 of the bytes change is a scene change, not noise.
  watch(real){ const V=memOf(real).vram; if(this.prevV){ let n=0; for(let i=0;i<960;i++) if(V[i]!==this.prevV[i]) n++; if(n>0&&n<240) for(let i=0;i<960;i++) if(V[i]!==this.prevV[i]) this.noise[i]=1; } this.prevV=Uint8Array.from(V.subarray(0,960)); }
  ownRoom(n){ const m=memOf(n); return this.ownRoomOf(m.vram,m.pal[0]); }
  ownRoomOf(vram,p0){ const m={vram,pal:[p0]}; let nz=0; for(let i=0;i<960;i++) nz+=this.noise[i];
    // v3.17 the user's SMB3 report: 960/960 bytes became 'noise' (the title animates), so every room was just the palette. Once over half
    // the screen is noise she switches to WHAT THE SCREEN IS MADE OF: the kinds of tile with >= 16 copies (which kinds, not how many: counts in steps of 32 tested DEAD, a tile swap crossed a step), which
    // animation does not wear away. (Kept the old way when the mask still means something.)
    if(nz>480&&!this.oldRoom){ const c=new Uint16Array(256); for(let i=0;i<960;i++) c[m.vram[i]]++; let h=2166136261; for(let t=0;t<256;t++) if(c[t]>=16){ h^=t; h=Math.imul(h,16777619); } this.roomMode='made-of'; return 'm'+(h>>>0).toString(36)+'.'+m.pal[0]; }
    this.roomMode='mask'; let h=2166136261; for(let i=0;i<960;i++){ if(this.noise[i]) continue; h^=m.vram[i]; h=Math.imul(h,16777619); } return (h>>>0).toString(36)+'.'+m.pal[0]; }
  event(kind,text){ this.say(text); if(this.onEvent) try{ this.onEvent(kind,text); }catch(e){} }
  // v3.15 BEFORE SHE HAS FOUND HERSELF (title screens, menus, intros): she tests every button, START and SELECT too, 24 frames each, in the
  // copy. If one moves a sprite, that sprite is her. If none does but one changes a big part of the screen (>= 2%), it is a DOOR: she presses
  // it. Otherwise nothing she does matters yet: she waits and looks again. (Fixed: v3.14 did NOTHING until she knew which sprite was her,
  // so on a title screen she stood still forever.)
  blind(real){ const NM={...MIND_NAMES,8:'START',4:'SELECT'};
    if(this.bphase==='press'){ const B=this.bpress; B.af++; if(B.af>=44){ this.bphase=null; const NM={...MIND_NAMES,8:'START',4:'SELECT'}; if(this.room(real)===this.broom) this.event('stuck','I pressed '+(NM[B.b]||B.b)+' but the screen did not change: that door did not open'); } return B.af<=4?B.b:0; }
    if(this.wait>0){ this.wait--; return 0; }
    if(this.bphase!=='probe'&&this.bphase!=='probe2'){ this.bstate=real.save(); const m0=memOf(real); this.bmem={oam:Uint8Array.from(m0.oam),tall:m0.tall}; this.broom=this.room(real); this.reach.start(this.sim,this.bstate,24,this.oldBlind?[...REACH_BTNS,0x08,0x04]:REACH_BTNS); this.bphase='probe'; return 0; }
    if(!this.reach.tick(this.per)) return 0;
    if(this.bphase==='probe'){ const w=this.reach.who(this.bmem); if(w){ this.bphase=null; this.setHer(w); this.event('self','I found myself: the sprite my buttons move, at '+Math.round(w.cx)+','+Math.round(w.cy)); return 0; }
      if(!this.oldBlind){ this.bby=new Map(this.reach.byBtn); this.reach.start(this.sim,this.bstate,24,[0x08,0x04]); this.bphase='probe2'; return 0; } }
    // v3.17 START and SELECT never name her: on SMB3 SELECT moved the 1P/2P cursor and she took the cursor for herself (her report: found herself at 100,97)
    this.bphase=null; const all=new Map([...(this.bby||[]),...this.reach.byBtn]); this.bby=null;
    const r=[...all].filter(([b,n])=>n>=61440*0.02&&!(this.reach.camMoved&&this.reach.camMoved.get(b))).sort((a,b)=>((this.btried.get(this.broom+a[0])||0)-(this.btried.get(this.broom+b[0])||0))||b[1]-a[1]);
    // v3.17 no big change anywhere: START/SELECT that change ANYTHING are tried, the less-tried first (on the scroll cart START skips the intro
    // but changes only 52 px in 24 frames: the title looks like the intro; on SMB3's menu SELECT only moves the cursor). Walking is never a door.
    if(!r.length&&!this.oldBlind) for(const [b,n] of all) if((b===0x08||b===0x04)&&n>0) r.push([b,n]);
    r.sort((a,b)=>((this.btried.get(this.broom+a[0])||0)-(this.btried.get(this.broom+b[0])||0))||b[1]-a[1]);
    if(r.length){ const [b,n]=r[0]; this.btried.set(this.broom+b,(this.btried.get(this.broom+b)||0)+1); this.event('door',"I can't see myself yet. "+(NM[b]||b)+' changes '+Math.round(100*n/61440)+'% of the screen: '+(n>=61440*0.02?'it is a door, I press it':'not much, but it is the only thing that does anything; I try it')); this.bpress={b,af:0}; this.bphase='press'; return 0; }
    if(this.f-this.bsaid>600){ this.bsaid=this.f; this.say('nothing my buttons do changes the screen yet; I wait and look again'); } this.wait=30; return 0; }
  find(n,ref){ const r=ref||this.her; if(!r) return null; const m=memOf(n); let best=null, bs=1e9; for(const T of oamThings(m.oam,m.tall)){ const d=Math.abs(T.cx-r.cx)+Math.abs(T.cy-r.cy);
      const sc=d-(r.slots&&T.slots.some(k=>r.slots.has(k))?40:0)-(T.pal===r.pal?10:0); if(sc<bs){ bs=sc; best=T; } } return best; }
  asHer(T){ return T?{cx:T.cx,cy:T.cy,slots:new Set(T.slots),pal:T.pal,h:(T.y1!=null&&T.y0!=null)?T.y1-T.y0:8}:null; }
  setHer(T){ if(T) this.her=this.asHer(T); }
  score(o){ return 1/(1+(this.visits.get(o.key)||0)) + (o.door?0.5:0) + (o.moved>0?0.1:0); }
  pos(h){ h=h||this.her; return h?Math.round(h.cx)+','+Math.round(h.cy):'?'; }
  say(t){ this.journal.push(t); if(this.journal.length>200) this.journal.shift(); }
  // v3.12.1 the user: "kind of but no, a lot of pausing and stuff lol". She stopped at every step. Now she THINKS WHILE WALKING: the next
  // decision is planned in the copy of the game from where she EXPECTS to land, while the current move plays out on the real console.
  // When a move ends as predicted she goes straight on. She stops only for a reason: a SURPRISE (the plan was made for a place she did not
  // reach), an OBSTACLE (no button changes anything), or a CLOSE CALL (the extra look outlasts the move). Each move is imagined until she
  // settles (not a fixed 40 frames), so a step leaves no dead time.
  startPlan(state,her,room0,mem0){ this.plan={state,her,room0,mem0,stage:'see',done:false,t0:this.f,sim:0,F:8}; this.reach.start(this.sim,state,8); }
  advance(k){ const P=this.plan; if(!P||P.done) return; const sim=this.sim;
    if(P.stage==='see'){ P.sim+=k; if(!this.reach.tick(k)) return; const w=this.reach.who(P.mem0); if(w) P.her=this.asHer(w);
      P.cand=[...this.reach.byBtn].filter(([b,n])=>n>0).map(([b])=>b); P.dropped=[...this.reach.byBtn].filter(([b,n])=>n===0).map(([b])=>b);
      // every button dead? look LONGER before calling it an obstacle (tested: at one moment nothing moved her within 8 frames, but RIGHT
      // and DOWN did within 24: the game takes a beat before it listens; 6/160 'dropped' buttons were wrong)
      if(!P.cand.length&&P.F<72){ P.F*=3; P.longer=true; this.reach.start(this.sim,P.state,P.F); return; }
      if(!P.cand.length||!P.her){ P.none=true; P.done=true; return; }
      if(this.goals&&this.samples>=20&&P.mem0.vram){ const V=P.mem0.vram, ft=this.foot(P.her.cx,P.her.cy), fi=ft[1]*32+ft[0];
        if(this.goal&&(this.goal.room!==P.room0||this.tried.has(this.goal.key))) this.goal=null;
        if(!this.goal){ let best=null; for(const L of this.landmarks(V)){ const k=this.goalKey(P.room0,L); if(this.tried.has(k)) continue; const d=this.distTo(L.cells,V); if(d[fi]>=0&&(!best||d[fi]<best.d0)) best={...L,key:k,room:P.room0,d0:d[fi]}; }
          this.goal=best; if(best&&this.goalSaid!==best.key){ this.goalSaid=best.key; this.goalLog.push({f:this.f,x:best.x,y:best.y,id:best.id,n:best.n,d0:best.d0}); this.event('goal','I see something that stands out at tile '+best.x+','+best.y+' (a kind of tile there are only '+best.n+' of on screen). I decide to go there: '+best.d0+' tiles away.'); }
          if(!best&&this.goalSaid!=='none:'+P.room0){ this.goalSaid='none:'+P.room0; this.say('nothing I have not tried stands out here; I explore'); } }
        if(this.goal){ P.goal=this.goal; P.dist=this.distTo(this.goal.cells,V); P.d0=P.dist[fi];
          if(P.d0>=0&&P.d0<=1){ const act=P.cand.filter(b=>b===0x01||b===0x02); P.atGoal=true;
            if(act.length){ P.cand=act; P.fixed=true; } else { this.tried.add(this.goal.key); this.say('I am at the thing at tile '+this.goal.x+','+this.goal.y+'; neither A nor B changes anything here; I cross it off.'); this.goal=null; P.goal=null; P.dist=null; P.atGoal=false; } } } }
      P.q=P.cand.map(b=>P.fixed?({b,f:0,Hmax:90,fixed:true,moved:false,still:0}):({b,f:0,Hmax:this.Hmax,moved:false,still:0})); P.out=[]; P.ext=false; P.stage='think'; return; }
    while(k-->0&&P.q.length){ const it=P.q[0]; if(it.f===0){ sim.load(P.state); it.ref={...P.her}; } sim.pads[0]=it.f<this.hold?it.b:0; sim.runFrame(); it.f++; P.sim++;
      let end=it.f>=it.Hmax; if(it.f>this.hold){ const T=this.find(sim,it.ref); if(T){ const mv=Math.abs(T.cx-it.ref.cx)+Math.abs(T.cy-it.ref.cy)>=1; it.ref={...it.ref,cx:T.cx,cy:T.cy}; if(mv){ it.moved=true; it.still=0; } else it.still++; } else it.still++;
        if(!it.fixed&&it.Hmax===this.Hmax&&it.moved&&it.still>=4) end=true; if(!it.fixed&&!it.moved&&it.still>=24&&it.Hmax===this.Hmax) end=true; }
      if(end){ const T=this.find(sim,it.ref), room=this.room(sim); const x=T?T.cx:P.her.cx, y=T?T.cy:P.her.cy; const m=memOf(sim);
        const o={b:it.b,H:it.f,x,y,room,door:room!==P.room0,moved:Math.abs(x-P.her.cx)+Math.abs(y-P.her.cy),key:this.key(room,x,y),end:sim.save(),mem:{oam:Uint8Array.from(m.oam),tall:m.tall,vram:Uint8Array.from(m.vram)},T};
        if(P.dist&&!o.door){ const ft=this.foot(x,y), d=P.dist[ft[1]*32+ft[0]]; o.prog=d<0?-2:P.d0-d; } // a DECISION leads: with a goal, progress counts 0.4 a tile and novelty only a third (fixed: with novelty at full weight a fresh sideways step
        // beat a step towards the goal, and only 125/234 of her goal moves made progress)
        o.s=(P.dist?0.3*this.score(o)+0.4*(o.prog||0):this.score(o))+(P.atGoal&&o.door?1:0);
        const prev=P.out.findIndex(p=>p.b===o.b); if(prev>=0) P.out[prev]={...o,H:P.out[prev].H,end:P.out[prev].end,mem:P.out[prev].mem,x:P.out[prev].x,y:P.out[prev].y,room:P.out[prev].room,T:P.out[prev].T,s:o.s}; else P.out.push(o); P.q.shift(); } }
    if(P.q.length) return;
    // ARRIVED = as close as she can get: within 3 tiles and no imagined move gets her closer (fixed: the game draws her on the lower tile of a
    // 2-tile corridor, so under the gate she stayed 2 tiles away, never 'arrived', and paced left-right under it for 5000 frames)
    if(P.goal&&!P.atGoal&&P.d0>=0&&P.d0<=3&&P.out.every(o=>!(o.prog>0))){ P.atGoal=true; const act=[...this.reach.byBtn].filter(([b,n])=>n>0&&(b===0x01||b===0x02)).map(([b])=>b);
      // a press AT a goal is judged over a fixed 90 frames (fixed: judged once things settled, ~28 frames, it missed a door whose black screen
      // lasts 48, and she wrote 'nothing changed' as she walked into the level)
      if(act.length){ P.q=act.map(b=>({b,f:0,Hmax:90,fixed:true,moved:false,still:0})); P.out=[]; return; }
      this.tried.add(P.goal.key); this.event('crossed','I am as close as I can get to the thing at tile '+P.goal.x+','+P.goal.y+'; neither A nor B changes anything here; I cross it off.'); if(this.goal&&this.goal.key===P.goal.key) this.goal=null; P.goal=null; P.dist=null; P.atGoal=false;
      for(const o of P.out){ o.prog=undefined; o.s=this.score(o); } }
    const m=this.gradient(P.out);
    // also hesitate when she does not trust the prediction of the option she is about to take (certainty <= .04)
    P.unsure=P.out[0].w<=4; P.unsureW=P.out[0].w; P.unsureB=P.out[0].b; if((m<this.steep||P.unsure)&&!P.ext&&P.out.length>1){ P.ext=true; P.q=P.out.slice(0,2).map(o=>({b:o.b,f:0,Hmax:Math.min(240,o.H*2),moved:false,still:0})); return; }   // a close call: look twice as far
    P.choice=P.out[0]; P.margin=m; P.done=true; }
  frame(real,budget=Infinity){
    const run=this.rhythm;
    if(run)run.observe(real,this.cortex?.mode==='guide');
    if(run&&this.cortex?.mode==='guide'&&RunRhythm.course(real.ram)){
      if(!run.active){
        this.plan=null;this.phase='idle';this.cur=null;this.goal=null;this.wait=0;
        this.her=null;this.cortex.current=null;this.cortex.asked=false;
      }
      const pad=run.frame(real,this,budget);
      if(pad!==null)this.f++;
      return pad;
    }
    if(run?.active){
      run.active=false;run.queue=[];run.plan=null;run.current=null;
      this.her=null;this.bphase=null;this.wait=0;this.prevV=null;
      this.reach=new Reach();
    }
    this.f++; this.watch(real); if(!this.her&&this.phase!=='act'){ return this.blind(real); } if(this.plan&&!this.plan.done) this.advance(this.per);
    if(this.phase==='act'){ const c=this.choice; if(this.af<c.H){ const pad=this.af<this.hold?c.b:0; this.af++; return pad; } this.reflect(real); }
    // idle: between moves. Every frame spent here is a PAUSE (she stands still thinking)
    if(this.wait>0){ this.wait--; this.pauseF++; return 0; }
    if(!this.her){ return 0; }
    if(!this.plan){ const m0=memOf(real); this.startPlan(real.save(),{...this.her},this.room(real),{oam:Uint8Array.from(m0.oam),tall:m0.tall,vram:Uint8Array.from(m0.vram)}); this.pauseWhy=this.pauseWhy||'looking'; }
    const P=this.plan; if(!P.done){ this.pauseF++; if(P.ext) this.pauseWhy=P.unsure?'unsure of '+(MIND_NAMES[P.unsureB]||P.unsureB)+': certainty .'+String(P.unsureW).padStart(2,'0'):'shallow gradient'; else if(P.longer) this.pauseWhy='nothing answers yet: looking longer'; return 0; }
    if(P.none){ if(this.f-this.idleSaid>300){ this.say('at '+this.pos(P.her)+' my buttons change nothing here; I wait'); this.idleSaid=this.f; } this.plan=null; this.wait=30; this.pauseWhy='obstacle'; return 0; }
    // A map panel can look uninteresting because the fade moves no sprite.
    // Prefer a simulated course entrance over opening the inventory again.
    if(run&&this.cortex?.mode==='guide'&&real.ram[0x729]===13){
      const entrance=P.out.find(o=>o.b===1&&o.end?.ram[0x729]===16);
      if(entrance){P.choice=entrance;P.atGoal=true;}
    }
    // Last decision before sending the pad. Never learn from imagined outcomes.
    if(this.cortex&&this.cortex.mode!=='off'){
      const choice=this.cortex.consider(this,P);
      if(!choice){
        this.plan=null;this.pauseF++;this.pauseWhy='second look';
        this.say(this.cortex.current.reason);
        return 0;
      }
      P.review=this.cortex.current;
      P.choice=choice;
    }
    const c=P.choice; this.choice=c; this.cur=P; this.her=P.her; this.af=0; this.phase='act'; this.pause=this.pauseF; this.why=this.pauseF>2?(this.pauseWhy||'looking'):''; this.pauseF=0; this.pauseWhy='';
    this.plan=null; if(this.flow){ this.startPlan(c.end,this.asHer(c.T)||{...P.her,cx:c.x,cy:c.y},c.room,c.mem); this.plan.forChoice=c; }   // think while walking
    const pad=this.af<this.hold?c.b:0; this.af++; return pad; }
  reflect(real){ const c=this.choice, P=this.cur, T=this.find(real,{...P.her,cx:c.x,cy:c.y}), room=this.room(real); const x=T?T.cx:-1, y=T?T.cy:-1; const key=this.key(room,x,y);
    if(T){ const V=memOf(real).vram; this.footSample(x,y,V); }
    if(P.atGoal&&P.goal){ this.tried.add(P.goal.key); this.event('arrive','at the thing at tile '+P.goal.x+','+P.goal.y+' I pressed '+(MIND_NAMES[c.b]||c.b)+': '+((room!==P.room0||!T)?'the screen changed: it took me somewhere.':'nothing changed; I cross it off.')); if(this.goal&&this.goal.key===P.goal.key) this.goal=null; }
    const hit=!!T&&Math.abs(x-c.x)+Math.abs(y-c.y)<=4&&room===c.room; this.decisions++; if(hit) this.hits++; else this.surprises++; this.sure.set(c.b,hit?Math.min(13,this.sureOf(c.b)+1):Math.max(1,this.sureOf(c.b)-3)); this.visits.set(key,(this.visits.get(key)||0)+1); if(T) this.setHer(T);
    if(!hit&&this.plan&&this.plan.forChoice===c){ this.plan=null; this.pauseWhy='surprise'; }   // the next plan was made for a place she did not reach
    if(P.review&&this.cortex&&P.review===this.cortex.current){
      this.cortex.reflect(P.review,T?key:null,hit,x,y,!!T&&this.visits.get(key)===1);
    }
    const weighed=P.out.map(o=>this.gtext(o)).join(' · ');
    this.log.push({proposal:P.review?.impulse,advice:P.review?.advice,foot:this.foot(c.x,c.y),gotFoot:T?this.foot(x,y):null,d0:P.d0,dEnd:P.dist&&T?P.dist[this.foot(x,y)[1]*32+this.foot(x,y)[0]]:null,prog:P.dist?c.prog:undefined,atGoal:!!P.atGoal,grad:P.out.map(o=>[o.b,o.v,o.w,o.e]),hes:this.pause,why:this.why,think:P.sim,margin:P.margin,hit,b:c.b,ext:P.ext,dropped:P.dropped.slice(),pred:[c.x,c.y,c.room],got:[x,y,room],H:c.H}); if(this.log.length>2000) this.log.shift();
    this.say('at '+this.pos(P.her)+(this.pause>2?' I stopped '+(this.pause/60).toFixed(1)+' s ('+this.why+') and':'')+' weighed '+weighed+(P.ext?(P.unsure?' (unsure of '+(MIND_NAMES[P.unsureB]||P.unsureB)+': I looked twice as far)':' (shallow: I looked twice as far)'):' (steep)')+'; chose '+(MIND_NAMES[c.b]||c.b)+'; expected '+Math.round(c.x)+','+Math.round(c.y)+(c.door?' through a door':'')+'; got '+(T?Math.round(x)+','+Math.round(y):'lost sight of me')+(hit?' ✓':' ✗ surprise: I stop and look again'));
    this.phase='idle'; } }
if(typeof module!=='undefined') module.exports={MotorMemory,RunRhythm,camOf,SecondCortex,Mind,MIND_NAMES,Motion,REACH_BTNS,Reach,Track1px,Witness,Reason13,T13,REFLEX_IN,N13,ghostRun,feelRun,sceneRays,memOf,memOfState,oamThings,Viewer,Reflex,Robustify,reflexObs,screenShape,ScreenEye,Tracker,Navigator,Trio,navSee,NAV_ACTIONS,NAV_ACTIONS_V23,NAV_SHIFT,TRIO_COUNTDOWN,FEEL};
