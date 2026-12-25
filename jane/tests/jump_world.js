// A tiny jump world for testing (NOT a game Jane is told about: she gets only .frame and .pads, like a NES).
// A girl on the ground, a pipe 40 px tall at x 120..136. RIGHT walks. A jumps; HOLDING A keeps the jump going (gravity 0.2 while held and
// rising, 0.8 otherwise), so a tap hops ~12 px and a long press clears ~50 px. Truth for the test: x > 140 = over the pipe.
class JumpWorld{ constructor(){ this.frame=new Uint32Array(61440); this.pads=[0,0]; this.x=40; this.y=184; this.vy=0; this.ground=true; this.peak=0; this.draw(); }
  solid(x,y){ return y>=200||(x+8>120&&x<136&&y>=160); }
  runFrame(){ const p=this.pads[0], A=p&1;
    let dx=(p&0x80?1.5:0)-(p&0x40?1.5:0); const nx=this.x+dx; if(!this.solid(nx,this.y+15)&&nx>=0&&nx<=248) this.x=nx;
    if(this.ground&&A&&!this.wasA){ this.vy=-4.5; this.ground=false; } this.wasA=A;
    const overPipe=x=>x+8>120&&x<136, floorAt=(x,feet)=>(overPipe(x)&&feet<=160)?160:200;
    if(!this.ground){ this.vy+=(A&&this.vy<0)?0.2:0.8; let ny=this.y+this.vy; const fl=floorAt(this.x,this.y+16);
      if(this.vy>0&&ny+16>=fl){ ny=fl-16; this.vy=0; this.ground=true; } this.y=ny; this.peak=Math.max(this.peak,184-this.y); }
    else if(this.y+16<floorAt(this.x,this.y+16)){ this.ground=false; this.vy=0; }
    this.draw(); }
  draw(){ const f=this.frame; f.fill(33); for(let y=200;y<240;y++) f.fill(23,y*256,y*256+256); for(let y=160;y<200;y++) f.fill(26,y*256+120,y*256+136);
    const px=Math.round(this.x), py=Math.round(this.y); for(let y=py;y<py+16;y++) if(y>=0&&y<240) f.fill(22,y*256+px,y*256+px+8); } }
module.exports={JumpWorld};
// A scrolling course for testing forward progress: 2000 px long, pipes of 24 and 40 px, the camera follows her. Textured so a shift shows:
// ground blocks alternate every 16 px, clouds every 96 px. Truth for the test: this.x (her place in the world), this.cam.
class ScrollWorld extends JumpWorld{ constructor(){ super(); this.pipes=[]; for(let i=0;i<7;i++) this.pipes.push([300+i*240,i%2?40:24]); this.cam=0; this.x=40; this.draw(); }
  pipeAt(x){ for(const [px,h] of this.pipes) if(x+8>px&&x<px+16) return 200-h; return 200; }
  runFrame(){ const p=this.pads[0], A=p&1; const fl=x=>this.pipeAt(x);
    let dx=(p&0x80?1.5:0)-(p&0x40?1.5:0), nx=Math.max(0,Math.min(1990,this.x+dx)); if(this.y+16<=fl(nx)) this.x=nx;
    if(this.ground&&A&&!this.wasA){ this.vy=-4.5; this.ground=false; } this.wasA=A;
    if(!this.ground){ this.vy+=(A&&this.vy<0)?0.2:0.8; let ny=this.y+this.vy; const f=fl(this.x); if(this.vy>0&&ny+16>=f){ ny=f-16; this.vy=0; this.ground=true; } this.y=ny; }
    else if(this.y+16<fl(this.x)){ this.ground=false; this.vy=0; }
    this.cam=Math.max(0,Math.min(2000-256,Math.round(this.x-100))); this.draw(); }
  draw(){ if(!this.pipes) return; const f=this.frame, c=this.cam; for(let y=0;y<240;y++) for(let sx=0;sx<256;sx++){ const wx=sx+c; let col=33;
      if(y>=200) col=((wx>>4)&1)?23:24; else if(y>=40&&y<56&&(wx%96)<40) col=48; else { const t=this.pipeAt(wx); if(y>=t&&!(wx+8>0&&false)) col=(this.pipes.some(([px])=>wx>=px&&wx<px+16))?26:33; }
      f[y*256+sx]=col; }
    const px=Math.round(this.x-c), py=Math.round(this.y); for(let y=py;y<py+16;y++) if(y>=0&&y<240) for(let x=px;x<px+8;x++) if(x>=0&&x<256) f[y*256+x]=22; } }
