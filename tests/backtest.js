// 過去レースで予想を答え合わせする
//   node tests/backtest.js <histDir> [settings.json] [--split 2026-12-08]
// 出力: 指標(JSON)。lib として require して使うこともできる。
"use strict";
const fs = require("fs");
const path = require("path");
const M = require("../web/model.js");
const A = require("../web/advisor.js");

const norm = (s) => String(s || "").replace(/[\s　]+/g, "");

function loadRaces(dir) {
  const races = [];
  for (const d of fs.readdirSync(dir)) {
    const dd = path.join(dir, d);
    if (!fs.statSync(dd).isDirectory()) continue;
    for (const v of fs.readdirSync(dd)) {
      const vd = path.join(dd, v);
      for (const f of fs.readdirSync(vd)) {
        if (!f.endsWith(".json")) continue;
        races.push(JSON.parse(fs.readFileSync(path.join(vd, f), "utf8")));
      }
    }
  }
  // 後日の出走表の「直近10走」から、各レースの走路状態と全員の着順を復元
  const look = new Map();
  for (const r of races) {
    for (const [code, list] of Object.entries(r.program.latest10 || {})) {
      for (const h of list) {
        const k = `${h.raceDate}|${norm(h.placeName)}|${h.raceNo}`;
        if (!look.has(k)) look.set(k, { sit: h.situationCode, orders: {} });
        look.get(k).orders[code] = h.order;
      }
    }
  }
  let found = 0;
  for (const r of races) {
    const L = look.get(`${r.date}|${norm(r.placeName)}|${r.raceNo}`);
    r.situationCode = L ? L.sit : r.situationCode ?? 0;
    r._sitKnown = !!L;
    if (L) found++;
    const ab = new Set((r.result.absent || []).map((x) => Number(x.carNo ?? x)));
    for (const p of r.program.players) if (ab.has(p.carNo)) p.absent = "K";
  }
  races.sort((a, b) => (a.date + String(a.raceNo).padStart(2, "0")).localeCompare(b.date + String(b.raceNo).padStart(2, "0")));
  return { races, sitCoverage: found / races.length };
}

// 1レースの評価
function evalRace(race, settings, opt) {
  const out = M.predict(race, settings);
  const res = race.result;
  if (!res.rt3.length || !res.rtw.length) return null;
  const [a, b, c, pay3] = res.rt3[0];
  const pay2 = res.rtw[0][2];
  const win = a;
  const e = { n: out.riders.length };
  const rw = out.riders.find((r) => r.carNo === win);
  if (!rw) return null;
  e.llWin = Math.log(Math.max(rw.winP, 1e-6));
  const ex = out.exacta.find((x) => x.combo[0] === a && x.combo[1] === b);
  const tr = out.trifecta.find((x) => x.combo[0] === a && x.combo[1] === b && x.combo[2] === c);
  e.llEx = Math.log(Math.max(ex ? ex.p : 0, 1e-6));
  e.llTri = Math.log(Math.max(tr ? tr.p : 0, 1e-7));
  e.top1 = out.ranked[0].carNo === win ? 1 : 0;
  e.exRank = out.exacta.findIndex((x) => x.combo[0] === a && x.combo[1] === b) + 1;
  e.triRank = out.trifecta.findIndex((x) => x.combo[0] === a && x.combo[1] === b && x.combo[2] === c) + 1;
  // 回収: 上位N点を100円ずつ
  const N2 = opt.n2 || 3, N3 = opt.n3 || 10;
  e.cost2 = N2 * 100; e.ret2 = e.exRank && e.exRank <= N2 ? pay2 : 0;
  e.cost3 = N3 * 100; e.ret3 = e.triRank && e.triRank <= N3 ? pay3 : 0;
  // 期待値で選ぶ (EV>=th かつ p>=minp) 100円ずつ
  if (out.hasMarket) {
    const th = opt.evTh || 1.2;
    const pick2 = out.exacta.filter((x) => x.ev !== null && x.ev >= th && x.p >= 0.02);
    const pick3 = out.trifecta.filter((x) => x.ev !== null && x.ev >= th && x.p >= 0.005);
    e.evCost2 = pick2.length * 100;
    e.evRet2 = pick2.some((x) => x.combo[0] === a && x.combo[1] === b) ? pay2 : 0;
    e.evCost3 = pick3.length * 100;
    e.evRet3 = pick3.some((x) => x.combo[0] === a && x.combo[1] === b && x.combo[2] === c) ? pay3 : 0;
    // 負けない買い方 3連単 3000円 的中率重視
    const s3 = A.safeBets(out.trifecta, 3000, "p", 1.1);
    e.safeCost = s3 ? s3.total : 0;
    const hit = s3 && s3.bets.find((x) => x.combo[0] === a && x.combo[1] === b && x.combo[2] === c);
    e.safeRet = hit ? Math.floor(hit.amount / 100 * pay3) : 0;
    e.safeHitP = s3 ? s3.hitP : 0;
  }
  return e;
}

