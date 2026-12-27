// 選手ごとの点数 (web/scores.js) を毎日更新する PDCA。retrain.yml から実行
//   node tests/scores.js <histDir> [--write]
//  r[選手] = [人気以上に走る度合いの合計, 走数, 後ろの列の選手への影響の合計, 人数]
//  C: 新しい日のレースを、前日までの点数で予想して 点数なし と比べる (まだ点数に入っていないので公平)
//  A: 直近60日で点数ありが明らかに悪ければ止め、明らかに悪いと言えなくなったら戻す
//  P/D: そのあとで新しい日の結果を点数に足す
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../web/model.js");

const FILE = path.join(__dirname, "../web/scores.js");
const DAYS = 60, MIN_RACES = 500;

// 2着以内に入る確率 (Harville) と実際との差を、前の列の人数・見込みが同じ選手の平均で補正して足す
function update(st, r, winP, riders) {
  const pw = winP.map((x) => x ** 0.8), s = pw.reduce((a, b) => a + b, 0), q = pw.map((x) => x / s);
  const z = riders.map((x, a) => {
    const e = winP[a] + winP.reduce((t, p, b) => (b === a ? t : t + p * q[a] / (1 - q[b])), 0);
    const key = riders.filter((y) => y.h < x.h).length + "|" + Math.floor(e * 10), c = (st.cell[key] = st.cell[key] || [0, 0]);
    const v = (r[0] === x.no || r[1] === x.no ? 1 : 0) - e, out = v - (c[1] > 200 ? c[0] / c[1] : 0);
    c[0] += v; c[1]++;
    return out;
  });
  riders.forEach((x) => {
    const o = (st.r[x.k] = st.r[x.k] || [0, 0, 0, 0]);
    o[0] += z[riders.indexOf(x)]; o[1]++;
    riders.forEach((y, a) => { if (y.h > x.h) { o[2] += z[a]; o[3]++; } });
  });
}

function decide(log) {
  const n = log.reduce((s, x) => s + x[1], 0), sum = log.reduce((s, x) => s + x[2], 0), sq = log.reduce((s, x) => s + x[3], 0);
  if (n < MIN_RACES) return { n, on: true };
  const m = sum / n, se = Math.sqrt(Math.max(0, sq / n - m * m) / n);
  return { n, m, se, on: m + 2 * se >= 0 };
}

function runDay(st, races) {
  const L = [races[0].date, 0, 0, 0, 0, 0], done = [];
  for (const race of races) {
    const t = race.result.rt3[0];
    M.setScores(null); const a = M.predict(race, {});
    M.setScores({ ...st, on: true }); const b = M.predict(race, {});
    const find = (o) => o.trifecta.findIndex((x) => x.combo.join() === t.slice(0, 3).join());
    const i = find(a), j = find(b);
    if (!a.hasMarket || i < 0) continue;
    const d = Math.log(Math.max(b.trifecta[j].pm, 1e-9) / Math.max(a.trifecta[i].pm, 1e-9));
    L[1]++; L[2] += d; L[3] += d * d; L[4] += i < 5; L[5] += j < 5;
    const code = Object.fromEntries(race.program.players.map((p) => [p.carNo, String(p.playerCode)]));
    done.push([t, a.riders.map((x) => x.winP), a.riders.map((x) => ({ no: x.carNo, h: x.handicap, k: code[x.carNo] }))]);
  }
  M.setScores(null);
  done.forEach((x) => update(st, ...x));  // 当日の結果は、当日の全レースを採点してから足す
  L[2] = +L[2].toFixed(4); L[3] = +L[3].toFixed(4);
  return L;
}

if (require.main === module) {
  const { loadRaces } = require("./backtest.js");
  const st = JSON.parse(fs.readFileSync(FILE, "utf8").replace(/^[^=]*=\s*/, "").replace(/;\s*$/, ""));
  // shortcut: 取り込みが遅れて後から増えたレースは点数に入らない。毎週のように起きるようなら日付でなくレース単位で記録する
  const byDay = {};
  for (const r of loadRaces(process.argv[2]).races) if (r.date > st.to && r.odds && r.result.rt3[0]?.[0]) (byDay[r.date] = byDay[r.date] || []).push(r);
  for (const d of Object.keys(byDay).sort()) { st.log.push(runDay(st, byDay[d])); st.to = d; }
  st.log = st.log.slice(-DAYS);
  const j = decide(st.log), h = (k) => st.log.reduce((s, x) => s + x[k], 0);
  st.on = j.on;
  for (const o of [st.r, st.cell]) for (const k in o) o[k] = o[k].map((x) => +x.toFixed(2));
  console.log(`選手の点数 〜${st.to}: 直近${st.log.length}日 ${j.n}R 3連単5点の的中 点数なし${h(4)}回 → あり${h(5)}回` +
    (j.m === undefined ? ` (${MIN_RACES}Rたまるまで判定しない)` : ` 精度の差 ${(j.m * 1000).toFixed(1)}±${(j.se * 2000).toFixed(1)}`) + ` → ${st.on ? "使う" : "止める"}`);
  if (process.argv.includes("--write")) fs.writeFileSync(FILE, `// tests/scores.js が毎日更新する選手ごとの点数\nwindow.YOSOU_SCORES = ${JSON.stringify(st)};\n`);
}
module.exports = { update, decide, runDay };