module.exports.ScrollWorld=ScrollWorld;
// A BUSY version of the scrolling course, like a boxing ring with a clock and a crowd: a clock (top right) that ticks every 60 frames
// and a crowd strip along the top that flickers every 8 frames, both whatever she does. Truth for the test: rows 0..15 are crowd/clock.
class BusyWorld extends ScrollWorld{ constructor(){ super(); this.tick=0; }
  runFrame(){ super.runFrame(); this.tick++; this.decor(); }
  draw(){ super.draw(); if(this.tick!==undefined) this.decor(); }
  decor(){ const f=this.frame, sec=(this.tick/60|0), fl=(this.tick/8|0);
    for(let y=0;y<16;y++) for(let x=0;x<256;x++){ const h=((x>>3)*131+(y>>3)*71+fl*29)%7; f[y*256+x]=h<3?(h===0?15:39):33; }
    for(let d=0;d<3;d++){ const v=(sec>>(d*2))&3; for(let y=2;y<14;y++) for(let x=0;x<8;x++) f[y*256+200+d*16+x]=(v+x+y)%2?48:16; } } }
module.exports.BusyWorld=BusyWorld;
// The same clock and crowd on a FIXED screen (no scrolling), like a boxing ring: the one-screen jump world plus BusyWorld's decor.
class BusyRing extends JumpWorld{ constructor(){ super(); this.tick=0; this.decor(); }
  runFrame(){ super.runFrame(); this.tick++; this.decor(); }
  decor(){ BusyWorld.prototype.decor.call(this); } }
module.exports.BusyRing=BusyRing;
// The busy ring with a PATROLLER: a 16x16 block that walks left and right on its own (x 20..220, 1 px/frame), like an opponent or enemy.
class PatrolRing extends BusyRing{ constructor(){ super(); this.ex=20; this.ed=1; }
  runFrame(){ this.ex+=this.ed; if(this.ex<20||this.ex>220) this.ed=-this.ed; super.runFrame(); }
  decor(){ BusyWorld.prototype.decor.call(this); if(this.ex===undefined) return; const f=this.frame; for(let y=120;y<136;y++) for(let x=0;x<16;x++){ const X=Math.round(this.ex)+x; if(X>=0&&X<256) f[y*256+X]=6; } } }
module.exports.PatrolRing=PatrolRing;
// The SMB3-map case the user caught: Jane ANIMATES IN PLACE even when idle (16x16, two poses swapping colours 22/6 every 8 frames, like
// a map Mario), a BIG STATIC CASTLE (64x56, colours 26/48), and a patroller (colour 39). The walk is 4-way on a flat board, no gravity.
class MapWorld{ constructor(){ this.frame=new Uint32Array(61440); this.pads=[0,0]; this.x=40; this.y=150; this.tick=0; this.ex=20; this.ed=1; this.draw(); }
  runFrame(){ const p=this.pads[0], v=1.5; if(p&0x80) this.x=Math.min(232,this.x+v); if(p&0x40) this.x=Math.max(8,this.x-v); if(p&0x20) this.y=Math.min(216,this.y+v); if(p&0x10) this.y=Math.max(24,this.y-v);
    this.ex+=this.ed; if(this.ex<20||this.ex>220) this.ed=-this.ed; this.tick++; this.draw(); }
  draw(){ const f=this.frame; f.fill(40); for(let y=60;y<116;y++) for(let x=150;x<214;x++) f[y*256+x]=((x>>3)+(y>>3))%3?26:48;
    for(let y=200;y<208;y++) for(let x=0;x<16;x++) f[y*256+Math.round(this.ex)+x]=39;
    const pose=(this.tick>>3)&1, px=Math.round(this.x), py=Math.round(this.y); for(let y=0;y<16;y++) for(let x=0;x<16;x++){ const top=y<8; f[(py+y)*256+px+x]=(top!==!!pose)?22:6; } } }
module.exports.MapWorld=MapWorld;
// The scrolling course with PLAIN ground and no clouds, 12 identical pipes of 40 px every 160 px: the situation at every pipe looks exactly
// the same from where she stands, so anything she learns at one pipe could carry to the next. Truth: this.x, this.pipes.
class RepeatWorld extends ScrollWorld{ constructor(){ super(); this.pipes=[]; for(let i=0;i<12;i++) this.pipes.push([200+i*160,40]); this.draw(); }
  draw(){ if(!this.pipes) return; const f=this.frame, c=this.cam; for(let y=0;y<240;y++) for(let sx=0;sx<256;sx++){ const wx=sx+c; let col=33; if(y>=200) col=23; else if(this.pipes.some(([px,h])=>wx>=px&&wx<px+16&&y>=200-h)) col=26; f[y*256+sx]=col; }
    const px=Math.round(this.x-c), py=Math.round(this.y); for(let y=py;y<py+16;y++) if(y>=0&&y<240) for(let x=px;x<px+8;x++) if(x>=0&&x<256) f[y*256+x]=22; } }