function evaluate(races, settings, opt = {}) {
  const agg = { races: 0, llWin: 0, llEx: 0, llTri: 0, top1: 0, ex1: 0, ex3: 0, tri10: 0,
    cost2: 0, ret2: 0, cost3: 0, ret3: 0, evCost2: 0, evRet2: 0, evCost3: 0, evRet3: 0, safeCost: 0, safeRet: 0, safeBet: 0, safeHit: 0, safeHitP: 0 };
  for (const r of races) {
    const e = evalRace(r, settings, opt);
    if (!e) continue;
    agg.races++;
    agg.llWin += e.llWin; agg.llEx += e.llEx; agg.llTri += e.llTri; agg.top1 += e.top1;
    agg.ex1 += e.exRank === 1; agg.ex3 += e.exRank > 0 && e.exRank <= 3; agg.tri10 += e.triRank > 0 && e.triRank <= 10;
    for (const k of ["cost2", "ret2", "cost3", "ret3", "evCost2", "evRet2", "evCost3", "evRet3", "safeCost", "safeRet"]) agg[k] += e[k] || 0;
    if (e.safeCost) { agg.safeBet++; agg.safeHit += e.safeRet > 0; agg.safeHitP += e.safeHitP; }
  }
  const n = agg.races || 1;
  return {
    races: agg.races,
    llWin: +(agg.llWin / n).toFixed(4), llEx: +(agg.llEx / n).toFixed(4), llTri: +(agg.llTri / n).toFixed(4),
    top1: +(agg.top1 / n).toFixed(3), ex1: +(agg.ex1 / n).toFixed(3), ex3: +(agg.ex3 / n).toFixed(3), tri10: +(agg.tri10 / n).toFixed(3),
    roi2top: +(agg.ret2 / (agg.cost2 || 1)).toFixed(3), roi3top: +(agg.ret3 / (agg.cost3 || 1)).toFixed(3),
    roiEv2: +(agg.evRet2 / (agg.evCost2 || 1)).toFixed(3), evBets2: agg.evCost2 / 100,
    roiEv3: +(agg.evRet3 / (agg.evCost3 || 1)).toFixed(3), evBets3: agg.evCost3 / 100,
    safeRaces: agg.safeBet, safeHit: +(agg.safeHit / (agg.safeBet || 1)).toFixed(3), safeHitPred: +(agg.safeHitP / (agg.safeBet || 1)).toFixed(3),
    roiSafe: +(agg.safeRet / (agg.safeCost || 1)).toFixed(3),
  };
}

module.exports = { loadRaces, evaluate, evalRace };

if (require.main === module) {
  const dir = process.argv[2];
  const st = process.argv[3] && !process.argv[3].startsWith("--") ? JSON.parse(fs.readFileSync(process.argv[3], "utf8")) : {};
  const { races, sitCoverage } = loadRaces(dir);
  console.log("races", races.length, "走路状態の復元率", sitCoverage.toFixed(3));
  console.log(JSON.stringify(evaluate(races, st), null, 1));
}
