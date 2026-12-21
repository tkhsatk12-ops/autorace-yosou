// テスト期間の成績 (このアプリ vs 人気どおり) を出し、web/validation.js を書く
//   node tests/validate.js <histDir> <testFrom> [--write]
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../web/model.js");
const { loadRaces } = require("./backtest.js");
const { races } = loadRaces(process.argv[2]);
const from = process.argv[3];
const rs = races.filter((r) => r.date >= from && r.odds && r.odds.final && r.result.rt3.length && r.program.players.filter((p) => !p.absent).length >= 3);
const t = { fav: [0, 0], ex3: [0, 0], tri10: [0, 0], c2: [0, 0], r2: [0, 0], c3: [0, 0], r3: [0, 0] };
for (const r of rs) {
  const o = M.predict(r, {});
  const [a, b, c, pay3] = r.result.rt3[0], pay2 = r.result.rtw[0][2];
  const isEx = (x) => x.combo[0] === a && x.combo[1] === b, isTri = (x) => isEx(x) && x.combo[2] === c;
  const mFav = o.riders.slice().sort((x, y) => y.marketP - x.marketP)[0];
  const mEx = o.exacta.filter((x) => x.odds).sort((x, y) => x.odds - y.odds), mTri = o.trifecta.filter((x) => x.odds).sort((x, y) => x.odds - y.odds);
  t.fav[0] += o.ranked[0].carNo === a; t.fav[1] += mFav.carNo === a;
  const e3 = [o.exacta.slice(0, 3), mEx.slice(0, 3)], t10 = [o.trifecta.slice(0, 10), mTri.slice(0, 10)];
  [0, 1].forEach((i) => {
    const h2 = e3[i].some(isEx), h3 = t10[i].some(isTri);
    t.ex3[i] += h2; t.tri10[i] += h3;
    t.c2[i] += 300; t.r2[i] += h2 ? pay2 : 0; t.c3[i] += 1000; t.r3[i] += h3 ? pay3 : 0;
  });
}
const n = rs.length, P = (x) => (x / n * 100).toFixed(0) + "%", R = (r, c) => (r / c * 100).toFixed(0) + "%";
const V = {
  period: `${rs[0].date.slice(5).replace("-", "/")}〜${rs[n - 1].date.slice(5).replace("-", "/")}`, races: n,
  rows: [
    ["本命が1着", P(t.fav[0]), P(t.fav[1])],
    ["2連単 上位3点の的中率", P(t.ex3[0]), P(t.ex3[1])],
    ["2連単 上位3点の回収率", R(t.r2[0], t.c2[0]), R(t.r2[1], t.c2[1])],
    ["3連単 上位10点の的中率", P(t.tri10[0]), P(t.tri10[1])],
    ["3連単 上位10点の回収率", R(t.r3[0], t.c3[0]), R(t.r3[1], t.c3[1])],
  ],
  notes: ["人気どおり = 単勝1番人気を本命、オッズの低い順に買った場合。",
    "車券は売上の約3割が差し引かれるため、全部の組を買うと回収率は7割前後になります。100%を安定して超える買い方は見つかっていません。",
    "検証期間のデータは学習に使っていません（それより前の期間で学習）。"],
};
console.log(JSON.stringify(V, null, 1));
if (process.argv.includes("--write")) {
  fs.writeFileSync(path.join(__dirname, "../web/validation.js"), `// tests/validate.js が生成した検証結果\nwindow.YOSOU_VALID = ${JSON.stringify(V, null, 2)};\n`);
  console.log("web/validation.js を書きました");
}
