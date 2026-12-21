// 2連単・3連単の確率 = 市場(組み合わせオッズ)^a × モデル^b を学習
//   node tests/fitcombo.js <histDir> [--write]
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../web/model.js");
const { loadRaces } = require("./backtest.js");
const { races } = loadRaces(process.argv[2]);
const save = JSON.parse(JSON.stringify(M.COEF.combo || null));
M.COEF.combo = null; // 素のモデル確率を得る
const data = [];
for (const r of races) {
  if (!r.odds || !r.odds.final || !r.result.rt3.length) continue;
  const out = M.predict(r, {});
  const [a, b, c, pay3] = r.result.rt3[0], pay2 = r.result.rtw[0][2];
  const prep = (list, hitF) => {
    const maxO = Math.max(...list.filter((x) => x.odds).map((x) => x.odds));
    return { lm: list.map((x) => Math.log(1 / (x.odds || maxO * 2))), lp: list.map((x) => Math.log(Math.max(x.p, 1e-9))), odds: list.map((x) => x.odds), hit: list.findIndex(hitF) };
  };
  data.push({ date: r.date, pay2, pay3,
    rtw: prep(out.exacta, (x) => x.combo[0] === a && x.combo[1] === b),
    rt3: prep(out.trifecta, (x) => x.combo[0] === a && x.combo[1] === b && x.combo[2] === c) });
}
const n = data.length, cut = Math.floor(n * 0.75);
const train = data.slice(0, cut), test = data.slice(cut);
const lse = (v) => { const m = Math.max(...v); return m + Math.log(v.reduce((s, t) => s + Math.exp(t - m), 0)); };
const probs = (d, a, b) => { const lm = d.lm, L = lse(lm), u = lm.map((x, i) => a * (x - L) + b * d.lp[i]), U = lse(u); return u.map((x) => Math.exp(x - U)); };
const ll = (set, k, a, b) => set.reduce((s, d) => s + (d[k].hit >= 0 ? Math.log(Math.max(probs(d[k], a, b)[d[k].hit], 1e-9)) : 0), 0) / set.length;
function roi(set, k, a, b, th) {
  let cost = 0, ret = 0, hits = 0;
  for (const d of set) {
    const p = probs(d[k], a, b);
    p.forEach((q, i) => { const o = d[k].odds[i]; if (o && q * o >= th && q >= (k === "rtw" ? 0.02 : 0.005)) { cost += 100; if (i === d[k].hit) { ret += (k === "rtw" ? d.pay2 : d.pay3); hits++; } } });
  }
  return { bets: cost / 100, hits, roi: cost ? +(ret / cost).toFixed(3) : null };
}
console.log(`${n}レース  学習 ${train.length} (${train[0].date}〜) / テスト ${test.length} (${test[0].date}〜)`);
const res = {};
for (const k of ["rtw", "rt3"]) {
  let best = null;
  for (let a = 0; a <= 1.61; a += 0.1) for (let b = 0; b <= 1.21; b += 0.1) {
    const s = ll(train, k, a, b);
    if (!best || s > best.s) best = { a: +a.toFixed(2), b: +b.toFixed(2), s };
  }
  res[k] = { a: best.a, b: best.b };
  const name = k === "rtw" ? "2連単" : "3連単";
  console.log(`\n== ${name}: a(市場)=${best.a} b(モデル)=${best.b}`);
  for (const [lab, a, b] of [["モデルのみ", 0, 1], ["市場のみ", 1, 0], ["学習した混合", best.a, best.b]])
    console.log(`  ${lab.padEnd(8)} テストLL ${ll(test, k, a, b).toFixed(3)}  EV1.0以上 ${JSON.stringify(roi(test, k, a, b, 1.0))}  EV1.2以上 ${JSON.stringify(roi(test, k, a, b, 1.2))}`);
}
if (process.argv.includes("--write")) {
  const f = path.join(__dirname, "../web/coef.js");
  const coef = require(f); coef.combo = res;
  const src = fs.readFileSync(f, "utf8").replace(/const COEF = [\s\S]*?;\n  if/, `const COEF = ${JSON.stringify(coef, null, 2)};\n  if`);
  fs.writeFileSync(f, src);
  console.log("\nweb/coef.js に combo を書きました");
}
