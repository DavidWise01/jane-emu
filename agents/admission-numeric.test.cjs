const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto');
const mask=(1n<<64n)-1n,sign=1n<<63n,buf=new DataView(new ArrayBuffer(8)),set=new Set();
function add(x){if(x>=0n&&x<=mask)set.add(x.toString(16).padStart(16,'0'))}
function around(x){for(let d=-4n;d<=4n;d++){let y=x+d;if(y>=0n&&y<sign){add(y);add(y|sign)}}}
for(let e=0n;e<=2047n;e++)around(e<<52n);
for(const n of [0,1,30,24,1e-6,1e-7,1e20,1e21,2**53,Number.MAX_VALUE,Number.MIN_VALUE]){buf.setFloat64(0,n);around(buf.getBigUint64(0))}
let x=0x9e3779b97f4a7c15n;for(let i=0;i<8192;i++){x^=(x<<13n)&mask;x^=x>>7n;x^=(x<<17n)&mask;add(x)}
const bits=[...set].sort(),input=bits.join('\n')+'\n';
function enc(b){buf.setBigUint64(0,BigInt('0x'+b));let x=buf.getFloat64(0);return Number.isNaN(x)?'NaN':x===Infinity?'+Infinity':x===-Infinity?'-Infinity':Object.is(x,-0)?'-0':String(x)}
function run(cmd,args){let r=cp.spawnSync(cmd,args,{input,encoding:'utf8',maxBuffer:16*1024*1024});if(r.status!==0)throw Error(r.stderr||String(r.error));let a=r.stdout.trimEnd().split('\n');if(a.length!==bits.length)throw Error('output count');return a}
fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/numeric-input.txt',input);
const js=bits.map(enc),rs=run(process.argv[2],[]),py=run('python3',['agents/admission-numeric.py']);
let mismatches=[];for(let i=0;i<bits.length;i++)if(js[i]!==rs[i]||js[i]!==py[i])mismatches.push({bits:bits[i],js:js[i],rust:rs[i],python:py[i]});
const report={cases:bits.length,comparisons:bits.length*2,mismatches:mismatches.length,inputSha256:crypto.createHash('sha256').update(input).digest('hex')};
fs.writeFileSync('evidence/numeric-report.json',JSON.stringify(report,null,2));fs.writeFileSync('evidence/numeric-mismatches.json',JSON.stringify(mismatches,null,2));console.log(JSON.stringify(report));if(mismatches.length)process.exitCode=1;
