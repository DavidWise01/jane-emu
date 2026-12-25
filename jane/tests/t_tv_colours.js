// t_tv_colours (v4.11.1, the user: "the screen is yellow and not white lol"). The page's TV turns the console's colour numbers into
// screen colours with its PAL table. Checked against the console's own table (core.js), entry by entry, on the BUILT page.
// Known-bad: the v4.0-v4.11 line (parsing the numbers again as hex text) must fail the same checks.
const fs=require('fs'), path=require('path'), {NES_PALETTE}=require('../src/core.js'), res=[], chk=(m,c)=>{ res.push(!!c); console.log((c?'  LIT  ':'  DEAD ')+m); };
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'), line=(html.match(/const PAL=[^\n]*?;/)||[''])[0];
const page=new Function('NES_PALETTE',line+' return PAL;')(NES_PALETTE), bad=NES_PALETTE.map(h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]);
const clamp=v=>isNaN(v)?0:Math.max(0,Math.min(255,v)), same=T=>NES_PALETTE.every((p,i)=>p.every((v,k)=>clamp(T[i][k])===v));
chk(`white ($30) shows as ${page[0x30].map(clamp)} (console: ${NES_PALETTE[0x30]}), blue ($01) as ${page[0x01].map(clamp)}`, same(page));
chk(`known-bad: the old line shows white as ${bad[0x30].map(clamp)} and blue as ${bad[0x01].map(clamp)} -- caught`, !same(bad)&&clamp(bad[0x30][2])===0);
console.log(`  ${res.filter(Boolean).length} LIT / ${res.length-res.filter(Boolean).length} DEAD`); process.exit(res.every(Boolean)?0:1);
