// SEE · ACT · REACT (v4.0) -- the user: "scrap all `coded` nonsense, have her see, act, react only".
// Jane gets the picture on the screen and the 8 buttons. Nothing else: no copy of the game to imagine with, no reading the cartridge's
// memory, no rules about sprites, floors, doors, goals, rooms, routes or second thoughts. One loop, every beat (8 frames):
//   SEE    the screen, pixelated: 32 x 30 squares (one per 8x8 tile), each its commonest colour. That pattern is a VIEW.
//          (16 x 15 squares tested DEAD: her own sprite rarely changed a square, so walking looked like standing still)
//   ACT    press one button for 6 frames, let go for 2. Which one: the one her experience says leads somewhere she has seen least.
//   REACT  look again. How new is what she sees now (1/sqrt(times seen))? Write that back onto the view she was in and the button
//          she pressed (Q-learning: value = how new it led + 0.9 x the best value of where she landed). Nothing is scripted.
// What she knows lives in two tables: how many times she has seen each view, and the value of each button in each view.
// v4.4 the user: "she makes a choice and it evaporates, she should be modeled like a human brain
//   {left cortex{ action [ central cortex [ storage ( right cortex ( reaction )) ]] }}"
// Three parts, nested as he wrote them: the ACTION side holds an intent, consulting STORAGE, which is written by REACTION.
//   LEFT    (action)   holds an INTENT: one act, kept across looks, not re-decided every 8-24 frames. It drops the intent only when the
//                      right side reports it has stopped paying, or after 12 looks, then picks a new one from storage.
//   CENTRAL (storage)  what she knows and keeps: pictures seen, the value of each act in each picture, the lab book, and a diary of
//                      intents (what she meant to do, how long she kept it, what it got her).
//   RIGHT   (reaction) after every look: the reward (novelty + progress) and the SURPRISE, reward minus what storage expected.
//                      Writes the value into storage and tells the left side: keep going, or drop it.
// Flag (concept, not spelling): real brains do not split action left / reaction right. The nearest real parts are the prefrontal cortex
// and basal ganglia holding and committing to an action, the hippocampus storing episodes, and dopamine signalling the surprise.
// The three roles are built as he named them; the anatomy is his word, the job of each part is the accepted one.
// v4.5 the user: "the central cortex should remember all data at all times". Before, storage forgot: her words kept the last 400 acts,
// the diary the last 200 intents, the lab book only running averages, and it was saved every 600 frames or on pause. Now CENTRAL keeps
// EVERYTHING she lives through, append-only, never trimmed: one record per act (11 numbers) and every distinct picture she has ever seen
// (its full 32x30 grid, once). The page saves the new part every 60 acts and when the tab closes, so nothing waits to be lost.
//   record fields: act number, frame, picture id (before), picture id (after), act, % changed, times seen (after), reward, surprise,
//                  world slide (px), verdict (1 keep / 0 drop)
const REC=11, CHUNK=4096;
class Central{ constructor(){ this.chunks=[]; this.n=0; this.ids=new Map(); this.grids=[]; this.saved={rec:0,grids:0}; }
  id(key,g){ let i=this.ids.get(key); if(i===undefined){ i=this.grids.length; this.ids.set(key,i); this.grids.push(Uint8Array.from(g)); } return i; }
  add(v){ const c=this.n/CHUNK|0, o=(this.n%CHUNK)*REC; if(!this.chunks[c]) this.chunks[c]=new Float32Array(CHUNK*REC); this.chunks[c].set(v,o); this.n++; }
  get(i){ const c=this.chunks[i/CHUNK|0], o=(i%CHUNK)*REC; return Array.from(c.subarray(o,o+REC)); }
  rows(from=0,to=this.n){ const R=[]; for(let i=from;i<to;i++) R.push(this.get(i)); return R; }
  // what to write now: the chunks touched since the last save, and the new pictures
  pending(){ const c0=this.saved.rec/CHUNK|0, c1=Math.max(c0,(this.n-1)/CHUNK|0); const ch=[]; for(let c=c0;c<=c1&&this.chunks[c];c++) ch.push([c,this.chunks[c]]); return {chunks:ch,n:this.n,grids:this.grids.slice(this.saved.grids).map((g,j)=>[this.saved.grids+j,g])}; }
  markSaved(p){ this.saved={rec:p.n,grids:this.saved.grids+p.grids.length}; }
  restore(n,chunks,grids,keys){ this.n=n; for(const [c,a] of chunks) this.chunks[c]=a; for(const [i,g] of grids) this.grids[i]=g; keys.forEach((k,i)=>this.ids.set(k,i)); this.saved={rec:n,grids:this.grids.length}; } }
