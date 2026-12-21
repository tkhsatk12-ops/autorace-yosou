// オートレース予想モデル (ブラウザ / Node 両用)
(function (root) {
  "use strict";

  const WET_CODES = [1, 5]; // 1:湿走路 5:斑走路
  const SITUATION = { 0: "良", 1: "湿", 2: "風", 3: "オイル", 4: "荒", 5: "斑" };

  const DEFAULT_SETTINGS = {
    w: { trial: 30, raceTime: 20, recent: 20, record: 15, start: 15, track: 15 },
    marketMix: 30,   // オッズ(人気)をどれだけ混ぜるか 0-100%
    sharpness: 55,   // 力の差をどれだけ確率に反映するか
    points2: 6,      // 2連単の表示点数
    points3: 12,     // 3連単の表示点数
    minEV: 1.0,      // 期待値の目安
    budget: 1000,    // 負けない買い方の予算(円)
  };

  const FACTORS = [
    { key: "trial", label: "試走", desc: "試走タイム＋本人の試走→競走の差、ハンデ距離込みの予想ゴールタイム" },
    { key: "raceTime", label: "競走T", desc: "同じ走路状態での最近の競走タイム（ハンデ距離込み）" },
    { key: "recent", label: "近況", desc: "直近10走の着順（新しいほど重視）" },
    { key: "record", label: "成績", desc: "2連対率・3連対率・走路別連対率・ランク" },
    { key: "start", label: "ST", desc: "平均スタートタイミング（小さいほど速い）" },
    { key: "track", label: "適性", desc: "今日の走路状態（良 / 湿・斑）が得意か。良と湿の連対率の差と、直近5走ずつの平均着順の差" },
  ];

  const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const isWet = (code) => WET_CODES.includes(Number(code));

  // ランク "S-18" → 全体順位のおおよその値 (小さいほど上位)
  function rankOrdinal(rank) {
    const m = /^([SAB])-(\d+)/.exec(rank || "");
    if (!m) return 400;
    return { S: 0, A: 48, B: 48 + 300 }[m[1]] + Number(m[2]);
  }

  function orderPoint(order, accident) {
    const o = parseInt(order, 10);
    if (accident || !Number.isFinite(o)) return 0;
    return [0, 10, 7, 5, 3, 2, 1, 0, 0][o] ?? 0;
  }

  // 1選手分の特徴量を作る
  function features(p, prog, wet, distance) {
    const code = p.playerCode;
    const hist = (prog.latest10[code] || []).filter((r) => r.raceTime);
    const st90 = prog.stats90[code] || {};
    const win = prog.win[code] || {};
    const r180 = prog.rate180[code] || {};
    const sameCond = hist.filter((r) => isWet(r.situationCode) === wet);

    // 試走→競走の差 (本人の傾向)。良走路は90日平均、湿は直近から。
    let gap = null;
    if (!wet && num(st90.goodTrackRaceAve) && num(st90.goodTrackTraialAve)) {
      gap = num(st90.goodTrackRaceAve) - num(st90.goodTrackTraialAve);
    }
    if (gap === null) {
      const gs = sameCond.map((r) => num(r.raceTime) - num(r.trialTime)).filter(Number.isFinite);
      gap = gs.length >= 2 ? mean(gs) : wet ? 0.08 : 0.07;
    }
    gap = Math.min(0.2, Math.max(-0.02, gap));

    // 最近の同条件競走タイム (100mあたり)
    let raceAvg = mean(sameCond.slice(0, 5).map((r) => num(r.raceTime)));
    if (raceAvg === null && !wet) raceAvg = num(st90.goodTrackRaceAve);
    if (raceAvg === null) raceAvg = mean(hist.slice(0, 5).map((r) => num(r.raceTime)));

    const trial = num(p.trialRunTime);
    const runDist = (distance + (p.handicap || 0)) / 100;
    const predPer100 = trial !== null ? trial + gap : raceAvg;

    // ST: 90日平均と直近10走平均
    const stRecent = mean(hist.map((r) => num(r.stTime)).filter((x) => x !== null && x < 1));
    const stAve = num(st90.stAve);
    const st = stAve !== null && stRecent !== null ? (stAve + stRecent) / 2 : stAve ?? stRecent;

    // 近況: 新しいほど重い
    const allHist = prog.latest10[code] || [];
    let wsum = 0, psum = 0;
    allHist.forEach((r, i) => {
      const w = Math.pow(0.85, i);
      wsum += w;
      psum += w * orderPoint(r.order, r.accidentName);
    });
    const recent = wsum ? psum / wsum : null;

    // 成績
    const condRate = num((wet ? r180.wetTrackOdds : r180.goodTrackOdds)?.rate2);
    const condRuns = (wet ? r180.wetTrackOdds : r180.goodTrackOdds)?.runCount || 0;
    const rate2 = num(win.rate2) ?? num(p.rate2);
    const rate3 = num(win.rate3) ?? num(p.rate3);
    // 走路適性: 良と湿の差 (走った回数が少ないほど本人の通算連対率に寄せて割り引く)
    const SHRINK = 10;
    const shrunk = (o) => {
      const r = num(o?.rate2), n = o?.runCount || 0, prior = rate2 ?? 25;
      return r === null ? prior : (r * n + prior * SHRINK) / (n + SHRINK);
    };
    const goodR = r180.goodTrackOdds, wetR = r180.wetTrackOdds;
    const rateDiff = shrunk(wetR) - shrunk(goodR);           // +なら湿が得意
    const gAve = num(prog.good5?.[code]?.aveOrder), wAve = num(prog.wet5?.[code]?.aveOrder);
    const orderDiff = gAve !== null && wAve !== null ? (gAve - wAve) * 10 * 0.5 : null; // 1着差≒10%、少数なので半分
    const wetApt = orderDiff !== null ? 0.6 * rateDiff + 0.4 * orderDiff : rateDiff;
    const track = wet ? wetApt : -wetApt;

    let record = null;
    if (rate2 !== null) {
      const cr = condRuns >= 5 && condRate !== null ? condRate : rate2;
      record = 0.4 * rate2 + 0.2 * (rate3 ?? rate2) + 0.4 * cr - 0.03 * rankOrdinal(p.rank);
    }

    return {
      trial,
      gap,
      predPer100,
      predTotal: predPer100 !== null ? predPer100 * runDist : null,
      raceAvg,
      raceTotal: raceAvg !== null ? raceAvg * runDist : null,
      st,
      recent,
      record,
      rate2,
      rate3,
      goodRate: num(goodR?.rate2), goodRuns: goodR?.runCount || 0,
      wetRate: num(wetR?.rate2), wetRuns: wetR?.runCount || 0,
      goodAve: gAve, wetAve: wAve,
      condRate,
      orders: allHist.map((r) => (r.accidentName ? "失" : r.order)).join("·"),
      raw: { trial: predPer100 !== null ? -predPer100 * runDist : null,
             raceTime: raceAvg !== null ? -raceAvg * runDist : null,
             recent, record, start: st !== null ? -st : null, track },
    };
  }

  // 各要素をレース内で標準化 (std に下限をつけて小さな差を過大評価しない)
  const STD_FLOOR = { trial: 0.25, raceTime: 0.25, recent: 1.0, record: 4.0, start: 0.02, track: 8.0 };
  function zscores(vals, key) {
    const ok = vals.filter((v) => v !== null);
    const m = mean(ok);
    const sd = Math.max(STD_FLOOR[key], Math.sqrt(mean(ok.map((v) => (v - m) ** 2)) || 0));
    return vals.map((v) => (v === null ? 0 : (v - m) / sd));
  }

  function marketProbs(players, odds) {
    if (!odds || !odds.tns) return null;
    const inv = players.map((p) => {
      const o = num(odds.tns[String(p.carNo)]);
      return o && o > 0 ? 1 / o : 0;
    });
    const s = inv.reduce((a, b) => a + b, 0);
    return s > 0 ? inv.map((x) => x / s) : null;
  }

  function normalize(a) {
    const s = a.reduce((x, y) => x + y, 0);
    return a.map((x) => x / s);
  }

  // メイン: レースデータ + 設定 → 予想
  function predict(race, settings) {
    const S = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    S.w = Object.assign({}, DEFAULT_SETTINGS.w, (settings || {}).w || {});
    const prog = race.program;
    const wet = isWet(race.situationCode);
    const distance = race.distance || 3100;
    const players = prog.players.filter((p) => !p.absent);

    const feats = players.map((p) => features(p, prog, wet, distance));
    const z = {};
    for (const f of FACTORS) z[f.key] = zscores(feats.map((x) => x.raw[f.key]), f.key);
    const wTotal = FACTORS.reduce((s, f) => s + (S.w[f.key] || 0), 0) || 1;
    const scores = players.map((_, i) =>
      FACTORS.reduce((s, f) => s + (S.w[f.key] || 0) * z[f.key][i], 0) / wTotal);

    // スコア → 勝率 (softmax)。sharpness 55 → 温度 ≒ 0.55
    const temp = 30 / Math.max(5, S.sharpness);
    const modelP = normalize(scores.map((s) => Math.exp(s / temp)));
    const mkt = marketProbs(players, race.odds);
    const mix = mkt ? S.marketMix / 100 : 0;
    const winP = mkt
      ? normalize(modelP.map((p, i) => Math.exp((1 - mix) * Math.log(p) + mix * Math.log(Math.max(mkt[i], 1e-4)))))
      : modelP;

    const riders = players.map((p, i) => ({
      carNo: p.carNo, name: (p.playerName || "").replace(/　+/g, " "), rank: p.rank,
      handicap: p.handicap || 0, age: p.age, bike: p.bikeName, lg: (p.placeName || "").replace(/[\s　]+/g, ""),
      f: feats[i], z: Object.fromEntries(FACTORS.map((f) => [f.key, z[f.key][i]])),
      score: scores[i], modelP: modelP[i], marketP: mkt ? mkt[i] : null, winP: winP[i],
      tnsOdds: race.odds ? num(race.odds.tns[String(p.carNo)]) : null,
    }));
    const ranked = riders.slice().sort((a, b) => b.winP - a.winP);
    ranked.forEach((r, i) => (r.rank_ = i + 1));

    // 2着・3着は人気薄が来にくい分を補正 (Harville 補正)
    const p1 = riders.map((r) => r.winP);
    const p2 = normalize(p1.map((p) => Math.pow(p, 0.85)));
    const p3 = normalize(p1.map((p) => Math.pow(p, 0.7)));
    const n = riders.length;
    const exacta = [], trifecta = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const pij = p1[i] * p2[j] / (1 - p2[i]);
        const a = riders[i].carNo, b = riders[j].carNo;
        const o2 = race.odds ? num((race.odds.rtw[a] || {})[b]) : null;
        exacta.push({ combo: [a, b], p: pij, odds: o2, ev: o2 ? pij * o2 : null });
        for (let k = 0; k < n; k++) {
          if (k === i || k === j) continue;
          const pk = pij * p3[k] / (1 - p3[i] - p3[j]);
          const c = riders[k].carNo;
          const o3 = race.odds ? num(((race.odds.rt3[a] || {})[b] || {})[c]) : null;
          trifecta.push({ combo: [a, b, c], p: pk, odds: o3, ev: o3 ? pk * o3 : null });
        }
      }
    }
    exacta.sort((x, y) => y.p - x.p);
    trifecta.sort((x, y) => y.p - x.p);
    return { riders, ranked, exacta, trifecta, wet, distance, settings: S, hasMarket: !!mkt };
  }

  const api = { predict, DEFAULT_SETTINGS, FACTORS, SITUATION, isWet, rankOrdinal };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.YosouModel = api;
})(typeof window !== "undefined" ? window : globalThis);
