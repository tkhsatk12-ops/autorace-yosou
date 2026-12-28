// 過去レースから予想モデルの係数を学習する
//   node tests/fit.js <histDir> [--write]
// 期間を 学習(古い60%) / 検証(次の20%) / テスト(直近20%) に分け、
//   1) 検証の成績が上がる特徴量だけを1つずつ採用 (前向き選択)
//   2) 2着・3着の補正 lam2, lam3 を学習
//   3) テスト期間で最終確認
//   4) --write なら全期間で学習し直して web/coef.js に書く
"use strict";
const fs = require("fs");
const path = require("path");
const M = require("../web/model.js");
const { loadRaces } = require("./backtest.js");

const CANDS = ["trial", "trialGap", "trialLead", "hc", "pred", "trialUp", "raceT", "best90", "recent", "r2_10", "r3_10",
  "r1", "r2", "r3", "cond", "apt", "st", "rank", "dev", "mark", "age", "win90",
  "blk10", "blk20", "slot", "stFront", "nLine", "free", "outBehindIn", "pSt", "pCatch", "pWet", "catchBlk"];

function prep(races) {
  const out = [];
  for (const r of races) {
    if (!r.result.rt3.length) continue;
    const wet = M.isWet(r.situationCode);
    const players = r.program.players.filter((p) => !p.absent);
    const rows = M.addStructure(players, players.map((p) => M.features(p, r.program, wet, 3100)), wet);
    const Z = M.standardize(rows, CANDS);
    const mlp = M.marketLogP(players, r.odds);
    Z.forEach((z, i) => (z.mkt = mlp ? mlp[i] : null));
    const idx = (n) => players.findIndex((p) => p.carNo === n);
    const [a, b, c, pay3] = r.result.rt3[0];
    if (idx(a) < 0 || idx(b) < 0 || idx(c) < 0) continue;
    out.push({ Z, hasMkt: !!mlp, o: [idx(a), idx(b), idx(c)], date: r.date, pay3, pay2: r.result.rtw[0]?.[2], race: r });
  }
  return out;
}

const util = (d, feats, beta) => d.Z.map((z) => feats.reduce((s, f, k) => s + beta[k] * z[f], 0));
const lse = (u, skip) => { let m = -Infinity; u.forEach((x, i) => { if (!skip.includes(i) && x > m) m = x; }); let s = 0; u.forEach((x, i) => { if (!skip.includes(i)) s += Math.exp(x - m); }); return m + Math.log(s); };

function llWin(data, feats, beta) {
  let s = 0;
  for (const d of data) { const u = util(d, feats, beta); s += u[d.o[0]] - lse(u, []); }
  return s / data.length;
}

function fit(data, feats, l2 = 0.02, iters = 300) {
  const K = feats.length, beta = new Array(K).fill(0), m = new Array(K).fill(0), v = new Array(K).fill(0);
  for (let it = 1; it <= iters; it++) {
    const g = new Array(K).fill(0);
    for (const d of data) {
      const u = util(d, feats, beta), L = lse(u, []);
      d.Z.forEach((z, i) => { const p = Math.exp(u[i] - L), y = i === d.o[0] ? 1 : 0; feats.forEach((f, k) => (g[k] += (y - p) * z[f])); });
    }
    for (let k = 0; k < K; k++) {
      const gk = g[k] / data.length - l2 * beta[k];
      m[k] = 0.9 * m[k] + 0.1 * gk; v[k] = 0.999 * v[k] + 0.001 * gk * gk;
      beta[k] += 0.05 * (m[k] / (1 - 0.9 ** it)) / (Math.sqrt(v[k] / (1 - 0.999 ** it)) + 1e-8);
    }
  }
  return beta;
}

function forward(train, valid, base) {
  let feats = base.slice(), beta = fit(train, feats), best = feats.length ? llWin(valid, feats, beta) : llWin(valid, [], []);
  const log = [];
  for (;;) {
    let pick = null;
    for (const f of CANDS) {
      if (feats.includes(f)) continue;
      const fs2 = [...feats, f], b = fit(train, fs2, 0.02, 150), s = llWin(valid, fs2, b);
      if (s > best + 0.002 && (!pick || s > pick.s)) pick = { f, s };
    }
    if (!pick) break;
    feats.push(pick.f); best = pick.s; log.push(`+${pick.f} → 検証 ${best.toFixed(4)}`);
  }
  return { feats, log };
}

// 2着・3着: Harville(p^lam) の尤度で lam を探す
function fitLam(data, feats, beta) {
  const P = data.map((d) => { const u = util(d, feats, beta), L = lse(u, []); return u.map((x) => Math.exp(x - L)); });
  const ll = (lam, pos) => {
    let s = 0;
    data.forEach((d, n) => {
      const q = P[n].map((p) => Math.pow(p, lam)), skip = d.o.slice(0, pos);
      const tot = q.reduce((a, b, i) => a + (skip.includes(i) ? 0 : b), 0);
      s += Math.log(q[d.o[pos]] / tot);
    });
    return s / data.length;
  };
  const grid = []; for (let l = 0.3; l <= 1.31; l += 0.05) grid.push(+l.toFixed(2));
  const best = (pos) => grid.reduce((a, l) => (ll(l, pos) > ll(a, pos) ? l : a), grid[0]);
  return { lam2: best(1), lam3: best(2) };
}

