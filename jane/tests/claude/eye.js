// Claude's eye, written down: reads only the screen.
//  guard: Joe's red gloves (248,56,0) vs the top of his head -> body if gloves high, face if low
//  tired: Mac's green trunks (88,216,84) gone -> he is pink, dodge
//  stars: the star counter digit is not the "0" glyph -> throw the uppercut when the face is open
const ZERO='.......####...|#.....##..##..|#.....##..##..|......##..##..|......##..##..|......##..##..|.......####...';
function digit(px){ const r=[]; for(let y=25;y<32;y++){ let s=''; for(let x=26;x<40;x++){ const i=(y*256+x)*4; s+=px[i]>200&&px[i+1]>200?'#':'.'; } r.push(s); } return r.join('|'); }
function see(px){ let gy=0,gn=0,top=999,green=0,black=0;
  for(let y=40;y<200;y++) for(let x=40;x<216;x++){ const i=(y*256+x)*4, r=px[i],g=px[i+1],b=px[i+2];
    if(r===248&&g===56&&b===0&&y<170){ gy+=y; gn++; }
    if(y<150&&y>=80&&x>80&&x<180&&top===999&&r>200&&g>100&&!(r===252&&g===252)) top=y;
    if(y>=140&&r===88&&g===216&&b===84) green++; if(y>=150&&y<200&&x>=96&&x<160&&r===0&&g===0&&b===0) black++; }
  const d=digit(px); return {glove:gn?gy/gn:null, top:top===999?null:top, gap:gn&&top<999?gy/gn-top:null, tired:green<15, down:green<15&&black<60, black, stars:d!==ZERO&&d.includes('#')}; }
function decide(s){ if(s.down) return {name:'MASH',moves:'A:2 B:2 A:2 B:2 A:2 B:2 A:2 B:2'}; if(s.tired) return {name:'dodge',moves:'L:10 -:20'};
  if(s.gap==null) return {name:'wait',moves:'-:16'};
  if(s.gap>=34&&s.stars) return {name:'STAR',moves:'S:6 -:40'};
  /* one punch, then look again: he guards wherever I hit last, so I read him after every single punch */
  H^=1; const k=H?'A':'B'; return s.gap<34?{name:'body',moves:k+':6 -:12'}:{name:'face',moves:'U'+k+':6 -:12'}; }
let H=0;
module.exports={see,decide};
