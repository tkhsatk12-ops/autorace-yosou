// 予想モデルの自動学習し直し (GitHub Actions から1日おきに実行)
//   node tests/retrain.js <histDir> --mode light|full [--write]
//
//  light: 使う要素は今のまま固定し、重みだけ学習し直す
//  full : 使う要素の選び直しから全部やり直す (月1回)
//
//  安全装置: 直近14日を「答え合わせ用」に取っておき、それより前のデータだけで学習したモデルで採点する。
//   - 人気どおりの予想より明らかに悪い / 前回の採点より明らかに悪い / 係数がおかしい → 採用せず今のまま
//   - full で選び直した要素が、今の要素より答え合わせで良くなければ要素は今のまま
//  採用するときは全期間で学習し直して web/coef.js と web/validation.js を書く。
"use strict";
const fs = require("fs");
const path = require("path");
const M = require("../web/model.js");
const { loadRaces } = require("./backtest.js");
const F = require("./fit.js");

const dir = process.argv[2];
const mode = process.argv.includes("--mode") ? process.argv[process.argv.indexOf("--mode") + 1] : "light";
const WRITE = process.argv.includes("--write");
const WINDOW_DAYS = 14, KEEP_DAYS = 180;
const COEF_PATH = path.join(__dirname, "../web/coef.js");
const VALID_PATH = path.join(__dirname, "../web/validation.js");
const log = (...a) => console.log(...a);

const addDays = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const cur = JSON.parse(JSON.stringify(M.COEF));

// ---------- データ ----------
const { races: allRaces, sitCoverage } = loadRaces(dir);
const usable = allRaces.filter((r) => r.result.rt3.length && r.program.players.filter((p) => !p.absent).length >= 3);
const last = usable[usable.length - 1].date;
const winFrom = addDays(last, -(WINDOW_DAYS - 1)), keepFrom = addDays(last, -KEEP_DAYS);
const races = usable.filter((r) => r.date >= keepFrom);
const pre = races.filter((r) => r.date < winFrom), win = races.filter((r) => r.date >= winFrom);
log(`データ ${races[0].date}〜${last} ${races.length}レース (走路状態の復元 ${(sitCoverage * 100).toFixed(0)}%)`);
log(`学習 ${pre.length}レース / 答え合わせ ${win.length}レース (${winFrom}〜)  モード: ${mode}`);

const P = { pre: F.prep(pre), win: F.prep(win), all: F.prep(races) };
const sub = (d, mkt) => d.filter((x) => !mkt || x.hasMkt);

// ---------- 学習 ----------
function trainWin(data, featsNo, featsMk) {
  const no = sub(data, false), mk = sub(data, true);
  const bNo = F.fit(no, featsNo), bMk = F.fit(mk, featsMk);
  const lam = F.fitLam(mk, featsMk, bMk);
  return {
    noMkt: { beta: Object.fromEntries(featsNo.map((f, k) => [f, +bNo[k].toFixed(4)])) },
    withMkt: { beta: Object.fromEntries(featsMk.map((f, k) => [f, +bMk[k].toFixed(4)])) },
    lam2: lam.lam2, lam3: lam.lam3,
  };
}

// 一時的に係数を差し替えて fn を実行
function withCoef(coef, fn) {
  const saved = JSON.parse(JSON.stringify(M.COEF));
  Object.keys(M.COEF).forEach((k) => delete M.COEF[k]);
  Object.assign(M.COEF, JSON.parse(JSON.stringify(coef)));
  try { return fn(); } finally { Object.keys(M.COEF).forEach((k) => delete M.COEF[k]); Object.assign(M.COEF, saved); }
}

// 組み合わせオッズとの混ぜ方 (p ∝ 市場^a × モデル^b)。winCoef の1着モデルの上で学習
function trainCombo(rs, winCoef) {
  return withCoef({ ...winCoef, combo: null }, () => trainComboInner(rs));
}
function trainComboInner(rs) {
  const data = [];
  for (const r of rs) {
    if (!r.odds || !r.odds.final) continue;
    const o = M.predict(r, {});
    const [a, b, c] = r.result.rt3[0];
    const prep = (list, hit) => {
      const mx = Math.max(...list.filter((x) => x.odds).map((x) => x.odds));
      return { lm: list.map((x) => Math.log(1 / (x.odds || mx * 2))), lp: list.map((x) => Math.log(Math.max(x.p, 1e-9))), hit: list.findIndex(hit) };
    };
    data.push({ rtw: prep(o.exacta, (x) => x.combo[0] === a && x.combo[1] === b), rt3: prep(o.trifecta, (x) => x.combo[0] === a && x.combo[1] === b && x.combo[2] === c) });
  }
  const lse = (v) => { const m = Math.max(...v); return m + Math.log(v.reduce((s, t) => s + Math.exp(t - m), 0)); };
  const ll = (k, A, B) => data.reduce((s, d) => {
    const q = d[k]; if (q.hit < 0) return s;
    const L = lse(q.lm), u = q.lm.map((x, i) => A * (x - L) + B * q.lp[i]);
    return s + u[q.hit] - lse(u);
  }, 0);
  const res = {};
  for (const k of ["rtw", "rt3"]) {
    let best = null;
    for (let A = 0; A <= 1.61; A += 0.1) for (let B = 0; B <= 1.01; B += 0.1) { const s = ll(k, A, B); if (!best || s > best.s) best = { a: +A.toFixed(2), b: +B.toFixed(2), s }; }
    res[k] = { a: best.a, b: best.b };
  }
  return res;
}

