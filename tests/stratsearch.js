// 2連単/3連単の買い方を前半で探し、後半で検証する (モデル順位で買う)
"use strict";
const M = require("../web/model.js");
const { loadRaces } = require("./backtest.js");
M.COEF.combo = null; // 順位はモデル自身の確率で
const { races } = loadRaces(process.argv[2]);
const rs = races.filter((r) => r.odds && r.odds.final && r.result.rt3.length && r.program.players.filter((p) => !p.absent).length >= 3);
const half = Math.floor(rs.length / 2);
const pre = rs.map((r) => { const o = M.predict(r, {}); const [a, b, c, p3] = r.result.rt3[0]; return { fav: o.ranked[0].winP, ex: o.exacta.slice(0, 12), tri: o.trifecta.slice(0, 40), a, b, c, p2: r.result.rtw[0][2], p3 }; });
function run(set, s) {
  let cost = 0, ret = 0, races = 0, hits = 0;
  for (const d of set) {
    if (d.fav < s.favMin || d.fav >= s.favMax) continue;
    const list = (s.type === 2 ? d.ex : d.tri).filter((x) => x.odds >= s.lo && x.odds < s.hi).slice(0, s.n);
    if (!list.length) continue;
    races++; let g = 0;
    for (const x of list) { cost += 100; const h = s.type === 2 ? x.combo[0] === d.a && x.combo[1] === d.b : x.combo[0] === d.a && x.combo[1] === d.b && x.combo[2] === d.c; if (h) g += s.type === 2 ? d.p2 : d.p3; }
    ret += g; if (g) hits++;
  }
  return { races, hit: races ? hits / races : 0, roi: cost ? ret / cost : 0, cost };
}
const A = pre.slice(0, half), B = pre.slice(half);
const cands = [];
for (const type of [2, 3]) for (const n of type === 2 ? [1, 2, 3, 4, 5] : [3, 5, 8, 10, 15]) for (const [lo, hi] of [[1, 1e9], [3, 1e9], [5, 1e9], [5, 20], [5, 50], [10, 50], [10, 100], [20, 1e9], [3, 30]])
  for (const [favMin, favMax] of [[0, 1], [0.35, 1], [0.5, 1], [0.6, 1], [0, 0.5], [0.35, 0.6]]) {
    const s = { type, n, lo, hi, favMin, favMax }, a = run(A, s);
    if (a.races < 150) continue;
    cands.push({ s, a, b: run(B, s) });
  }
cands.sort((x, y) => y.a.roi - x.a.roi);
const f = (t) => `${String(t.races).padStart(4)}R 的中${(t.hit * 100).toFixed(0).padStart(3)}% 回収${(t.roi * 100).toFixed(0).padStart(4)}%`;
const lab = (s) => `${s.type === 2 ? "2連単" : "3連単"} 上位${s.n}点 ${s.lo}〜${s.hi > 1e8 ? "" : s.hi}倍 本命勝率${s.favMin}〜${s.favMax}`;
console.log(`前半で回収率が高かった順 (前半 ${rs[0].date}〜 / 後半 ${rs[half].date}〜)`);
for (const c of cands.slice(0, 15)) console.log(lab(c.s).padEnd(40), "前半", f(c.a), "| 後半", f(c.b));
// 後半でも良かったか (前半上位15の平均)
const top = cands.slice(0, 15);
console.log(`\n前半上位15の平均: 前半回収 ${(top.reduce((s, c) => s + c.a.roi, 0) / 15 * 100).toFixed(0)}% → 後半回収 ${(top.reduce((s, c) => s + c.b.roi, 0) / 15 * 100).toFixed(0)}%`);
console.log(`全候補 ${cands.length} 通りの後半回収率の平均 ${(cands.reduce((s, c) => s + c.b.roi, 0) / cands.length * 100).toFixed(0)}%`);
