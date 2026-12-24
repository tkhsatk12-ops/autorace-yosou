"use strict";
// スタート予想: 1周目の順位を Plackett-Luce で学習
const fs = require("fs"), path = require("path");
const M = require("../web/model.js");
// node tests/startfit.js <laps.json> <データdir>... [段数=3] [--all]
const [LAPS, ...ARGS] = process.argv.slice(2);
const DIRS = ARGS.filter((a) => !/^(\d+|--all)$/.test(a));
const OPT = ARGS.filter((a) => /^(\d+|--all)$/.test(a));
const L = JSON.parse(fs.readFileSync(LAPS));
const FE = M.START_FEATS || ["hcm", "st", "pSt", "blk10", "blk20", "slot", "stFront", "trial", "inn", "outc"];

function feats(race) {
  const wet = M.isWet(race.situationCode);
  const ps = race.program.players.filter((p) => !p.absent);
  const rows = M.addStructure(ps, ps.map((p) => M.features(p, race.program, wet, 3100)), wet);
  return { ps, X: M.startX(ps.map((p, i) => ({ handicap: p.handicap, x: rows[i].x, f: rows[i].f }))).map((x) => FE.map((k) => x[k])) };
}

const data = [];
for (const [k, v] of Object.entries(L)) {
  if (!v.laps || !v.laps[1]) continue;
  const [d, pk, n] = k.split("|");
  let f = null;
  for (const root of DIRS) {
    const p = path.join(root, d, pk, n + ".json");
    if (fs.existsSync(p)) { f = p; break; }
  }
  if (!f) continue;
  const race = JSON.parse(fs.readFileSync(f));
  const ab = new Set(((race.result || {}).absent || []).map((x) => Number(x.carNo ?? x)));
  race.program.players.forEach((p) => { if (ab.has(p.carNo)) p.absent = "K"; });
  const { ps, X } = feats(race);
  const ord = v.laps[1].map((c) => ps.findIndex((p) => p.carNo === c)).filter((i) => i >= 0);
  if (ord.length < ps.length - 1) continue;
  data.push({ d, X, ord });
}
data.sort((a, b) => a.d.localeCompare(b.d));
const cut = Math.floor(data.length * 0.75), tr = data.slice(0, cut), te = data.slice(cut);
console.log("races", data.length, "train", tr.length, "test", te.length, te.length ? te[0].d + "〜" : "");

function ll(ds, b, stages) {
  let s = 0; const g = b.map(() => 0);
  for (const r of ds) {
    const u = r.X.map((x) => x.reduce((a, v, j) => a + v * b[j], 0));
    let rem = r.X.map((_, i) => i);
    for (let t = 0; t < Math.min(stages, r.ord.length); t++) {
      const w = r.ord[t]; const m = Math.max(...rem.map((i) => u[i]));
      let Z = 0; const e = rem.map((i) => { const z = Math.exp(u[i] - m); Z += z; return z; });
      s += u[w] - m - Math.log(Z);
      for (let j = 0; j < b.length; j++) { let ex = 0; rem.forEach((i, q) => (ex += (e[q] / Z) * r.X[i][j])); g[j] += r.X[w][j] - ex; }
      rem = rem.filter((i) => i !== w);
    }
  }
  return { s, g };
}
function fit(ds, stages) {
  const b = FE.map(() => 0), m = b.map(() => 0), v = b.map(() => 0);
  for (let it = 1; it <= 500; it++) {
    const { g } = ll(ds, b, stages);
    for (let j = 0; j < b.length; j++) {
      const gj = -g[j] / ds.length + 0.001 * b[j];
      m[j] = 0.9 * m[j] + 0.1 * gj; v[j] = 0.999 * v[j] + 0.001 * gj * gj;
      b[j] -= (0.05 * (m[j] / (1 - 0.9 ** it))) / (Math.sqrt(v[j] / (1 - 0.999 ** it)) + 1e-8);
    }
  }
  return b;
}
function evalSet(ds, score) {
  let lead = 0, top2 = 0, n = 0, sp = 0, t3 = 0;
  for (const r of ds) {
    const s = score(r);
    const pred = r.X.map((_, i) => i).sort((a, c) => s[c] - s[a]);
    n++; lead += pred[0] === r.ord[0]; top2 += pred.slice(0, 2).includes(r.ord[0]) ? 1 : 0;
    t3 += pred.slice(0, 3).filter((i) => r.ord.slice(0, 3).includes(i)).length / 3;
    const rk = {}; r.ord.forEach((i, q) => (rk[i] = q));
    let d2 = 0, nn = 0; pred.forEach((i, q) => { if (rk[i] != null) { d2 += (q - rk[i]) ** 2; nn++; } });
    sp += 1 - (6 * d2) / (nn * (nn * nn - 1));
  }
  return `先頭的中 ${((lead / n) * 100).toFixed(1)}%  先頭が予想2位以内 ${((top2 / n) * 100).toFixed(1)}%  上位3人の一致 ${((t3 / n) * 100).toFixed(0)}%  順位相関 ${(sp / n).toFixed(3)}`;
}
const ST = +(OPT.find((a) => /^\d+$/.test(a)) || 3);
const b = fit(tr, ST);
console.log("係数", Object.fromEntries(FE.map((f, j) => [f, +b[j].toFixed(3)])));
const iH = FE.indexOf("hcm"), iS = FE.indexOf("slot");
console.log("ハンデ順(基準):", evalSet(te, (r) => r.X.map((x) => x[iH] * 10 + x[iS] * 0.1)));
console.log("モデル       :", evalSet(te, (r) => r.X.map((x) => x.reduce((a, v, j) => a + v * b[j], 0))));
if (OPT.includes("--all")) {
  const ba = fit(data, ST);
  console.log("全期間", JSON.stringify(Object.fromEntries(FE.map((f, j) => [f, +ba[j].toFixed(3)]))));
}
