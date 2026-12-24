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
