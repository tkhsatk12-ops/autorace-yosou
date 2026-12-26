// 年ごとのウォークフォワード: 前の2年で学習 → その年を予想して1レースずつ記録 (JSONL)
"use strict";
const fs=require("fs"),path=require("path");
const M=require("/home/user/autorace-yosou/web/model.js"),A=require("/home/user/autorace-yosou/web/advisor.js"),F=require("/home/user/autorace-yosou/tests/fit.js");
const [Y,TRY]=[+process.argv[2],+(process.argv[3]||2)];const DIRS=process.argv.slice(4);
const G=require("/tmp/claude-0/s/442917981279/scratchpad/grades_all.json");
const norm=(s)=>String(s||"").replace(/[\s　]+/g,"");
const addDays=(d,n)=>{const t=new Date(d+"T00:00:00Z");t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
function loadRange(from,to){const races=[],seen=new Set();const hi=addDays(to,40);
 for(const dir of DIRS) for(const d of fs.readdirSync(dir)){if(!/^\d{4}-\d\d-\d\d$/.test(d)||d<from||d>hi)continue;
  for(const v of fs.readdirSync(path.join(dir,d))){const vd=path.join(dir,d,v);if(!fs.statSync(vd).isDirectory())continue;
   for(const f of fs.readdirSync(vd)){if(!/^\d+\.json$/.test(f))continue;const k=d+v+f;if(seen.has(k))continue;seen.add(k);
    try{races.push(JSON.parse(fs.readFileSync(path.join(vd,f),"utf8")));}catch(e){}}}}
 const look=new Map();for(const r of races)for(const [code,list] of Object.entries(r.program.latest10||{}))for(const h of list){const k=`${h.raceDate}|${norm(h.placeName)}|${h.raceNo}`;if(!look.has(k))look.set(k,{sit:h.situationCode});}
 const out=[];for(const r of races){if(r.date<from||r.date>to||!r.result||!r.result.rt3||!r.result.rt3.length||!r.result.rtw||!r.result.rtw.length)continue;
  const L=look.get(`${r.date}|${norm(r.placeName)}|${r.raceNo}`);if(r.situationCode==null)r.situationCode=L?L.sit:0;
  const ab=new Set((r.result.absent||[]).map(x=>Number(x.carNo??x)));for(const p of r.program.players)if(ab.has(p.carNo))p.absent="K";out.push(r);}
 out.sort((a,b)=>(a.date+String(a.raceNo).padStart(2,"0")).localeCompare(b.date+String(b.raceNo).padStart(2,"0")));return out;}
const t0=Date.now();
const tr=loadRange(`${Y-TRY}-01-01`,`${Y-1}-12-31`);const P=F.prep(tr);
const LK=["pSt","pCatch","pWet","catchBlk","outBehindIn"];const fn=Object.keys(M.COEF.noMkt.beta).filter(f=>!LK.includes(f)),fw=Object.keys(M.COEF.withMkt.beta).filter(f=>!LK.includes(f));
const no=P,mk=P.filter(d=>d.hasMkt);const bn=F.fit(no,fn),bw=F.fit(mk,fw);const lam=F.fitLam(mk,fw,bw);
M.COEF.noMkt.beta=Object.fromEntries(fn.map((f,i)=>[f,bn[i]]));M.COEF.withMkt.beta=Object.fromEntries(fw.map((f,i)=>[f,bw[i]]));M.COEF.lam2=lam.lam2;M.COEF.lam3=lam.lam3;
console.error(Y,"学習",tr.length,"R",((Date.now()-t0)/1000).toFixed(0)+"s");

const te=loadRange(`${Y}-01-01`,`${Y}-12-31`);const VS=["kawaguchi","isesaki","hamamatsu","iizuka","sanyou"],GR=["普通開催","G2","G1","特G1","SG"];
const buf={6:[],7:[],8:[]};let n=0,skip=0;
for(const r of te){if(!r.odds||!r.odds.final){skip++;continue;}let o;try{o=M.predict(r);}catch(e){skip++;continue;}
 const P=o.riders.slice().sort((a,b)=>a.carNo-b.carNo),N=P.length;if(!buf[N]||!o.hasMarket){skip++;continue;}
 const [a,b,c,p3]=r.result.rt3[0],p2=r.result.rtw[0][2];if(!p2||!p3){skip++;continue;}
 const ix=x=>P.findIndex(q=>q.carNo===x);const w=[ix(a),ix(b),ix(c)];if(w.some(x=>x<0)||r.result.rtw[0][0]!==a||r.result.rtw[0][1]!==b){skip++;continue;}
 const g=GR.indexOf((G[r.date+" "+r.placeKey]||{}).grade);
 const v=[+r.date.replace(/-/g,"").slice(2),VS.indexOf(r.placeKey),g,o.wet?1:0,...w,p2,p3];
 for(const q of P)v.push(q.modelP);for(const q of P)v.push(q.marketP);for(const q of P)v.push(q.handicap||0);
 const num=x=>{const z=parseFloat(x);return z>0?z:0;};
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)v.push(i===j?0:num((r.odds.rtw[P[i].carNo]||{})[P[j].carNo]));
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)for(let l=0;l<N;l++)v.push(i===j||j===l||i===l?0:num(((r.odds.rt3[P[i].carNo]||{})[P[j].carNo]||{})[P[l].carNo]));
 buf[N].push(Float32Array.from(v));n++;}
for(const N of [6,7,8]){const fd=fs.openSync(`/tmp/claude-0/s/442917981279/scratchpad/full_${Y}_${N}.f32`,"w");for(const v of buf[N])fs.writeSync(fd,Buffer.from(v.buffer));fs.closeSync(fd);}
console.error(Y,"出力",n,"除外",skip,Object.keys(buf).map(k=>k+":"+buf[k].length).join(" "));