module.exports.RepeatWorld=RepeatWorld;

// v4.11: a drawer for the test worlds (save / load the whole world), as the NES has, so she can dig on a copy.
for(const C of [JumpWorld,MapWorld]){ C.prototype.save=function(){ const o={}; for(const k of Object.keys(this)) if(k!=='frame'&&k!=='pads') o[k]=JSON.parse(JSON.stringify(this[k])); return o; };
  C.prototype.load=function(o){ for(const k of Object.keys(o)) this[k]=JSON.parse(JSON.stringify(o[k])); this.draw(); }; }
// v4.11: StairWorld -- three walls of 56 px, too tall for her longest jump (48 px) from the ground; each has a 24 px step in front of it.
// Over only by a CHAIN: onto the step, then the long jump from the step. Truth: this.x.
class StairWorld extends ScrollWorld{ constructor(){ super(); this.pipes=[]; for(let i=0;i<3;i++) this.pipes.push([400+i*520,24],[416+i*520,56]); this.draw(); } }
StairWorld.prototype.save=JumpWorld.prototype.save; StairWorld.prototype.load=JumpWorld.prototype.load;
module.exports.StairWorld=StairWorld;
// v4.12, the user's SMB3 map screenshot: "you have jane labeled as a tree by world 2 lol, why not the moving sprite". PathMap is that map
// in miniature: a peach ground (54, most of the screen), 40 small trees that wear HER colours (12 dark and 54 peach), 6 level panels that
// flash between 22 and 6 by themselves, a wanderer (39) that roams on its own. She is a 16 x 16 sprite in 12 / 54 / 22 (red), standing on
// a path grid (nodes every 32 px): a direction press slides her one node over 16 frames, only where a path goes, and otherwise nothing at
// all happens. Truth: this.x, this.y (her top-left).
class PathMap{ constructor(){ this.frame=new Uint32Array(61440); this.pads=[0,0]; this.x=48; this.y=48; this.tx=48; this.ty=48; this.tick=0; this.wx=200; this.wy=180;
    let s=7; const r=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff; this.trees=[]; for(let i=0;i<40;i++) this.trees.push([8+((r()*232)|0),24+((r()*200)|0)]);
    this.panels=[[112,48],[176,48],[176,112],[48,176],[176,176],[112,176]]; this.draw(); }
  open(x,y,dx,dy){ const nx=x+dx*32, ny=y+dy*32; if(nx<48||nx>176||ny<48||ny>176) return false; return dy===0?(y/32)%2===1||x===48||nx===48:(x/32)%2===1||x===176; }
  runFrame(){ const p=this.pads[0]; if(this.x===this.tx&&this.y===this.ty){ const d=p&0x80?[1,0]:p&0x40?[-1,0]:p&0x20?[0,1]:p&0x10?[0,-1]:null; if(d&&this.open(this.x,this.y,d[0],d[1])){ this.tx=this.x+d[0]*32; this.ty=this.y+d[1]*32; } }
    this.x+=Math.sign(this.tx-this.x)*2; this.y+=Math.sign(this.ty-this.y)*2; this.tick++;
    if(this.tick%24===0){ const a=(this.tick*7919)%4; this.wx=Math.max(8,Math.min(232,this.wx+[16,-16,0,0][a])); this.wy=Math.max(24,Math.min(216,this.wy+[0,0,16,-16][a])); } this.draw(); }
  draw(){ const f=this.frame; f.fill(54); for(const [x,y] of this.trees) for(let j=0;j<12;j++) for(let i=0;i<8;i++) f[(y+j)*256+x+i]=(j<8&&i>1&&i<6)||j>=8?12:54;
    const fl=(this.tick>>4)&1; for(const [x,y] of this.panels) for(let j=0;j<16;j++) for(let i=0;i<16;i++) f[(y+j)*256+x+i]=((i>3&&i<12&&j>3&&j<12)!==!!fl)?22:6;
    for(let j=0;j<12;j++) for(let i=0;i<12;i++) f[(this.wy+j)*256+this.wx+i]=39;
    const px=this.x, py=this.y; for(let j=0;j<16;j++) for(let i=0;i<16;i++) f[(py+j)*256+px+i]=j<5?22:(i<3||i>12)?12:j<10?54:22; } }
PathMap.prototype.save=JumpWorld.prototype.save; PathMap.prototype.load=JumpWorld.prototype.load; module.exports.PathMap=PathMap;
