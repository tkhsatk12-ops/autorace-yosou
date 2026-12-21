// オッズ帯ごとの回収率 (全組み合わせを100円ずつ買った場合) と、モデルの期待値帯ごとの回収率
//   node tests/bias.js <histDir> [fromDate]
"use strict";
const M = require("../web/model.js");
const { loadRaces } = require("./backtest.js");
const { races } = loadRaces(process.argv[2]);
const from = process.argv[3] || "";
const BANDS = [1, 3, 5, 10, 20, 50, 100, 300, 1e9];
const band = (o) => BANDS.findIndex((b, i) => o >= b && o < BANDS[i + 1]);
const EVB = [0, 0.6, 0.8, 1.0, 1.2, 1.5, 2, 1e9];
const evb = (e) => EVB.findIndex((b, i) => e >= b && e < EVB[i + 1]);
const mk = (n) => Array.from({ length: n }, () => ({ bets: 0, ret: 0, hits: 0, p: 0 }));
const T = { rtw: { odds: mk(8), ev: mk(7) }, rt3: { odds: mk(8), ev: mk(7) } };
let n = 0;
for (const r of races) {
  if (r.date < from || !r.odds || !r.odds.final || !r.result.rt3.length) continue;
  n++;
  const out = M.predict(r, {});
  const [a, b, c, pay3] = r.result.rt3[0], pay2 = r.result.rtw[0][2];
  for (const x of out.exacta) {
    if (!x.odds) continue;
    const hit = x.combo[0] === a && x.combo[1] === b;
    for (const t of [T.rtw.odds[band(x.odds)], T.rtw.ev[evb(x.ev)]]) { t.bets++; t.p += x.p; if (hit) { t.hits++; t.ret += pay2; } }
  }
  for (const x of out.trifecta) {
    if (!x.odds) continue;
    const hit = x.combo[0] === a && x.combo[1] === b && x.combo[2] === c;
    for (const t of [T.rt3.odds[band(x.odds)], T.rt3.ev[evb(x.ev)]]) { t.bets++; t.p += x.p; if (hit) { t.hits++; t.ret += pay3; } }
  }
}
console.log(`${n}レース (確定オッズあり)`);
for (const k of ["rtw", "rt3"]) {
  console.log(`\n== ${k === "rtw" ? "2連単" : "3連単"}: オッズ帯ごと (全部買った場合)`);
  T[k].odds.forEach((t, i) => t.bets && console.log(`  ${String(BANDS[i]).padStart(4)}〜${String(BANDS[i + 1] > 1e8 ? "" : BANDS[i + 1]).padEnd(4)}倍  ${String(t.bets).padStart(6)}点  的中${String(t.hits).padStart(4)}  回収率 ${(t.ret / t.bets).toFixed(1).padStart(5)}%  予想的中 ${t.p.toFixed(1)}`));
  console.log(`== ${k === "rtw" ? "2連単" : "3連単"}: モデルの期待値帯ごと`);
  T[k].ev.forEach((t, i) => t.bets && console.log(`  EV ${EVB[i].toFixed(1)}〜${EVB[i + 1] > 1e8 ? "   " : EVB[i + 1].toFixed(1)}  ${String(t.bets).padStart(6)}点  的中${String(t.hits).padStart(4)}  回収率 ${(t.ret / t.bets).toFixed(1).padStart(5)}%  予想的中 ${t.p.toFixed(1)}`));
}
