// 買い方ごとの的中率・回収率を、前半/後半の期間で別々に確かめる
//   node tests/strategies.js <histDir>
"use strict";
const M = require("../web/model.js");
const A = require("../web/advisor.js");
const { loadRaces } = require("./backtest.js");
const { races } = loadRaces(process.argv[2]);
const rs = races.filter((r) => r.odds && r.odds.final && r.result.rt3.length && r.program.players.filter((p) => !p.absent).length >= 3);
const half = Math.floor(rs.length / 2);

const S = {
  "2連単 本命1点": (o) => o.exacta.slice(0, 1).map((x) => [x, 100]),
  "2連単 上位3点": (o) => o.exacta.slice(0, 3).map((x) => [x, 100]),
  "2連単 上位5点": (o) => o.exacta.slice(0, 5).map((x) => [x, 100]),
  "3連単 上位5点": (o) => o.trifecta.slice(0, 5).map((x) => [x, 100]),
  "3連単 上位10点": (o) => o.trifecta.slice(0, 10).map((x) => [x, 100]),
  "3連単 上位20点": (o) => o.trifecta.slice(0, 20).map((x) => [x, 100]),
  "堅いレースだけ 2連単上位3点": (o) => (o.ranked[0].winP >= 0.5 ? o.exacta.slice(0, 3).map((x) => [x, 100]) : []),
  "堅いレースだけ 3連単上位10点": (o) => (o.ranked[0].winP >= 0.5 ? o.trifecta.slice(0, 10).map((x) => [x, 100]) : []),
  "混戦だけ 2連単上位5点": (o) => (o.ranked[0].winP < 0.3 ? o.exacta.slice(0, 5).map((x) => [x, 100]) : []),
  "2連単 5〜20倍 上位3点": (o) => o.exacta.filter((x) => x.odds >= 5 && x.odds < 20).slice(0, 3).map((x) => [x, 100]),
  "3連単 10〜50倍 上位5点": (o) => o.trifecta.filter((x) => x.odds >= 10 && x.odds < 50).slice(0, 5).map((x) => [x, 100]),
  "3連単 期待値0.9以上": (o) => o.trifecta.filter((x) => x.ev >= 0.9 && x.p >= 0.01).map((x) => [x, 100]),
  "2連単 期待値0.9以上": (o) => o.exacta.filter((x) => x.ev >= 0.9 && x.p >= 0.03).map((x) => [x, 100]),
  "負けない 2連単3000円": (o) => { const s = A.safeBets(o.exacta, 3000, "p", 1.1); return s ? s.bets.map((b) => [b, b.amount]) : []; },
  "負けない 3連単3000円": (o) => { const s = A.safeBets(o.trifecta, 3000, "p", 1.1); return s ? s.bets.map((b) => [b, b.amount]) : []; },
};

const res = {};
rs.forEach((r, idx) => {
  const o = M.predict(r, {});
  const [a, b, c, pay3] = r.result.rt3[0], pay2 = r.result.rtw[0][2];
  for (const [name, f] of Object.entries(S)) {
    const bets = f(o);
    const t = (res[name] ||= [{ races: 0, cost: 0, ret: 0, hit: 0 }, { races: 0, cost: 0, ret: 0, hit: 0 }])[idx < half ? 0 : 1];
    if (!bets.length) continue;
    t.races++;
    let got = 0;
    for (const [x, amt] of bets) {
      t.cost += amt;
      const hit = x.combo.length === 2 ? x.combo[0] === a && x.combo[1] === b : x.combo[0] === a && x.combo[1] === b && x.combo[2] === c;
      if (hit) got += (amt / 100) * (x.combo.length === 2 ? pay2 : pay3);
    }
    t.ret += got; if (got) t.hit++;
  }
});
console.log(`${rs.length}レース  前半 ${rs[0].date}〜 / 後半 ${rs[half].date}〜${rs[rs.length - 1].date}\n`);
console.log("買い方".padEnd(24), "前半: 買ったR 的中率 回収率 | 後半: 買ったR 的中率 回収率 | 全体回収率");
for (const [name, [x, y]] of Object.entries(res)) {
  const f = (t) => `${String(t.races).padStart(4)} ${(t.hit / (t.races || 1) * 100).toFixed(0).padStart(3)}% ${(t.ret / (t.cost || 1) * 100).toFixed(0).padStart(4)}%`;
  console.log(name.padEnd(24), f(x), "|", f(y), "|", ((x.ret + y.ret) / ((x.cost + y.cost) || 1) * 100).toFixed(0).padStart(4) + "%");
}
