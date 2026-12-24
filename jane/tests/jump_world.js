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
