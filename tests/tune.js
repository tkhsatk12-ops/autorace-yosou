// パラメータを過去データで調整する (座標降下法)
//   node tests/tune.js <histDir> <splitDate> [start.json] [--fix marketMix=0]
// splitDate より前で調整し、以後で検証する。目的関数 = 2連単と3連単の対数尤度の平均。
"use strict";
const fs = require("fs");
const M = require("../web/model.js");
const { loadRaces, evaluate } = require("./backtest.js");

const dir = process.argv[2], split = process.argv[3];
const start = process.argv[4] && !process.argv[4].startsWith("--") ? JSON.parse(fs.readFileSync(process.argv[4], "utf8")) : {};
const fixes = {};
process.argv.slice(4).filter((a) => a.startsWith("--fix")).forEach((a, i, arr) => {});
for (let i = 0; i < process.argv.length; i++) if (process.argv[i] === "--fix") {
  const [k, v] = process.argv[i + 1].split("="); fixes[k] = Number(v);
}

const { races } = loadRaces(dir);
const train = races.filter((r) => r.date < split), test = races.filter((r) => r.date >= split);
console.error(`train ${train.length} / test ${test.length}`);

const S = JSON.parse(JSON.stringify(Object.assign({}, M.DEFAULT_SETTINGS, start)));
S.w = Object.assign({}, M.DEFAULT_SETTINGS.w, start.w || {});
Object.assign(S, fixes);

const params = [
  ...Object.keys(S.w).map((k) => ({ get: () => S.w[k], set: (v) => (S.w[k] = v), name: "w." + k, min: 0, max: 80, step: 8 })),
  { name: "sharpness", min: 10, max: 300, step: 15 },
  { name: "marketMix", min: 0, max: 100, step: 10 },
  { name: "lam2", min: 0.4, max: 1.3, step: 0.1 },
  { name: "lam3", min: 0.3, max: 1.3, step: 0.1 },
].filter((p) => !(p.name in fixes)).map((p) => p.get ? p : { ...p, get: () => S[p.name], set: (v) => (S[p.name] = v) });

const score = (rs) => { const e = evaluate(rs, S); return { obj: (e.llEx + e.llTri) / 2, e }; };
let best = score(train).obj;
console.error("start", best.toFixed(4));
for (let pass = 0; pass < 4; pass++) {
  let improved = false;
  for (const p of params) {
    for (const dir of [1, -1]) {
      let moved = true;
      while (moved) {
        moved = false;
        const old = p.get(), nv = Math.min(p.max, Math.max(p.min, +(old + dir * p.step).toFixed(3)));
        if (nv === old) break;
        p.set(nv);
        const o = score(train).obj;
        if (o > best + 1e-5) { best = o; moved = improved = true; } else p.set(old);
      }
    }
  }
  console.error(`pass ${pass} obj ${best.toFixed(4)}`, JSON.stringify({ w: S.w, sharpness: S.sharpness, marketMix: S.marketMix, lam2: S.lam2, lam3: S.lam3 }));
  params.forEach((p) => (p.step /= 2));
  if (!improved && pass > 0) break;
}
const out = { w: S.w, sharpness: S.sharpness, marketMix: S.marketMix, lam2: S.lam2, lam3: S.lam3 };
console.log(JSON.stringify({ settings: out, train: evaluate(train, S), test: evaluate(test, S) }, null, 1));