// ---------- 採点 (答え合わせ期間) ----------
function score(coef, rs) {
  return withCoef(coef, () => scoreInner(rs));
}
function scoreInner(rs) {
  const t = { n: 0, llTri: 0, llTriMkt: 0, llEx: 0, llExMkt: 0, fav: 0, favM: 0, ex3: 0, ex3M: 0, tri10: 0, tri10M: 0, c2: 0, r2: 0, r2M: 0, c3: 0, r3: 0, r3M: 0 };
  for (const r of rs) {
    if (!r.odds || !r.odds.final) continue;
    const o = M.predict(r, {});
    const [a, b, c, pay3] = r.result.rt3[0], pay2 = r.result.rtw[0][2];
    const isEx = (x) => x.combo[0] === a && x.combo[1] === b, isTri = (x) => isEx(x) && x.combo[2] === c;
    const hitT = o.trifecta.find(isTri);
    if (!hitT || !hitT.odds) continue;
    t.n++;
    t.llTri += Math.log(Math.max(hitT.p, 1e-9));
    // 人気どおり: 組み合わせオッズの逆数を正規化した確率
    const inv = o.trifecta.filter((x) => x.odds).map((x) => 1 / x.odds), S = inv.reduce((s, x) => s + x, 0);
    t.llTriMkt += Math.log((1 / hitT.odds) / S);
    const hitE = o.exacta.find(isEx), invE = o.exacta.filter((x) => x.odds).map((x) => 1 / x.odds), SE = invE.reduce((s2, x) => s2 + x, 0);
    t.llEx += Math.log(Math.max(hitE.p, 1e-9));
    t.llExMkt += hitE.odds ? Math.log((1 / hitE.odds) / SE) : Math.log(1e-4);
    const mFav = o.riders.slice().sort((x, y) => y.marketP - x.marketP)[0];
    const mEx = o.exacta.filter((x) => x.odds).sort((x, y) => x.odds - y.odds), mTri = o.trifecta.filter((x) => x.odds).sort((x, y) => x.odds - y.odds);
    t.fav += o.ranked[0].carNo === a; t.favM += mFav.carNo === a;
    const h2 = o.exacta.slice(0, 3).some(isEx), h2M = mEx.slice(0, 3).some(isEx);
    const h3 = o.trifecta.slice(0, 10).some(isTri), h3M = mTri.slice(0, 10).some(isTri);
    t.ex3 += h2; t.ex3M += h2M; t.tri10 += h3; t.tri10M += h3M;
    t.c2 += 300; t.r2 += h2 ? pay2 : 0; t.r2M += h2M ? pay2 : 0;
    t.c3 += 1000; t.r3 += h3 ? pay3 : 0; t.r3M += h3M ? pay3 : 0;
  }
  t.llTri /= t.n; t.llTriMkt /= t.n; t.llEx /= t.n; t.llExMkt /= t.n;
  t.ll = t.llEx + t.llTri; t.llMkt = t.llExMkt + t.llTriMkt;
  return t;
}

function sane(c) {
  const all = [...Object.values(c.noMkt.beta), ...Object.values(c.withMkt.beta)];
  const mk = c.withMkt.beta.mkt;
  return all.every((x) => Number.isFinite(x) && Math.abs(x) < 3) && mk > 0.4 && mk < 1.6;
}

// ---------- 本体 ----------
let featsNo = Object.keys(cur.noMkt.beta), featsMk = Object.keys(cur.withMkt.beta);
const evalFeats = (fNo, fMk) => {
  const c = trainWin(P.pre, fNo, fMk);
  c.combo = trainCombo(pre, c);
  return { coef: c, s: score(c, win) };
};

let cand = evalFeats(featsNo, featsMk);
log(`今の要素で学習 → 答え合わせ 2連単+3連単LL ${cand.s.ll.toFixed(3)} (人気どおり ${cand.s.llMkt.toFixed(3)})`);

