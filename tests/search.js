// 100%超えの買い方探し: node tests/search.js <histDir>
// 前期で候補を選び、後期（学習に使っていない期間）で確かめる。結果は README の PDCA 表を参照
// 100%超えの買い方探し。前期(10/01〜11/19)で選び、後期(11/20〜12/21)で確かめる。係数は前期だけで学習
const M=require("../web/model.js"),A=require("../web/advisor.js"),F=require("./fit.js");
const {loadRaces}=require("./backtest.js");
const CUT="2026-11-20";const {races}=loadRaces(process.argv[2]);
const pre=F.prep(races.filter(r=>r.date<CUT));const C=JSON.parse(JSON.stringify(M.COEF));
const nf=Object.keys(C.noMkt.beta),wf=Object.keys(C.withMkt.beta);const bn=F.fit(pre,nf),bw=F.fit(pre.filter(d=>d.hasMkt),wf);
nf.forEach((f,i)=>C.noMkt.beta[f]=bn[i]);wf.forEach((f,i)=>C.withMkt.beta[f]=bw[i]);Object.assign(M.COEF,C);
const num=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>0?n:null;};
const norm=a=>{const s=a.reduce((x,y)=>x+y,0);return a.map(x=>x/s);};
// レースごとに 候補の買い目(組, オッズ, 各種指標, 当たり, 払戻) を作る
const R=[];
for(const r of races){ if(!r.result.rt3.length||!r.odds||!r.odds.final) continue;
  const o=M.predict(r); if(!o.hasMarket) continue;
  const [a,b,c,p3]=r.result.rt3[0],p2=r.result.rtw[0][2];
  const rd=o.riders, n=rd.length, idx={}; rd.forEach((x,i)=>idx[x.carNo]=i);
  const mo=norm(rd.map(x=>x.modelP)), wp=rd.map(x=>x.winP);
  const harv=(p,i,j)=>{const q2=norm(p.map(x=>Math.pow(x,C.lam2)));return p[i]*q2[j]/(1-q2[i]);};
  // 市場の確率
  const ex=o.exacta.filter(x=>x.odds), S2=ex.reduce((s,x)=>s+1/x.odds,0);
  const tr=o.trifecta.filter(x=>x.odds), S3=tr.reduce((s,x)=>s+1/x.odds,0);
  const syn={}; tr.forEach(x=>{const kk=x.combo[0]+"-"+x.combo[1];syn[kk]=(syn[kk]||0)+(1/x.odds)/S3;});
  const tns=rd.map(x=>x.tnsOdds);
  const jd=A.judge(o).k;
  const exR=ex.map(x=>{const i=idx[x.combo[0]],j=idx[x.combo[1]];const qm=(1/x.odds)/S2;
    return {t:"ex",odds:x.odds,qm,pmod:harv(mo,i,j),pwin:harv(wp,i,j),syn:syn[x.combo.join("-")]||0,p:x.p,
      favRank:o.ranked.findIndex(y=>y.carNo===x.combo[0]),hit:x.combo[0]===a&&x.combo[1]===b,pay:p2,mRank:0};});
  exR.sort((x,y)=>x.odds-y.odds).forEach((x,i)=>x.mRank=i+1);
  const trR=tr.map(x=>{const qm=(1/x.odds)/S3;return {t:"tr",odds:x.odds,qm,p:x.p,hit:x.combo[0]===a&&x.combo[1]===b&&x.combo[2]===c,pay:p3};});
  trR.sort((x,y)=>x.odds-y.odds).forEach((x,i)=>x.mRank=i+1);
  R.push({date:r.date,place:r.placeName,jd,ex:exR,tr:trR,favOdds:Math.min(...tns.filter(Boolean)),n});
}
// 候補の買い方 (前もって決めた範囲だけ)
const S={};
const bands=[[1,5],[5,10],[10,20],[20,50],[50,1e9]];
for(const [lo,hi] of bands){
  S[`2単 オッズ${lo}-${hi===1e9?"":hi}倍 全部`]=(r)=>r.ex.filter(x=>x.odds>=lo&&x.odds<hi);
  for(const t of [1.2,1.5,2]){
    S[`2単 ${lo}-${hi===1e9?"":hi}倍 自分の予想/人気≥${t}`]=(r)=>r.ex.filter(x=>x.odds>=lo&&x.odds<hi&&x.pmod/x.qm>=t);
    S[`2単 ${lo}-${hi===1e9?"":hi}倍 3連単から見た確率/2連単≥${t}`]=(r)=>r.ex.filter(x=>x.odds>=lo&&x.odds<hi&&x.syn/x.qm>=t);
  }
}
for(const t of [1.1,1.2,1.3]) S[`2単 3連単合成/2連単≥${t} (全オッズ)`]=(r)=>r.ex.filter(x=>x.syn/x.qm>=t);
for(const k of [1,2,3,5]) { S[`2単 1〜${k}番人気`]=(r)=>r.ex.filter(x=>x.mRank<=k); S[`3単 1〜${k}番人気`]=(r)=>r.tr.filter(x=>x.mRank<=k); }
S["2単 1番人気 (狙い目のみ)"]=(r)=>r.jd==="buy"?r.ex.filter(x=>x.mRank===1):[];
S["2単 1〜3番人気 (狙い目のみ)"]=(r)=>r.jd==="buy"?r.ex.filter(x=>x.mRank<=3):[];
S["3単 1〜3番人気 (狙い目のみ)"]=(r)=>r.jd==="buy"?r.tr.filter(x=>x.mRank<=3):[];
S["2単 1番人気 本命単勝1.5倍以下"]=(r)=>r.favOdds<=1.5?r.ex.filter(x=>x.mRank===1):[];
S["2単 1番人気 本命単勝1.5〜3倍"]=(r)=>r.favOdds>1.5&&r.favOdds<=3?r.ex.filter(x=>x.mRank===1):[];
S["3単 1番人気 本命単勝1.5倍以下"]=(r)=>r.favOdds<=1.5?r.tr.filter(x=>x.mRank===1):[];
for(const t of [1.3,1.6,2]) S[`3単 的中率(較正)×オッズ≥${t}`]=(r)=>r.tr.filter(x=>x.p*x.odds>=t);
for(const t of [1.1,1.3]) S[`2単 的中率(較正)×オッズ≥${t}`]=(r)=>r.ex.filter(x=>x.p*x.odds>=t);
for(const pl of ["浜松","川口","伊勢崎","飯塚","山陽"]) S[`2単 1〜3番人気 ${pl}だけ`]=(r)=>r.place===pl?r.ex.filter(x=>x.mRank<=3):[];
function ev(f,rs){let n=0,c=0,ret=0,h=0,races=0;const per=[];for(const r of rs){const bs=f(r);if(!bs.length)continue;races++;let cc=0,rr=0;for(const x of bs){c+=100;cc+=100;n++;if(x.hit){ret+=x.pay;rr+=x.pay;h++;}}per.push([cc,rr]);}return {n,races,roi:c?ret/c:0,h,per};}
// ブートストラップ (レース単位) で 90%区間
function ci(per){if(per.length<5)return [0,0];const B=1000,v=[];for(let b=0;b<B;b++){let c=0,r=0;for(let i=0;i<per.length;i++){const q=per[Math.floor(Math.random()*per.length)];c+=q[0];r+=q[1];}v.push(r/c);}v.sort((x,y)=>x-y);return [v[50],v[949]];}
const A1=R.filter(r=>r.date<CUT),B1=R.filter(r=>r.date>=CUT);
console.log(`前期 ${A1.length}R / 後期 ${B1.length}R、候補 ${Object.keys(S).length}通り`);
const res=Object.entries(S).map(([name,f])=>({name,a:ev(f,A1),b:ev(f,B1)})).filter(x=>x.a.n>=60);
res.sort((x,y)=>y.a.roi-x.a.roi);
const pct=x=>(x*100).toFixed(0)+"%";
console.log("\n前期の上位10 (ここで選ぶ) → 後期で確かめる");
for(const x of res.slice(0,10)){const c=ci(x.b.per);console.log(`${x.name.padEnd(34)} 前期 ${pct(x.a.roi).padStart(5)} (${x.a.n}点) → 後期 ${pct(x.b.roi).padStart(5)} (${x.b.n}点, 90%区間 ${pct(c[0])}〜${pct(c[1])})`);}
console.log("\n参考: 全候補の後期 平均", pct(res.reduce((s,x)=>s+x.b.roi,0)/res.length), " 後期で100%超え:", res.filter(x=>x.b.roi>1&&x.b.n>=60).map(x=>`${x.name} ${pct(x.b.roi)}(前期${pct(x.a.roi)})`).join(" / ")||"なし");
console.log("前期・後期とも100%超え:", res.filter(x=>x.a.roi>1&&x.b.roi>1).map(x=>x.name).join(" / ")||"なし");
console.log("\n=== 2連単: 3連単から見た確率 ÷ 2連単の確率 の大きさ別 回収率 (前期 / 後期) ===");
const bins=[[0,0.8],[0.8,0.9],[0.9,1.0],[1.0,1.1],[1.1,1.2],[1.2,1.3],[1.3,1.5],[1.5,99]];
for(const [ob,oh,lab] of [[1,10,"10倍未満"],[10,50,"10〜50倍"],[50,1e9,"50倍以上"]]){
 console.log(lab);
 for(const [lo,hi] of bins){const f=r=>r.ex.filter(x=>x.odds>=ob&&x.odds<oh&&x.syn/x.qm>=lo&&x.syn/x.qm<hi);const a=ev(f,A1),b=ev(f,B1);
  console.log(`  ${lo.toFixed(1)}〜${hi===99?"":hi.toFixed(1)}`.padEnd(12),`前期 ${pct(a.roi).padStart(5)} (${a.n}点)`.padEnd(22),`後期 ${pct(b.roi).padStart(5)} (${b.n}点)`);}
}
console.log("\n=== 絞り込み (前もって決めた4通り) ===");
const S2={
 "①50倍未満・比1.1以上":r=>r.ex.filter(x=>x.odds<50&&x.syn/x.qm>=1.1),
 "②①＋狙い目レースのみ":r=>r.jd==="buy"?r.ex.filter(x=>x.odds<50&&x.syn/x.qm>=1.1):[],
 "③①＋自分の予想が人気以上":r=>r.ex.filter(x=>x.odds<50&&x.syn/x.qm>=1.1&&x.pmod>=x.qm),
 "④50倍未満・比1.2以上":r=>r.ex.filter(x=>x.odds<50&&x.syn/x.qm>=1.2),
};
for(const [nm,f] of Object.entries(S2)){const a=ev(f,A1),b=ev(f,B1),all=ev(f,R),c=ci(all.per),ca=ci(a.per),cb=ci(b.per);
 console.log(nm.padEnd(22),`前期 ${pct(a.roi)} (${a.n}点/${a.races}R)`,` 後期 ${pct(b.roi)} (${b.n}点/${b.races}R)`,` 全体 ${pct(all.roi)} 90%区間 ${pct(c[0])}〜${pct(c[1])}`, ` 1レースあたり ${(all.n/all.races).toFixed(1)}点 的中率(1点) ${(all.h/all.n*100).toFixed(1)}%`);}