const SAR_BTNS=[0x80,0x40,0x20,0x10,0x01,0x02,0x08,0x04], SAR_NAMES=['RIGHT','LEFT','DOWN','UP','A','B','START','SELECT'];
// v4.1 the user: "why not have her test and record what the buttons do and at what effectiveness ... she is feathering the jump button and not
// long pressing". An ACT is now a button (or two together) AND how long she holds it: a tap (2 frames), a press (8) or a long press (24).
// She also may do nothing for a beat (WAIT), which shows her what the screen does by itself. And every act is MEASURED and RECORDED in
// her lab book: how often she tried it, how much of the picture it changed, and how far the change reached up/down and left/right.
const SAR_PADS=[[0x80,'RIGHT'],[0x40,'LEFT'],[0x20,'DOWN'],[0x10,'UP'],[0x01,'A'],[0x02,'B'],[0x08,'START'],[0x04,'SELECT'],[0x81,'RIGHT+A'],[0x41,'LEFT+A'],[0x82,'RIGHT+B'],[0x83,'RIGHT+A+B'],[0,'WAIT']];
const SAR_HOLDS=[[2,'tap'],[8,'press'],[24,'long']];
const SAR_ACTS=[]; for(const [p,n] of SAR_PADS) for(const [h,hn] of SAR_HOLDS) if(p||h===8) SAR_ACTS.push({pad:p,hold:h,name:n+(p?' '+hn:'')});
class SeeActReact{
  constructor(o={}){ this.beat=o.beat||8; this.hold=o.hold||6; this.alpha=o.alpha||0.3; this.gamma=o.gamma??0.9; this.eps=o.eps??0.2;   /* 1 beat in 5 is a random button: 0.05 tested worse (29.5 vs 41.3 maze cells over 4 seeds) */ this.policy=o.policy||'learn'; this.q0=1/(1-this.gamma);
    // v4.2 the user: "why not forward progression markers". She measures, from the picture alone, how far the WORLD slid between two looks
    // (the shift that best lines the old picture up with the new one), keeps a running total, and marks her furthest point. Pushing past
    // her own furthest mark is rewarded on top of novelty: progress/16 per pixel beyond it (a tile of new ground = 1, the most novelty gives).
    // AMBER: this is the one thing in her told rather than found: that ground beyond her mark is worth going to.
    this.cP=null; this.cConf=0; this.rival=null; this.rivalN=0; this.prevBlobs=null; this.cCols=null; this.discover=o.discover!==false; this.plan=[]; this.stallLooks=o.stallLooks||40; this.lastGainT=0; this.searchCool=0; this.digs=[]; this.digFrames=0; this.digMode=o.digMode||'search'; this.digBudget=o.digBudget||8000;
    this.progress=o.progress!==false; this.pos=0; this.best=0; this.marks=[]; this.prevStrip=null; this.lastShift=0;
    this.acts=o.acts||SAR_ACTS; this.smooth=o.smooth!==false; this.cortex=o.cortex!==false; this.central=new Central(); this.restCh=new Float32Array(960); this.restN=0; this.actCh=new Float32Array(960); this.actN=0; this.janeAt=null; this.tracks=[]; this.tid=0; this.ma=new Float32Array(64); this.mw=new Float32Array(64); this.maN=new Int32Array(64); this.mwN=new Int32Array(64); this.prevCentres=null; this.janeBy=o.janeBy||'motion'; this.ego=o.ego!==false; this.egoLooks=0; this.ca=new Float32Array(64); this.cw=new Float32Array(64); this.cActs=0; this.cWaits=0; this.janeColours=[]; this.restT=o.restT||0.4; this.blink=o.blink??40; this.mask=o.mask!==false; this.WAIT=this.acts.findIndex(a=>!a.pad); this.intent=null; this.verdict='drop'; this.surprise=0; this.rAvg=0.5; this.diary=[]; this.lead=0; this.switches=0; this.prior=!!o.prior; this.doubt=!!o.doubt;   /* DEAD, kept off: inert (no act fell below half the top, 20 tries in, on any test world) */   /* DEAD, kept off: the prior made her settle early (scroll course: 292/772/292 px vs 1732/1968/1608 without) */ this.G=new Array(this.acts.length).fill(0); this.Gn=new Array(this.acts.length).fill(0); this.rest=o.rest||4; this.ph=0;
    this.seen=new Map(); this.Q=new Map(); this.lab=this.acts.map(()=>({n:0,ch:0,nov:0,tall:0,wide:0,fwd:0})); this.f=0; this.t=0; this.b=-1; this.view=null; this.grid=null; this.rs=(o.seed||13)>>>0;
    this.log=[]; this.newViews=[]; this.lastNovelty=0; this.lastChange=0; }
  rnd(){ this.rs=(this.rs*1103515245+12345)>>>0; return this.rs/4294967296; }
  // SEE
  look(frame){ const N=this.cells, g=new Uint8Array(960), h=new Uint8Array(64); for(let cy=0;cy<30;cy++) for(let cx=0;cx<32;cx++){ h.fill(0); let best=0,bc=0;
      for(let k=0;k<16;k++){ const c=frame[(cy*8+(k>>2)*2+1)*256+cx*8+(k&3)*2+1]&63; if(++h[c]>best){ best=h[c]; bc=c; } } g[cy*32+cx]=bc; }
    // v4.6 the user: "can you fine tune even further the what jane sees part??". His Punch-Out screenshot: every look "I have never seen
    // this before" -- the clock ticking and the crowd moving made every picture new, so newness meant nothing. Now she learns which squares
    // change BY THEMSELVES (while she does nothing: her WAIT acts, one every 40 acts as a blink) and leaves those out of what makes a
    // picture "the same picture". She still SEES them (the eye shows them, striped); they just stop making every moment look new.
    const restless=this.restN>=8; let hs=2166136261; for(let i=0;i<960;i++){ hs^=(restless&&this.restCh[i]>this.restT)?255:g[i]; hs=Math.imul(hs,16777619); } return {g,key:(hs>>>0).toString(36)}; }
  // the fine eye, for showing what she sees in more detail: 64 x 60 squares of 4 x 4 px, commonest of 4 samples (display only)
  lookFine(frame){ const g=new Uint8Array(3840), h=new Uint8Array(64); for(let cy=0;cy<60;cy++) for(let cx=0;cx<64;cx++){ h.fill(0); let best=0,bc=0; for(let k=0;k<4;k++){ const c=frame[(cy*4+(k>>1)*2+1)*256+cx*4+(k&1)*2+1]&63; if(++h[c]>best){ best=h[c]; bc=c; } } g[cy*64+cx]=bc; } return g; }
  // v4.7 the user: "in the what she sees can you have an {x: orange dot: jane || y: green dot(s) other things in motion relative to jane ||
  // z: blue dot(s) active environmental objects}". Each from what she has learned, not from the game:
  //   TRACKS   every group of squares that changed since her last look (not restless) is followed from look to look (nearest to where it
  //            was going, within 24 px). For each track she counts: did it move when I acted? did it move when I blinked (did nothing)?
  //   x JANE   orange: HER COLOURS. For each of the 64 colours she counts: was it among the changed squares when I acted? when I blinked?
  //            A colour that changes when she acts and not when she blinks is hers (the highest agency, and colours within 60% of it); the biggest group of squares in her
  //            colours is her. This finds her standing still too. Tried first, both DEAD: per-square agency (she walks around, no square
  //            is hers for long; 0 of 0 found) and per-track agency (tracks swapped between her and a walker; right 20% of the time).
  //   y MOVING green: the other tracks that moved this look: things moving on their own, each with its offset from her (dx, dy px)
  //   z ACTIVE blue: groups of restless squares (they change by themselves nearly all the time: crowds, clocks, water, lights)
  groupsOf(g,prev,want){ const cls=new Int8Array(960), ready=this.restN>=8; for(let i=0;i<960;i++){ const rest=ready&&this.restCh[i]>this.restT; cls[i]=want===3?(rest?1:0):(!(ready&&this.restCh[i]>0.15)&&g[i]!==prev[i]?1:0); }   /* moving things: any square that changed in over 15% of her blinks is left to the blue side (at 40%, crowd squares just under it made half the green dots) */
    const seen=new Uint8Array(960), out=[]; for(let i=0;i<960;i++){ if(!cls[i]||seen[i]) continue; const st=[i]; seen[i]=1; let n=0,sx=0,sy=0;
      while(st.length){ const j=st.pop(); n++; sx+=j&31; sy+=j>>5; for(const d of [-1,1,-32,32,-33,-31,31,33]){ const k=j+d; if(k<0||k>=960||seen[k]||!cls[k]) continue; if(Math.abs((k&31)-(j&31))>1) continue; seen[k]=1; st.push(k); } }
      out.push({n,x:sx/n*8+4,y:sy/n*8+4}); } return out; }
  track(g,prev,waited){ const G=this.groupsOf(g,prev,2), T=this.tracks, used=new Set();
    for(const t of T){ let best=-1,bd=24; G.forEach((q,k)=>{ if(used.has(k)) return; const d=Math.hypot(q.x-(t.x+t.vx),q.y-(t.y+t.vy)); if(d<bd){ bd=d; best=k; } });
      t.moved=best>=0; if(t.moved){ used.add(best); const q=G[best]; t.vx=q.x-t.x; t.vy=q.y-t.y; t.x=q.x; t.y=q.y; t.n=q.n; t.miss=0; } else { t.vx=t.vy=0; t.miss++; }
      if(waited){ t.waits++; t.mw+=t.moved?1:0; } else { t.acts++; t.ma+=t.moved?1:0; } }
    G.forEach((q,k)=>{ if(!used.has(k)) T.push({x:q.x,y:q.y,vx:0,vy:0,n:q.n,moved:true,miss:0,acts:waited?0:1,ma:waited?0:1,waits:waited?1:0,mw:waited?1:0,id:this.tid++}); });
    this.tracks=T.filter(t=>t.miss<40).slice(-40); }
  // v4.8 the user: "does the sprite overlay the world lol so you cant tell what character jane is, notice the big castle that isnt moving
  // is labeled as jane". Two faults in v4.7: (1) it asked which colours CHANGE when she acts; a map character animates in place even when
  // she does nothing, so her own colours changed in her blinks too and scored LOW, while background colours (uncovered as she walks) scored
  // high; (2) the 'biggest patch' of those colours was the castle. Now she asks which colours MOVE: for each colour, where its pixels are
  // on her fine 64x60 eye (the centre of that colour), and how far that centre shifts per look, minus the world's own slide. A colour that
  // travels when she acts and stays put when she blinks is hers, however much it flickers in place. Only colours covering under 10% of the
  // screen are candidates (a character is small; that much is assumed, AMBER). Her place = the patch of her colours nearest where she was.
  centres(fg){ const n=new Int32Array(64), sx=new Float32Array(64), sy=new Float32Array(64); for(let i=0;i<3840;i++){ const c=fg[i]; n[c]++; sx[c]+=i&63; sy[c]+=i>>6; }
    const out=new Array(64).fill(null); for(let c=0;c<64;c++) if(n[c]>0&&n[c]<384) out[c]={x:sx[c]/n[c]*4+2,y:sy[c]/n[c]*4+2,n:n[c]}; return out; }
  learnMotion(cNow,cPrev,waited,slide,dt){ for(let c=0;c<64;c++){ const a=cNow[c], b=cPrev[c]; if(!a||!b) continue; const d=Math.hypot(a.x-b.x+slide,a.y-b.y)/dt*8;   /* px per 8 frames: acts last 2-24 frames, blinks 8; per-look distance gave a walker that never stops agency (tested) */
      if(waited){ this.mwN[c]++; this.mw[c]+=(d-this.mw[c])/Math.min(this.mwN[c],30); } else { this.maN[c]++; this.ma[c]+=(d-this.ma[c])/Math.min(this.maN[c],60); } } }
  // v4.12 the user, on the SMB3 map: "you have jane labeled as a tree by world 2 lol, why not the moving sprite". The colour-centroid way
  // (v4.8-v4.11) failed there: her colours are also the trees' colours, so a colour's centre barely moved when she did, and the dot stuck on
  // a tree. Now she finds herself the way a baby does with a mobile tied to its foot: the thing that MOVES THE WAY SHE PUSHED. Wherever the
  // picture changed after she pushed a direction, a candidate is born: a little picture (16 x 16 px) of that spot. Each look every
  // candidate is followed (where did its little picture go, up to 48 px away?). One that went 4 px or more the way she pushed (within
  // about 35 degrees) scores; things that sit still or flash in place score nothing, and moving while she blinks costs. Each moving thing keeps a score: +1 when it moved the way she pushed, -1 when it moved while she blinked or
  // the wrong way. A thing that stops keeps its score (map Mario standing still). Her dot goes on the best-scored thing once it reaches 3. Flag (concept): this is CONTINGENCY detection.
  // janeBy:'colour' = the v4.8 way, kept as the known-bad.
  // (first try, DEAD: matching same-colour patches look to look. On the miniature map the patches of her sprite got matched to patches of
  // the trees she walked over, and her dot landed on trees 30-59% of the time. Kept in the README; replaced by following a whole picture.)
  sub(fr){ const S=this.subBuf||(this.subBuf=new Uint8Array(15360)); for(let y=0;y<120;y++) for(let x=0;x<128;x++) S[y*128+x]=fr[(2*y)*256+2*x]; return S.slice(); }
  tplAt(S,x,y){ const T=new Uint8Array(64), X=(x>>1)-4, Y=(y>>1)-4; for(let j=0;j<8;j++) for(let i=0;i<8;i++){ const u=Math.max(0,Math.min(127,X+i)), v=Math.max(0,Math.min(119,Y+j)); T[j*8+i]=S[v*128+u]; } return T; }
  contingent(fr,pad,waited,sh=0){   // sh: how far the whole world slid left this look (a scrolling course): moves are judged against the world, not the screen
 const S=this.sub(fr), P=this.prevSub; this.prevSub=S; if(!P) return;
    const dx=(pad&0x80?1:0)-(pad&0x40?1:0), dy=(pad&0x20?1:0)-(pad&0x10?1:0), dl=Math.hypot(dx,dy), H=this.hyp||(this.hyp=[]);
    const cnt=new Uint32Array(64); for(let i=0;i<15360;i++) cnt[S[i]&63]++; let bg=0; for(let c=1;c<64;c++) if(cnt[c]>cnt[bg]) bg=c;   // the ground: the commonest colour
    // a little picture matches by SHAPE (ground or not ground) and by exact colour, 2 points a pixel at most: a sprite that swaps its colours
    // in place (an idle animation) keeps its shape
    // 1. follow every candidate: where did its little picture (16 x 16 px) go? searched up to 48 px away
    for(const q of H){ const X0=(q.x>>1)-4, Y0=(q.y>>1)-4; let best=-1, bx=X0, by=Y0;
      for(let oy=-24;oy<=24;oy++){ const Y=Y0+oy; if(Y<0||Y>112) continue; for(let ox=-24;ox<=24;ox++){ const X=X0+ox; if(X<0||X>120) continue; let m=0;
          for(let j=0;j<8;j++){ const r=(Y+j)*128+X, t=j*8; for(let i=0;i<8;i++){ const a=S[r+i], b=q.tpl[t+i]; if(a===b) m+=2; else if((a!==bg)===(b!==q.bg)) m++; } }
          if(m>best||(m===best&&Math.abs(ox)+Math.abs(oy)<Math.abs(bx-X0)+Math.abs(by-Y0))){ best=m; bx=X; by=Y; } } }
      if(best<88){ q.s-=1; q.lost=(q.lost||0)+1; continue; } q.lost=0;
      const vx=(bx-X0)*2+sh, vy=(by-Y0)*2;
      // sideways is judged every look: moving sideways when she did not push sideways, or the other way, is not her. Up and down is judged
      // only when she pushed up or down (a jump, a fall, gravity move her with no push). While she blinks, any move is not her.
      let vote=0; if(waited){ if(Math.hypot(vx,vy)>=4) vote=-1; }
      else { if(Math.abs(vx)>=4) vote+=dx&&Math.sign(vx)===dx?1:-1; if(dy&&Math.abs(vy)>=4) vote+=Math.sign(vy)===dy?1:-1; }
      q.x=bx*2+8; q.y=by*2+8; q.s=Math.max(-5,Math.min(30,q.s+vote)); if(best>=116){ q.tpl=this.tplAt(S,q.x,q.y); q.bg=bg; } }
    for(let i=H.length-1;i>=0;i--) if(H[i].lost>3||H[i].s<=-5) H.splice(i,1);
    for(let i=0;i<H.length;i++) for(let k=H.length-1;k>i;k--) if(Math.hypot(H[i].x-H[k].x,H[i].y-H[k].y)<8){ H[i].s=Math.max(H[i].s,H[k].s); H.splice(k,1); }
    // 2. new candidates: where the picture changed after a push that had a direction (and not in squares that change by themselves)
    if(!waited&&dl){ const ch=new Uint8Array(15360), ready=this.restN>=8; for(let i=0;i<15360;i++){ if(S[i]===P[i]) continue; const x=i&127, y=i>>7; if(ready&&this.restCh[(y>>2)*32+(x>>2)]>this.restT) continue; ch[i]=1; }
      const seen=new Uint8Array(15360); for(let i=0;i<15360;i++){ if(!ch[i]||seen[i]) continue; const st=[i]; seen[i]=1; let n=0,sx=0,sy=0;
        while(st.length){ const j=st.pop(); n++; sx+=j&127; sy+=j>>7; for(const d of [-1,1,-128,128,-129,-127,127,129]){ const k=j+d; if(k<0||k>=15360||seen[k]||!ch[k]) continue; if(Math.abs((k&127)-(j&127))>1) continue; seen[k]=1; st.push(k); } }
        if(n<8||n>800) continue; const x=sx/n*2+1, y=sy/n*2+1; if(H.some(q=>Math.hypot(q.x-x,q.y-y)<16)) continue; H.push({x,y,s:0,tpl:this.tplAt(S,x,y),bg}); } }
    H.sort((p,q)=>q.s-p.s); H.length=Math.min(H.length,12); const top=H[0]; this.cP=top&&top.s>=3?top:null; this.cConf=top?top.s:0; }
  motionAgency(c){ return (this.maN[c]>=10&&this.mwN[c]>=4)?this.ma[c]-this.mw[c]:0; }
  colourAgency(c){ return (this.ca[c]+0.5)/(this.cActs+1)-(this.cw[c]+0.5)/(this.cWaits+1); }
  learnColours(g,prev,waited){ const ready=this.restN>=8, S=new Set(); for(let i=0;i<960;i++) if(g[i]!==prev[i]&&!(ready&&this.restCh[i]>this.restT)){ S.add(g[i]); S.add(prev[i]); }
    if(waited){ this.cWaits++; for(const c of S) this.cw[c]++; } else { this.cActs++; for(const c of S) this.ca[c]++; } }
  agency(t){ return (t.ma+0.5)/(t.acts+1)-(t.mw+0.5)/(t.waits+1); }
  // v4.12: two finders, each judged by the same test. The colour finder (v4.8) and the follower (contingency, above) each put forward
  // a place; every look, each place is scored the way the follower scores a thing (did it move the way she pushed?). The dot goes with the
  // finder whose place has been moving her way more. On the miniature map the colour finder sits on a tree that never moves; on the
  // ring with a patroller the follower can lock onto the wrong thing and the colour finder is right. janeBy:'colour' = colour finder only.
  colourJane(){ let J=null;
    const fg=this.fineNow; if(fg){ const ag=c=>this.janeBy==='change'?this.colourAgency(c):this.motionAgency(c), floor=this.janeBy==='change'?0.1:0.5; let top=0; for(let c=0;c<64;c++) top=Math.max(top,ag(c)); const mine=new Uint8Array(64);
      for(let c=0;c<64;c++) mine[c]=(top>floor&&ag(c)>=0.6*top)?1:0;   /* janeBy:'change' = the v4.7 way, kept only as the known-bad */ this.janeColours=[...mine.keys()].filter(c=>mine[c]);
      const seen=new Uint8Array(3840), blobs=[]; for(let i=0;i<3840;i++){ if(!mine[fg[i]]||seen[i]) continue; const st=[i]; seen[i]=1; let n=0,sx=0,sy=0;
        while(st.length){ const j=st.pop(); n++; sx+=j&63; sy+=j>>6; for(const d of [-1,1,-64,64]){ const k=j+d; if(k<0||k>=3840||seen[k]||!mine[fg[k]]) continue; if(Math.abs((k&63)-(j&63))>1) continue; seen[k]=1; st.push(k); } }
        blobs.push({n,x:sx/n*4+2,y:sy/n*4+2}); }
      if(blobs.length){ const P=this.janeAtC; blobs.sort((a,b)=>P?Math.hypot(a.x-P.x,a.y-P.y)-Math.hypot(b.x-P.x,b.y-P.y):b.n-a.n); J=blobs[0]; } }
    if(J) this.janeAtC=J; return J; }
  judgeFinders(pad,waited,sh=0){ const dx=(pad&0x80?1:0)-(pad&0x40?1:0), dy=(pad&0x20?1:0)-(pad&0x10?1:0), A=this.colourJane(), B=this.cP?{x:this.cP.x,y:this.cP.y}:null, F=this.fs||(this.fs={c:0,f:0,pc:null,pf:null});
    const vote=(q,p)=>{ if(!q||!p) return 0; const vx=q.x-p.x+sh, vy=q.y-p.y; if(waited) return Math.hypot(vx,vy)>=4?-1:0; let v=0; if(Math.abs(vx)>=4) v+=dx&&Math.sign(vx)===dx?1:-1; if(dy&&Math.abs(vy)>=4) v+=Math.sign(vy)===dy?1:-1; return v; };
    F.c=F.c*0.98+vote(A,F.pc); F.f=F.f*0.98+vote(B,F.pf); F.pc=A&&{x:A.x,y:A.y}; F.pf=B; }
  objects(){ const T=this.tracks, g=this.grid; let J=null;
    if(this.janeBy==='colour'||this.janeBy==='change'||!this.fs||!this.cP||this.fs.f<=this.fs.c+2){   /* the follower must lead by a margin: the colour finder keeps ties */ J=this.janeBy==='colour'||this.janeBy==='change'?this.colourJane():this.janeAtC||null; }
    else { J={n:16,x:this.cP.x,y:this.cP.y}; this.follow=true; }
    // v4.9 the user: "now triangulate the orange as pinned to zero". Jane is the ORIGIN (0,0) of her world: every other thing is given from
    // her, as an offset (dx right, dy down, px) and as RANGE and BEARING (how far, and which way: 0 deg = straight right, 90 = straight up).
    // Flag (concept): triangulating means fixing a point from its angles to two known points; what pins her to zero is a self-centred
    // (egocentric) frame. Both are here: the frame, and her own place fixed against the two steadiest landmarks (see fix()).
    if(J) this.janeAt=J; const P=this.janeAt, rel=q=>{ if(!P) return q; const dx=Math.round(q.x-P.x), dy=Math.round(q.y-P.y); return {...q,dx,dy,r:Math.round(Math.hypot(dx,dy)),deg:Math.round((Math.atan2(-dy,dx)*180/Math.PI+360)%360)}; };
    const act=this.grid?this.groupsOf(this.grid,this.grid,3).filter(q=>q.n>=2).map(rel):[];
    return {jane:P, moving:T.filter(t=>t.moved&&t.miss===0&&!(P&&Math.hypot(t.x-P.x,t.y-P.y)<16)).map(t=>rel({x:t.x,y:t.y,n:t.n})), active:act}; }
  // triangulation: her place fixed from the bearings to two landmarks (the two biggest patches of colour that never moved in her looks:
  // motion agency ~0, not hers, not restless). Returns her position recomputed from the two bearings alone; it should land on her (a check
  // that the frame is consistent), and the landmarks give her a place in the world that does not depend on where the screen happens to be.
  landmarks(){ const fg=this.fineNow; if(!fg||!this.janeAt) return []; const mine=new Set(this.janeColours), C=this.centres(fg), L=[];
    for(let c=0;c<64;c++){ const q=C[c]; if(!q||mine.has(c)||this.mwN[c]<4) continue; if(this.mw[c]>0.5||Math.abs(this.motionAgency(c))>0.5) continue; L.push({c,x:q.x,y:q.y,n:q.n}); }
    return L.sort((a,b)=>b.n-a.n).slice(0,2); }
  fix(){ const P=this.janeAt, L=this.landmarks(); if(!P||L.length<2) return null; const [A,B]=L;
    const ta=Math.atan2(A.y-P.y,A.x-P.x), tb=Math.atan2(B.y-P.y,B.x-P.x);   // bearings she measures to each landmark
    // the point from which A is seen at bearing ta and B at bearing tb: intersect the two lines back from the landmarks
    const dax=Math.cos(ta), day=Math.sin(ta), dbx=Math.cos(tb), dby=Math.sin(tb), den=dax*dby-day*dbx; if(Math.abs(den)<1e-3) return null;
    const t=((A.x-B.x)*dby-(A.y-B.y)*dbx)/den; return {x:A.x-t*dax, y:A.y-t*day, A, B, degA:Math.round((-ta*180/Math.PI+360)%360), degB:Math.round((-tb*180/Math.PI+360)%360)}; }
  egoKey(g,P){ const cx=Math.round(P.x)>>3, cy=Math.round(P.y)>>3, ready=this.restN>=8; let h=2166136261;
    for(let y=cy-5;y<=cy+5;y++) for(let x=cx-7;x<=cx+7;x++){ const v=(x<0||y<0||x>=32||y>=30)?99:(ready&&this.restCh[y*32+x]>this.restT)?255:g[y*32+x]; h^=v; h=Math.imul(h,16777619); }
    return 'e'+(h>>>0).toString(36); }
  restlessCount(){ if(this.restN<8) return 0; let n=0; for(let i=0;i<960;i++) if(this.restCh[i]>this.restT) n++; return n; }
  // the world's slide between two looks: rows every 8 px, every 2nd pixel; the shift (-48..48 px) whose overlap disagrees least, if it is a
  // clear winner over 'no shift'. Positive = the world slid left = she went right/forward.
  strip(frame){ const S=new Uint8Array(29*128); for(let r=0;r<29;r++) for(let x=0;x<128;x++) S[r*128+x]=frame[(8+r*8)*256+x*2]&63; return S; }
  slide(A,B){ let best=0,bc=1e9,c0=1e9; for(let s=-24;s<=24;s++){ let bad=0,n=0; for(let r=0;r<29;r++){ const o=r*128; for(let x=Math.max(0,-s);x<Math.min(128,128-s);x++){ n++; if(B[o+x]!==A[o+x+s]) bad++; } } const c=bad/Math.max(1,n); if(s===0) c0=c; if(c<bc){ bc=c; best=s; } }
    return (best!==0&&bc<0.6*c0)?best*2:0; }
  // v4.3 the user: "thats just random noise lol". It was: with 37 acts and a picture that is new almost every look, every new picture started
  // all 37 acts at 10, so she tried them all, one by one, in every new picture -- indistinguishable from mashing. Now a new picture starts each
  // act at what that act has been worth EVERYWHERE so far (G, her experience in general); only acts never tried anywhere start at 10.
  q(key){ let v=this.Q.get(key); if(!v){ v=Float32Array.from(this.G.map((g,i)=>this.prior&&this.Gn[i]?g:(this.doubt&&this.Gn[i]>=20&&g<this.q0/2)?g:this.q0));   /* v4.3: an act tried 20+ times anywhere and worth less than half the top everywhere gets no benefit of the doubt in a new picture */ this.Q.set(key,v); } return v; }   // untried buttons look as good as anything can be: 1/(1-0.9) = 10
  // (starting at 1 tested DEAD: with 0.9 x the next best added every beat, no value could ever fall below 1, so nothing was learned)
  choose(key){ const A=this.acts.length; if(this.policy==='random'||this.rnd()<this.eps) return (this.rnd()*A)|0; const v=this.q(key); let b=0; for(let i=1;i<A;i++) if(v[i]>v[b]) b=i; return b; }
  // v4.11 the user: "why not merge both, one for exploratory and one for the discovering". EXPLORING is everything above: she wanders,
  // learns from her own view, is pulled by what is new. DISCOVERING (dig) is a search, the kind the formal emulator ratnes does, run on her own
  // console: when she has not got further for 40 looks she stops, puts the game in a drawer (save state), and tries short chains of her own
  // acts (1 to 3 acts, beam of 8, the widest-sliding kept per layer) on the copy, then takes it back out (load state) exactly as it was.
  // She judges the copy only by what she would see: how far the world slid, by her own strip matching, past her furthest point by 16 px.
  // Two screens that look the same are merged (as ratnes merges equal states; hers can hide a difference: AMBER). The first chain that
  // gets her further becomes her plan; she then PLAYS it for real, and the real play teaches her values as any act does. She only searches
  // where she is stuck, and the cost (frames played in the drawer) is counted. Flag: this is planning with a model (a simulator she can
  // rewind), which a human player cannot do; it is how tool-assisted speedruns are made. digMode 'random' = the known-bad: the same frame budget
  // spent on random chains of 1-3 acts, no search, no merging.
  dig(nes,prev){ const mute=nes.apu&&nes.apu.synth; if(mute) nes.apu.synth=false; const S=nes.save(), F=nes.frame.slice(), acts=this.acts, need=this.best-this.pos+16, rest=this.smooth?this.rest:0, budget=this.digBudget;
    let used=0, found=null, layer=[{s:S,strip:this.strip(nes.frame),slid:0,path:[],last:prev}], seen=new Set([this.look(nes.frame).key]), tried=0;
    const play=(st,last,b)=>{ nes.load(st); const a=acts[b]; let n=0; if(last>=0&&acts[last].pad!==a.pad) for(let i=0;i<rest;i++){ nes.pads[0]=0; nes.runFrame(); n++; }
      for(let i=0;i<a.hold;i++){ nes.pads[0]=a.pad; nes.runFrame(); n++; } used+=n; return n; };
    const cand=[]; for(let b=0;b<acts.length;b++) if(acts[b].pad) cand.push(b);
    if(this.digMode==='random') while(!found&&used<budget){ let node=layer[0]; const L=1+((this.rnd()*3)|0); for(let d=0;d<L;d++){ const c=cand[(this.rnd()*cand.length)|0]; play(node.s,node.last,c); tried++;
        const st=this.strip(nes.frame), slid=node.slid+this.slide(node.strip,st), path=node.path.concat(c); if(slid>=need){ found={path,slid}; break; } node={s:nes.save(),strip:st,slid,path,last:c}; } }
    else for(let d=0;d<3&&!found&&used<budget;d++){ const next=[];
      for(const node of layer){ for(const b of cand){ if(used>=budget) break; play(node.s,node.last,b); tried++;
          const st=this.strip(nes.frame), slid=node.slid+this.slide(node.strip,st), path=node.path.concat(b);
          if(slid>=need){ found={path,slid}; break; }
          const k=this.look(nes.frame).key; if(seen.has(k)) continue; seen.add(k); next.push({s:nes.save(),strip:st,slid,path,last:b}); }
        if(found) break; }
      next.sort((x,y)=>y.slid-x.slid); layer=next.slice(0,8); }
    nes.load(S); nes.frame.set(F); if(mute) nes.apu.synth=true; this.digFrames+=used;
    this.digs.push({t:this.t,found:!!found,acts:found?found.path.map(b=>acts[b].name):[],slid:found?found.slid:0,frames:used,tried});
    this.diary.push({act:'dig',looks:0,got:found?found.slid:0,why:found?'found: '+found.path.map(b=>acts[b].name).join(' then '):'nothing within 3 acts'});
    return found?found.path.slice():[]; }
  // one frame: returns the pad byte to press
  frame(nes){ this.f++;
    if(this.view&&this.ph>0){ // during an act: watch how far the change reaches from where it started (her lab measurement)
      if(this.ph%2===0){ const g=this.look(nes.frame).g, B=this.box; for(let i=0;i<960;i++) if(g[i]!==this.grid[i]){ const x=i&31, y=i>>5; if(x<B[0]) B[0]=x; if(x>B[1]) B[1]=x; if(y<B[2]) B[2]=y; if(y>B[3]) B[3]=y; } } }
    const a=this.b>=0?this.acts[this.b]:null, len=a?a.hold+(this.smooth?0:this.rest):0;
    if(!a||this.ph>=len){ const now=this.look(nes.frame);
      // v4.10 the user: "that did nothing, but have jane use the 0,0,0 as her perspective to see the sprite". Right: v4.9 only DREW her frame;
      // what she remembers and learns still used the whole screen. Now, once she knows where she is, the picture she learns from IS her view
      // from (0,0,0) -- here, now: the 15 x 11 squares (120 x 88 px) around her, centred on her, restless squares blanked, off-screen marked.
      // The same situation around her anywhere on the screen is the same picture to her, so what she learned at one pipe carries to the next.
      // What is NEW is still judged on the whole screen (where am I in the world); WHAT TO DO is judged from her (0,0,0). Using her view for
      // newness too was DEAD: identical pipes all looked 'seen before', newness stopped pulling her on (605 vs 391 frames per pipe, 5 seeds).
      // Also tried, DEAD: deciding by the AVERAGE of her view and the whole screen (9% faster instead of 16%, and it still slowed the textured course).
      // Cost, kept visible: on a textured course (ground pattern every 16 px) the same pipe looks different from her each time; there she is
      // slower (reached 1492/1990/1990 px in 4000 frames, was 1990 x3). ego:false turns it off.
      // Flag: 0,0,0 read as x, y and t = here, now (the third zero could also mean her own layer, z; the view is the same either way).
      { const fg=this.lookFine(nes.frame), C=this.centres(fg), dt=Math.max(1,this.f-(this.lastLookF||0)); if(this.prevCentres&&this.view) this.learnMotion(C,this.prevCentres,this.b===this.WAIT,0,dt); this.prevCentres=C; this.fineNow=fg; if(this.view){ const sh=this.prevStrip?this.slide(this.prevStrip,this.strip(nes.frame)):0; this.contingent(nes.frame,this.acts[this.b].pad,this.b===this.WAIT,sh); this.judgeFinders(this.acts[this.b].pad,this.b===this.WAIT,sh); } this.lastLookF=this.f;
        if(this.ego){ const O=this.objects(); if(O.jane&&this.cWaits+this.mwN.reduce((a,b)=>Math.max(a,b),0)>=8){ const k=this.egoKey(now.g,O.jane); if(k){ now.qkey=k; this.egoLooks++; } } } }
      if(this.view){ // REACT to the last act
        const n=(this.seen.get(now.key)||0)+1; this.seen.set(now.key,n); if(n===1) this.newViews.push(this.t);
        let ch=0; for(let i=0;i<960;i++) if(now.g[i]!==this.grid[i]) ch++;
        this.track(now.g,this.grid,this.b===this.WAIT); this.learnColours(now.g,this.grid,this.b===this.WAIT);
        if(this.b!==this.WAIT){ this.actN++; const k=1/Math.min(this.actN,50); for(let i=0;i<960;i++) this.actCh[i]+=((now.g[i]!==this.grid[i]?1:0)-this.actCh[i])*k; }
        if(this.mask&&this.b===this.WAIT){ this.restN++; const k=1/Math.min(this.restN,20); for(let i=0;i<960;i++) this.restCh[i]+=((now.g[i]!==this.grid[i]?1:0)-this.restCh[i])*k; }
        let prog=0; if(this.progress||true){ const st=this.strip(nes.frame); if(this.prevStrip){ const d=this.slide(this.prevStrip,st); this.pos+=d; this.lastShift=d; } this.prevStrip=st;
          if(this.pos>this.best){ prog=(this.pos-this.best)/16; this.best=this.pos; this.lastGainT=this.t; if(!this.marks.length||this.best-this.marks[this.marks.length-1][1]>=64) this.marks.push([this.t,this.best]); } }
        const r=1/Math.sqrt(n)+(this.progress?prog:0), qn=this.q(now.qkey||now.key), best=Math.max(...qn), qs=this.q(this.qview||this.view);
        const exp=qs[this.b], tgt=r+this.gamma*best;
        // RIGHT: the surprise (what came minus what storage expected) and the verdict for the left side
        this.surprise=tgt-exp; this.rAvg+=(r-this.rAvg)*0.05; this.verdict=(r>=this.rAvg*0.9||this.surprise>=0)?'keep':'drop'; if(this.intent) this.intent.got+=r; qs[this.b]+=this.alpha*(tgt-qs[this.b]); this.Gn[this.b]++; this.G[this.b]+=(tgt-this.G[this.b])/Math.min(this.Gn[this.b],50); this.lastNovelty=r; this.lastChange=ch/960;
        // the lab book: running averages per act (span of the change, in squares of 8 px)
        const L=this.lab[this.b], B=this.box, k=1/(++L.n), w=B[1]>=B[0]; L.ch+=(ch/960-L.ch)*k; L.nov+=(r-L.nov)*k;
        L.fwd+=(this.lastShift-L.fwd)*k; L.tall+=((w?B[3]-B[2]+1:0)-L.tall)*k; L.wide+=((w?B[1]-B[0]+1:0)-L.wide)*k;
        this.log.push([this.t,a.name,+(ch/960).toFixed(3),n,+qs[this.b].toFixed(3)]); if(this.log.length>400) this.log.shift();   // her spoken words (display only)
        // CENTRAL: the full record, never trimmed
        const C=this.central; (this.selfLog||(this.selfLog=[]))[this.central.n]=this.fs&&Math.max(this.fs.c,this.fs.f)>2?1:0; /* by record number: after a reload the old records have no mark (not counted) */ C.add([this.t,this.f,C.id(this.view,this.grid),C.id(now.key,now.g),this.b,ch/960,n,r,this.surprise,this.lastShift,this.verdict==='keep'?1:0]); }
      else { this.seen.set(now.key,(this.seen.get(now.key)||0)+1); this.prevStrip=this.strip(nes.frame); }
      // ACT
      const prev=this.b; this.view=now.key; this.qview=now.qkey||now.key; this.grid=now.g;
      // LEFT: keep the intent while the right side says it pays; else consult storage for a new one
      const blinkNow=this.mask&&this.blink&&this.WAIT>=0&&this.t>0&&this.t%this.blink===0;   // a blink: one WAIT every 40 acts, to watch what moves by itself
      const keep=!blinkNow&&this.cortex&&prev>=0&&this.intent&&this.intent.looks<12&&this.verdict==='keep';
      if(keep){ this.b=prev; this.intent.looks++; }
      else { if(this.intent&&prev>=0){ this.diary.push({act:this.acts[prev].name,looks:this.intent.looks,got:+this.intent.got.toFixed(2),why:this.intent.looks>=12?'held long enough':'stopped paying'}); }
        if(!this.plan.length&&!blinkNow&&this.discover&&nes.save&&this.t-this.lastGainT>=this.stallLooks&&this.t>=this.searchCool){ this.plan=this.dig(nes,prev); this.searchCool=this.t+this.stallLooks; }
        this.b=this.plan.length?this.plan.shift():blinkNow?this.WAIT:this.choose(now.qkey||now.key); this.intent={looks:1,got:0}; } this.t++; this.ph=0; this.box=[99,-1,99,-1];
      // v4.3 the user: "thats just random noise lol". Every act ended with 4 frames of letting go, so even a run of RIGHT, RIGHT, RIGHT was walk-
      // stop-walk-stop: a stutter that reads as noise. Now she lets go only when the next act presses something DIFFERENT; the same act again
      // just keeps the button held. (A held through is not a new jump: she finds that out herself, as 'nothing changed'.)
      this.lead=(this.smooth&&prev>=0&&this.acts[prev].pad!==this.acts[this.b].pad)?this.rest:0; this.switches+=(prev>=0&&prev!==this.b)?1:0; }
    const act=this.acts[this.b]; let pad; if(this.lead>0){ this.lead--; pad=0; } else { pad=this.ph<act.hold?act.pad:0; this.ph++; } return pad; }
  // her lab book as rows: act, tries, % of the picture changed, how tall and how wide the change reached (squares), novelty
  labRows(){ return this.acts.map((a,i)=>({name:a.name,...this.lab[i]})).filter(r=>r.n>0).sort((x,y)=>y.ch-x.ch); }
  // REACT, said in words: the last few beats
  say(k=6){ return this.log.slice(-k).map(([t,b,ch,n,q])=>'act '+t+': I did '+b+'; '+Math.round(ch*100)+'% of what I see changed; '+(n===1?'I have never seen this before':'seen this '+n+' times')+'; that act here is now worth '+q.toFixed(2)).join('\n'); }
  keys(){ const K=[]; for(const [k,i] of this.central.ids) K[i]=k; return K; }
  dump(){ return {v:4,act:[...this.actCh].map(x=>+x.toFixed(2)),actN:this.actN,rest:[...this.restCh].map(x=>+x.toFixed(2)),restN:this.restN,diary:this.diary,ckeys:this.keys(),acts:this.acts.length,lab:this.lab,best:this.best,G:this.G,Gn:this.Gn,seen:[...this.seen],Q:[...this.Q].map(([k,v])=>[k,[...v].map(x=>+x.toFixed(3))])}; }
  load(d){ if(!d||d.v!==4||d.acts!==this.acts.length) return 0; if(d.lab) this.lab=d.lab; this.ckeys=d.ckeys||[]; if(d.diary) this.diary=d.diary; if(d.act&&d.act.length===960){ this.actCh=Float32Array.from(d.act); this.actN=d.actN||0; } if(d.rest&&d.rest.length===960){ this.restCh=Float32Array.from(d.rest); this.restN=d.restN||0; } if(d.G&&d.G.length===this.G.length){ this.G=d.G; this.Gn=d.Gn; } if(d.best) this.best=0;   /* her furthest mark is kept for the record but each run starts at 0: positions are not comparable between runs */ for(const [k,n] of d.seen) this.seen.set(k,n); for(const [k,v] of d.Q) this.Q.set(k,Float32Array.from(v)); return d.Q.length; }
}
// v4.13 the user: "add to jane a performance monitor that goes from start to end and grades". It reads the central cortex's full record
// (every act since the first, v4.5) from START to the END (now, or when the run is ended), in windows of 1000 frames, and grades three
// subjects A-F per window and over the run. The cut points are CONSTRUCTED (AMBER), set so random buttons land at C-F on the test courses
// and Jane at A-B (t_grade). Time is counted in FRAMES, not acts (a random player's acts are longer; per act it looked faster).
//   PROGRESS  new ground per 1000 frames (px past her furthest point), from start to her LAST new ground: once a course is finished,
//             standing at the end is not held against her. Not graded where the world never slides (a map, a menu).
//   CONTROL   share of her acts that changed the screen at all and were not START or SELECT, over the same span.
//   SELF      share of acts where a finder had her AND that finder's place had been moving the way she pushed (score above 2).
// Shown, not graded: DISCOVERY (new pictures per 1000 frames: random flicker inflates it, so it cannot tell good play from bad), and the
// TREND (later windows against earlier ones).
const GRADES=['F','D','C','B','A'], gr=(v,cuts)=>{ let g=0; for(let i=0;i<4;i++) if(v>=cuts[i]) g=i+1; return g; };
function gradeRun(J,o={}){ const C=J.central, WF=o.win||1000, N=C.n, rows=C.rows(0,N), self=J.selfLog||[], sel=new Set(); J.acts.forEach((a,i)=>{ if(/START|SELECT/.test(a.name||'')) sel.add(i); });
  if(!N) return {acts:0,windows:[],grade:'-',gpa:0};
  let pos=0, best=0, slid=0, lastGainF=0; const gain=rows.map(r=>{ pos+=r[9]; slid+=Math.abs(r[9]); const g=Math.max(0,pos-best); if(g>0) lastGainF=r[1]; best=Math.max(best,pos); return g; });
  const F0=rows[0][1], F1=rows[N-1][1], scrolls=slid>(F1-F0)/40, endF=scrolls?Math.max(lastGainF,F0+WF):F1;   // the active span: start to her last new ground
  const pick=(f0,f1)=>{ const I=[]; for(let i=0;i<N;i++) if(rows[i][1]>=f0&&rows[i][1]<f1) I.push(i); return I; };
  const score=(I,frames,active)=>{ if(!I.length) return null; const prog=I.reduce((t,i)=>t+gain[i],0)*1000/frames, ctrl=I.filter(i=>rows[i][5]>0.005&&!sel.has(rows[i][4])).length/I.length,
      sf=I.map(i=>self[i]).filter(x=>x!==undefined), selfS=sf.length?sf.reduce((t,x)=>t+x,0)/sf.length:0, disc=I.filter(i=>rows[i][6]===1).length*1000/frames;
      const G={PROGRESS:scrolls&&active?gr(prog,[40,100,200,400]):null, CONTROL:active?gr(ctrl,[0.2,0.4,0.6,0.8]):null, SELF:gr(selfS,[0.2,0.4,0.6,0.8])};
      const v=Object.values(G).filter(x=>x!==null); return {raw:{prog:Math.round(prog),ctrl:+ctrl.toFixed(2),self:+selfS.toFixed(2),disc:Math.round(disc)},G,gpa:v.length?v.reduce((t,x)=>t+x,0)/v.length:null,active}; };
  const windows=[]; for(let f=F0;f<=F1;f+=WF){ const I=pick(f,f+WF); if(!I.length) continue; const w=score(I,Math.min(WF,F1-f+1),f<endF); w.from=f; w.to=Math.min(F1,f+WF); windows.push(w); }
  const run=score(pick(F0,endF+1),Math.max(1,endF-F0),true), runSelf=score(pick(F0,F1+1),Math.max(1,F1-F0),false);
  run.G.SELF=runSelf.G.SELF; run.raw.self=runSelf.raw.self; const v=Object.values(run.G).filter(x=>x!==null), gpa=v.reduce((t,x)=>t+x,0)/v.length;
  const act=windows.filter(w=>w.active&&w.gpa!==null), h=act.length>>1, m=A=>A.reduce((t,w)=>t+w.gpa,0)/Math.max(1,A.length), d=m(act.slice(h))-m(act.slice(0,h));
  const trend=act.length<4?'too short to tell':d>0.3?'improving':d<-0.3?'falling':'steady';
  return {acts:N,frames:F1-F0,activeTo:endF,scrolls,windows,run,subjects:Object.fromEntries(Object.entries(run.G).map(([k,x])=>[k,x===null?null:GRADES[x]])),gpa:+gpa.toFixed(2),grade:GRADES[Math.round(gpa)],trend}; }
if(typeof module!=='undefined') module.exports={Central,REC,CHUNK,SeeActReact,SAR_BTNS,SAR_NAMES,SAR_ACTS,gradeRun,GRADES};