function report(name, data, feats, beta, lam) {
  const coef = { beta: Object.fromEntries(feats.map((f, k) => [f, beta[k]])) };
  // 3連単の尤度と上位10点的中
  let llT = 0, top1 = 0, t10 = 0, ex3 = 0;
  for (const d of data) {
    const u = util(d, feats, beta), L = lse(u, []), p = u.map((x) => Math.exp(x - L));
    const q2 = p.map((x) => x ** lam.lam2), q3 = p.map((x) => x ** lam.lam3);
    const [a, b, c] = d.o;
    const s2 = q2.reduce((t, x, i) => t + (i === a ? 0 : x), 0), s3 = q3.reduce((t, x, i) => t + (i === a || i === b ? 0 : x), 0);
    llT += Math.log(p[a] * q2[b] / s2 * q3[c] / s3);
    if (p.indexOf(Math.max(...p)) === a) top1++;
    const tri = [];
    for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) for (let k = 0; k < p.length; k++) {
      if (i === j || j === k || i === k) continue;
      const S2 = q2.reduce((t, x, z) => t + (z === i ? 0 : x), 0), S3 = q3.reduce((t, x, z) => t + (z === i || z === j ? 0 : x), 0);
      tri.push([i, j, k, p[i] * q2[j] / S2 * q3[k] / S3]);
    }
    tri.sort((x, y) => y[3] - x[3]);
    if (tri.slice(0, 10).some((t) => t[0] === a && t[1] === b && t[2] === c)) t10++;
    const exs = {}; tri.forEach((t) => (exs[t[0] + "-" + t[1]] = (exs[t[0] + "-" + t[1]] || 0) + t[3]));
    if (Object.entries(exs).sort((x, y) => y[1] - x[1]).slice(0, 3).some(([k]) => k === a + "-" + b)) ex3++;
  }
  const n = data.length;
  console.log(`${name.padEnd(12)} n=${n} 1着LL ${llWin(data, feats, beta).toFixed(4)}  3連単LL ${(llT / n).toFixed(3)}  本命勝率 ${(top1 / n * 100).toFixed(1)}%  2連単上位3点 ${(ex3 / n * 100).toFixed(1)}%  3連単上位10点 ${(t10 / n * 100).toFixed(1)}%`);
  return coef;
}

if (require.main === module) {
  const dir = process.argv[2], write = process.argv.includes("--write");
  const { races, sitCoverage } = loadRaces(dir);
  const all = prep(races);
  const n = all.length, a = Math.floor(n * 0.6), b = Math.floor(n * 0.8);
  const train = all.slice(0, a), valid = all.slice(a, b), test = all.slice(b);
  console.log(`全${n}レース (走路状態の復元 ${(sitCoverage * 100).toFixed(0)}%)  学習 ${train[0].date}〜 / 検証 ${valid[0].date}〜 / テスト ${test[0].date}〜${test[n - b - 1].date}`);

  const result = {};
  for (const mode of ["noMkt", "withMkt"]) {
    const base = mode === "withMkt" ? ["mkt"] : [];
    const tr = train.filter((d) => mode === "noMkt" || d.hasMkt), va = valid.filter((d) => mode === "noMkt" || d.hasMkt), te = test.filter((d) => mode === "noMkt" || d.hasMkt);
    console.log(`\n=== ${mode === "withMkt" ? "オッズあり" : "オッズなし"} ===`);
    if (mode === "withMkt") { const bm = fit(tr, ["mkt"]); report("人気だけ(test)", te, ["mkt"], bm, fitLam(tr, ["mkt"], bm)); }
    const sel = forward(tr, va, base);
    sel.log.forEach((l) => console.log("  " + l));
    const trva = [...tr, ...va];
    const beta = fit(trva, sel.feats), lam = fitLam(trva, sel.feats, beta);
    report("学習+検証", trva, sel.feats, beta, lam);
    report("テスト", te, sel.feats, beta, lam);
    // 全期間で学習し直し (本番用)
    const allm = all.filter((d) => mode === "noMkt" || d.hasMkt);
    const bAll = fit(allm, sel.feats), lAll = fitLam(allm, sel.feats, bAll);
    result[mode] = { beta: Object.fromEntries(sel.feats.map((f, k) => [f, +bAll[k].toFixed(4)])), lam: lAll };
    console.log("  係数", JSON.stringify(result[mode].beta), "lam", JSON.stringify(lAll));
  }
  if (write) {
    const coef = { trainedAt: new Date().toISOString().slice(0, 10), races: n, from: all[0].date, to: all[n - 1].date,
      lam2: result.withMkt.lam.lam2, lam3: result.withMkt.lam.lam3,
      withMkt: { beta: result.withMkt.beta }, noMkt: { beta: result.noMkt.beta } };
    const js = `// tests/fit.js が過去レースから自動生成した係数 (${coef.from}〜${coef.to}, ${n}レース)\n(function (root) {\n  const COEF = ${JSON.stringify(coef, null, 2)};\n  if (typeof module !== "undefined" && module.exports) module.exports = COEF;\n  else root.YOSOU_COEF = COEF;\n})(typeof window !== "undefined" ? window : globalThis);\n`;
    fs.writeFileSync(path.join(__dirname, "../web/coef.js"), js);
    console.log("\nweb/coef.js を更新しました");
  }
}

module.exports = { prep, fit, llWin, fitLam, forward, CANDS };