if (mode === "full") {
  // 学習期間の後ろ20%を選び直し用の検証に使う
  const n = P.pre.length, cut = Math.floor(n * 0.8);
  const selNo = F.forward(P.pre.slice(0, cut), P.pre.slice(cut), []).feats;
  const preMk = sub(P.pre, true), cutM = Math.floor(preMk.length * 0.8);
  const selMk = F.forward(preMk.slice(0, cutM), preMk.slice(cutM), ["mkt"]).feats;
  const alt = evalFeats(selNo, selMk);
  log(`選び直した要素: オッズなし [${selNo}] / オッズあり [${selMk}] → 答え合わせ 2連単+3連単LL ${alt.s.ll.toFixed(3)}`);
  if (alt.s.ll > cand.s.ll + 0.003 && sane(alt.coef)) {
    log("→ 選び直した要素を採用");
    featsNo = selNo; featsMk = selMk; cand = alt;
  } else log("→ 要素は今のまま");
}

// 安全装置
const prevScore = cur.windowScore;
const reasons = [];
if (!sane(cand.coef)) reasons.push("係数が範囲外");
if (cand.s.ll < cand.s.llMkt - 0.03) reasons.push(`人気どおりより悪い (${cand.s.ll.toFixed(3)} < ${cand.s.llMkt.toFixed(3)})`);
if (prevScore && prevScore.ll !== undefined && cand.s.ll - cand.s.llMkt < prevScore.ll - prevScore.llMkt - 0.05)
  reasons.push(`前回より悪い (人気との差 ${(cand.s.ll - cand.s.llMkt).toFixed(3)} < 前回 ${(prevScore.ll - prevScore.llMkt).toFixed(3)})`);
if (cand.s.n < 100) reasons.push(`答え合わせのレースが少ない (${cand.s.n})`);

const sumLine = `本命1着 ${(cand.s.fav / cand.s.n * 100).toFixed(0)}% / 2連単上位3点 的中 ${(cand.s.ex3 / cand.s.n * 100).toFixed(0)}% 回収 ${(cand.s.r2 / cand.s.c2 * 100).toFixed(0)}% (人気順 ${(cand.s.r2M / cand.s.c2 * 100).toFixed(0)}%)`;
log("答え合わせ: " + sumLine);

if (reasons.length) {
  log("採用しません: " + reasons.join(" / "));
  process.exit(0);
}

// 全期間で学習し直して書き出し
const final = trainWin(P.all, featsNo, featsMk);
final.combo = trainCombo(races, final);
const coef = {
  trainedAt: new Date().toISOString().slice(0, 10), mode, races: races.length, from: races[0].date, to: last,
  lam2: final.lam2, lam3: final.lam3, withMkt: final.withMkt, noMkt: final.noMkt, noMktAlt: cur.noMktAlt, third: cur.third, combo: final.combo,  // 場面別の重みは半年では学べないので引き継ぐ
  windowScore: { from: winFrom, n: cand.s.n, ll: +cand.s.ll.toFixed(4), llMkt: +cand.s.llMkt.toFixed(4) },
};
log("新しい係数:", JSON.stringify({ noMkt: coef.noMkt.beta, withMkt: coef.withMkt.beta, combo: coef.combo }));
const s = cand.s, Pc = (x) => (x / s.n * 100).toFixed(0) + "%", Rc = (r, c) => (r / c * 100).toFixed(0) + "%";
const V = {
  period: `${winFrom.slice(5).replace("-", "/")}〜${last.slice(5).replace("-", "/")}`, races: s.n, trainedAt: coef.trainedAt,
  rows: [
    ["本命が1着", Pc(s.fav), Pc(s.favM)],
    ["2連単 上位3点の的中率", Pc(s.ex3), Pc(s.ex3M)],
    ["2連単 上位3点の回収率", Rc(s.r2, s.c2), Rc(s.r2M, s.c2)],
    ["3連単 上位10点の的中率", Pc(s.tri10), Pc(s.tri10M)],
    ["3連単 上位10点の回収率", Rc(s.r3, s.c3), Rc(s.r3M, s.c3)],
  ],
  notes: ["人気どおり = 単勝1番人気を本命、オッズの低い順に買った場合。",
    "車券は売上の約3割が差し引かれるため、全部の組を買うと回収率は7割前後になります。100%を安定して超える買い方は見つかっていません。",
    `答え合わせの期間は学習に使っていません（それより前の${pre.length}レースで学習）。モデルは${coef.trainedAt}に${races.length}レースで学習し直しました（${mode === "full" ? "要素の選び直しあり" : "重みのみ"}）。`],
};
if (WRITE) {
  fs.writeFileSync(COEF_PATH, `// tests/retrain.js が過去レースから自動生成した係数 (${coef.from}〜${coef.to}, ${coef.races}レース)\n(function (root) {\n  const COEF = ${JSON.stringify(coef, null, 2)};\n  if (typeof module !== "undefined" && module.exports) module.exports = COEF;\n  else root.YOSOU_COEF = COEF;\n})(typeof window !== "undefined" ? window : globalThis);\n`);
  fs.writeFileSync(VALID_PATH, `// tests/retrain.js が生成した検証結果\nwindow.YOSOU_VALID = ${JSON.stringify(V, null, 2)};\n`);
  log("web/coef.js と web/validation.js を更新しました");
}
