// オートレース予想モデル v2 (ブラウザ / Node 両用)
// 過去レースで学習した係数 (coef.js) を使う条件付きロジット + 2着・3着の Harville 補正
(function (root) {
  "use strict";

  const COEF = (typeof module !== "undefined" && module.exports) ? require("./coef.js") : root.YOSOU_COEF;
  // 選手の特徴 (公式プロフィール: 走法・スタート力・追い上げ力・湿走路)。無くても動く
  let PLAYERS = {};
  try { PLAYERS = ((typeof module !== "undefined" && module.exports) ? require("./players.js") : root.YOSOU_PLAYERS) || {}; } catch (e) { PLAYERS = {}; }
  // 選手ごとの点数 (毎日 tests/scores.js が更新)。検証で未来の成績が混ざらないよう、Node では setScores で渡したときだけ使う
  let SCORES = root.YOSOU_SCORES || null;
  const WET_CODES = [1]; // 1:湿走路。5:斑走路は良と同じ扱い (2021〜26年 3,272レースで、湿扱いより毎年よく当たった)
  const SITUATION = { 0: "良", 1: "湿", 2: "風", 3: "オイル", 4: "荒", 5: "斑" };

  // 画面のスライダー (%)。100 = 学習した値そのまま
  const DEFAULT_SETTINGS = {
    minEdge: 1.3,    // 妙味の目安 (モデル÷大勢)
    w: { trial: 100, raceTime: 100, recent: 100, record: 100, start: 100, track: 100, pos: 100, char: 100 },
    marketMix: 100,  // オッズ(人気)の効き 0-200%
    sharpness: 100,  // 力差の反映 50-200%
    points2: 6,
    points3: 12,
    budget: 1000,
  };

  // 表示用のまとまり → 中の特徴量
  const FACTORS = [
    { key: "trial", label: "試走", feats: ["trial", "trialGap", "trialLead", "pred", "trialUp", "hc"], desc: "試走タイム、ハンデ距離込みの予想タイム、普段の試走との差、ハンデ" },
    { key: "raceTime", label: "競走T", feats: ["raceT", "best90"], desc: "同じ走路状態での最近の競走タイム、90日の最高タイム" },
    { key: "recent", label: "近況", feats: ["recent", "r2_10", "r3_10"], desc: "直近10走の着順と連対率" },
    { key: "record", label: "成績", feats: ["r1", "r2", "r3", "rank", "win90", "dev", "age", "mark"], desc: "通算の勝率・連対率、ランク、公式の印など" },
    { key: "start", label: "ST", feats: ["st"], desc: "平均スタートタイミング" },
    { key: "track", label: "適性", feats: ["apt", "cond"], desc: "今日の走路状態（良・斑 / 湿）が得意か" },
    { key: "pos", label: "位置", feats: ["blk10", "blk20", "slot", "stFront", "nLine", "free", "outBehindIn"], desc: "ハンデ構成とスタート位置（前の選手とコースが被るか、そのときSTで前に出られるか、アウト走法でイン走法の真後ろか）" },
    { key: "char", label: "特徴", feats: ["pSt", "pCatch", "pWet", "catchBlk"], desc: "公式プロフィールの選手の特徴（スタート力・追い上げ力・湿走路の5段階）" },
  ];
  const GROUP = {};
  FACTORS.forEach((g) => g.feats.forEach((f) => (GROUP[f] = g.key)));

  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isWet = (code) => WET_CODES.includes(Number(code));
  const MARK = { "0": 4, "1": 3, "2": 2, "3": 1 };

  function rankOrdinal(rank) {
    const m = /^([SAB])-(\d+)/.exec(rank || "");
    return m ? { S: 0, A: 48, B: 348 }[m[1]] + Number(m[2]) : 450;
  }
  const orderPoint = (o, acc) => { const x = parseInt(o, 10); return acc || !Number.isFinite(x) ? 0 : [0, 10, 7, 5, 3, 2, 1, 0, 0][x] ?? 0; };

  // 1選手の 表示用の値(f) と 学習用の特徴量(x)
  function features(p, prog, wet, distance) {
    const c = p.playerCode;
    const hist = (prog.latest10[c] || []).filter((r) => num(r.raceTime) > 0);  // 失格・落車などは "0.000" で入る
    const s90 = prog.stats90[c] || {}, w = prog.win[c] || {}, r180 = prog.rate180[c] || {};
    const same = hist.filter((r) => (isWet(r.situationCode) || Number(r.situationCode) === 5) === wet);  // 過去走の斑は湿の側 (良のタイムに混ぜない)
    const trial = num(p.trialRunTime);

    let gap = !wet && num(s90.goodTrackRaceAve) && num(s90.goodTrackTraialAve) ? num(s90.goodTrackRaceAve) - num(s90.goodTrackTraialAve) : null;
    if (gap === null) {
      const g = same.map((r) => num(r.raceTime) - num(r.trialTime)).filter(Number.isFinite);
      gap = g.length >= 2 ? mean(g) : wet ? 0.08 : 0.07;
    }
    gap = Math.min(0.2, Math.max(-0.02, gap));
    const avgTrial = wet ? mean(same.map((r) => num(r.trialTime)).filter((x) => x)) : num(s90.goodTrackTraialAve);
    let raceAvg = mean(same.slice(0, 5).map((r) => num(r.raceTime)));
    if (raceAvg === null && !wet) raceAvg = num(s90.goodTrackRaceAve);
    const runDist = (distance + (p.handicap || 0)) / 100;
    const predPer100 = trial !== null ? trial + gap : raceAvg;

    const all = prog.latest10[c] || [];
    let ws = 0, ps = 0;
    all.forEach((r, k) => { const ww = Math.pow(0.85, k); ws += ww; ps += ww * orderPoint(r.order, r.accidentName); });
    const recent = ws ? ps / ws : null;

    const stAve = num(s90.stAve);
    const stRecent = mean(hist.map((r) => num(r.stTime)).filter((x) => x !== null && x < 1));
    const st = stAve ?? stRecent;

    const prior = num(w.rate2) ?? 25;
    const shr = (o) => { const r = num(o?.rate2), n = o?.runCount || 0; return r === null ? prior : (r * n + prior * 10) / (n + 10); };
    const goodR = r180.goodTrackOdds, wetR = r180.wetTrackOdds;
    const wetApt = shr(wetR) - shr(goodR);
    const condRate = num((wet ? wetR : goodR)?.rate2);

    const x = {
      trial: trial !== null ? -trial : null,
      hc: p.handicap || 0,
      pred: predPer100 !== null ? -predPer100 * runDist : null,
      trialUp: trial !== null && avgTrial ? avgTrial - trial : null,
      raceT: raceAvg !== null ? -raceAvg * runDist : null,
      best90: num(s90.goodTrackRaceBest) ? -num(s90.goodTrackRaceBest) : null,
      recent,
      r2_10: num(p.rate2), r3_10: num(p.rate3),
      r1: num(w.rate1), r2: num(w.rate2), r3: num(w.rate3),
      cond: condRate,
      apt: wet ? wetApt : -wetApt,
      st: st !== null ? -st : null,
      rank: -rankOrdinal(p.rank),
      dev: num(p.raceDev),
      mark: MARK[wet ? p.rainExpectCode : p.sunnyExpectCode] || 0,
      age: p.age || null,
      win90: s90.runCount ? (s90.winCount || 0) / s90.runCount : null,
    };
    const f = {
      trial, gap, predPer100, raceAvg, st, recent,
      rate2: num(w.rate2) ?? num(p.rate2), rate3: num(w.rate3) ?? num(p.rate3), condRate,
      goodRate: num(goodR?.rate2), goodRuns: goodR?.runCount || 0,
      wetRate: num(wetR?.rate2), wetRuns: wetR?.runCount || 0,
      goodAve: num(prog.good5?.[c]?.aveOrder), wetAve: num(prog.wet5?.[c]?.aveOrder),
      orders: all.map((r) => (r.accidentName ? "失" : r.order)).join("·"),
    };
    return { x, f };
  }

  // ハンデ構成からスタート位置を出す。
  // 同じハンデの選手は車番の小さい順に内から並ぶので、10m前の列に同じ位置(内からk番目)の選手がいると真後ろになり出にくい。
  function addStructure(players, rows, wet) {
    const ch = players.map((p) => PLAYERS[String(p.playerCode)] || {});
    const lines = {};
    players.forEach((p, i) => { const h = p.handicap || 0; (lines[h] = lines[h] || []).push(i); });
    Object.values(lines).forEach((l) => l.sort((a, b) => players[a].carNo - players[b].carNo));
    const stOf = (i) => rows[i].f.st;
    // 試走の実際の秒差。レース内の標準化だと、0.01秒差のレースも0.1秒差のレースも同じ大きさになってしまうため
    const tr = rows.map((r) => r.f.trial), mt = mean(tr.filter((t) => t !== null));
    rows.forEach((r, i) => {
      const o = tr.filter((t, j) => j !== i && t !== null);
      r.x.trialGap = tr[i] === null ? 0 : clamp(mt - tr[i], -0.1, 0.1) / 0.03;                        // 平均より何秒速いか
      r.x.trialLead = tr[i] === null || !o.length ? 0 : clamp(Math.min(...o) - tr[i], 0, 0.06) / 0.02;  // 単独で一番速いときの、2番手との差
    });
    players.forEach((p, i) => {
      const h = p.handicap || 0, line = lines[h], k = line.indexOf(i);
      const f10 = lines[h - 10] || [], f20 = lines[h - 20] || [];
      const front = f10[k] !== undefined ? f10[k] : null;           // 真後ろになる 10m前の選手
      const front20 = f20[k] !== undefined ? f20[k] : null;
      const ahead = players.filter((q) => (q.handicap || 0) < h).length;
      const x = rows[i].x, f = rows[i].f;
      x.blk10 = front !== null ? 1 : 0;
      x.blk20 = front20 !== null ? 1 : 0;
      x.slot = -k;                                                   // 内ほど大きい
      x.nLine = -line.length;
      x.free = ahead === 0 ? 0 : front === null && front20 === null ? 1 : 0;   // 前に選手がいるが、コースは空いている
      x.stFront = front !== null && stOf(i) !== null && stOf(front) !== null ? stOf(front) - stOf(i) : null;  // 真後ろの選手よりSTが速いほど+
      // 選手の特徴。前の選手 = 10m前 (いなければ20m前) の同じ並び位置
      const c = ch[i], bi = front !== null ? front : front20, bc = bi !== null ? ch[bi] : null;
      x.pSt = c.st ?? null;
      x.pCatch = c.catch ?? null;
      x.pWet = wet ? (c.wet ?? null) : null;
      x.catchBlk = c.catch != null ? c.catch * (bi !== null ? 1 : 0) : null;          // 前が詰まっているときの追い上げ力
      x.outBehindIn = bi !== null && c.course === "アウト" && bc.course === "イン" ? 1 : 0; // アウト走法がイン走法の真後ろ
      f.course = c.course || null; f.blockerCourse = bc ? bc.course || null : null;
      f.slot = k + 1; f.lineN = line.length;
      f.blocker = front !== null ? players[front].carNo : front20 !== null ? players[front20].carNo : null;
      f.blockGap = front !== null ? 10 : front20 !== null ? 20 : null;
      f.stFront = x.stFront;
      // 表示用: 同じハンデの外側で一番STの速い選手 (予想の計算には使わない。足しても精度は上がらなかった)
      f.wrap = 0; f.wrapBy = null;
      for (const j of line.slice(k + 1)) {
        const d = stOf(i) !== null && stOf(j) !== null ? stOf(i) - stOf(j) : 0;
        if (d > f.wrap + 1e-9) { f.wrap = d; f.wrapBy = players[j].carNo; }
      }
    });
    return rows;
  }

  // 点数の効き: pos = 前の列にいる人数と、その選手たちの「後ろを詰まらせやすさ」、record = 人気以上に走る選手か
  function scoreParts(players, w) {
    const g = (p) => SCORES.r[String(p.playerCode)] || [0, 0, 0, 0];
    return players.map((p) => {
      if (!SCORES || !SCORES.on) return { pos: 0, record: 0 };
      const ahead = players.filter((q) => (q.handicap || 0) < (p.handicap || 0)), k = SCORES.w[w], o = g(p);
      const jam = ahead.reduce((s, q) => s + g(q)[2] / (g(q)[3] + 150), 0);  // 人数が少ない選手は0に寄せる
      return { pos: k[0] * ahead.length / 3 + k[2] * 10 * jam, record: k[1] * 10 * o[0] / (o[1] + 50) };
    });
  }

  const RAW = ["trialGap", "trialLead"];  // 標準化しないで使う
  // レース内で標準化 (欠損は平均扱い=0)
  function standardize(rows, feats) {
    const Z = rows.map(() => ({}));
    for (const k of feats) {
      if (RAW.includes(k)) { rows.forEach((r, i) => (Z[i][k] = r.x[k] ?? 0)); continue; }
      const v = rows.map((r) => r.x[k]);
      const ok = v.filter((t) => t !== null && t !== undefined);
      const m = mean(ok) ?? 0;
      const sd = Math.sqrt(mean(ok.map((t) => (t - m) ** 2)) || 0) || 1;
      v.forEach((t, i) => (Z[i][k] = t === null || t === undefined ? 0 : (t - m) / sd));
    }
    return Z;
  }

  function marketLogP(players, odds) {
    if (!odds || !odds.tns) return null;
    const inv = players.map((p) => { const o = num(odds.tns[String(p.carNo)]); return o && o > 0 ? 1 / o : 0; });
    const s = inv.reduce((a, b) => a + b, 0);
    if (!(s > 0) || inv.some((x) => x === 0)) return null;
    return inv.map((x) => Math.log(x / s));
  }

  const softmax = (u) => { const m = Math.max(...u), e = u.map((x) => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
  const normalize = (a) => { const s = a.reduce((x, y) => x + y, 0); return a.map((x) => x / s); };

  function blendCombo(list, c) {
    if (!c) return;
    const withOdds = list.filter((x) => x.odds);
    if (withOdds.length < list.length * 0.8) return;
    const maxO = Math.max(...withOdds.map((x) => x.odds));
    const lm = list.map((x) => Math.log(1 / (x.odds || maxO * 2)));
    const lse = (v) => { const m = Math.max(...v); return m + Math.log(v.reduce((s, t) => s + Math.exp(t - m), 0)); };
    const Lm = lse(lm);
    const lu = list.map((x, i) => c.a * (lm[i] - Lm) + c.b * Math.log(Math.max(x.p, 1e-9)));
    const Lu = lse(lu);
    list.forEach((x, i) => { x.p = Math.exp(lu[i] - Lu); x.ev = x.odds ? x.p * x.odds : null; x.edge = x.pm / x.p; });
  }

  // オッズなしの予想は、効く要素が場面で違うので重みを分ける: 湿 / ハンデが全員同じ (SGなど) / 試走前。オッズありでは差がなかった
  function noMktFor(players, rows, wet) {
    const alt = COEF.noMktAlt || {}, pre = rows.every((r) => r.f.trial === null), flat = new Set(players.map((p) => p.handicap || 0)).size === 1;
    const k = wet ? "wet" : flat ? "flat" : pre ? "" : null;
    return (k !== null && alt[pre ? "pre" + k : k]) || COEF.noMkt;
  }

  function predict(race, settings) {
    const S = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    S.w = Object.assign({}, DEFAULT_SETTINGS.w, (settings || {}).w || {});
    const prog = race.program;
    const wet = isWet(race.situationCode);
    const distance = race.distance || 3100;
    const players = prog.players.filter((p) => !p.absent);
    const feats = addStructure(players, players.map((p) => features(p, prog, wet, distance)), wet);
    const mlp = marketLogP(players, race.odds);
    const NO = noMktFor(players, feats, wet);
    const C = mlp ? COEF.withMkt : NO;
    const keys = Object.keys(C.beta);
    const Z = standardize(feats, keys.filter((k) => k !== "mkt"));
    const sharp = S.sharpness / 100;

    // まとまりごとの寄与と合計スコア
    const sp = scoreParts(players, mlp ? "mk" : "no"), spN = scoreParts(players, "no");
    const contrib = players.map((_, i) => {
      const g = Object.fromEntries(FACTORS.map((fa) => [fa.key, 0]));
      for (const k of keys) if (k !== "mkt" && GROUP[k]) g[GROUP[k]] += C.beta[k] * Z[i][k] * (S.w[GROUP[k]] / 100);
      for (const k in sp[i]) g[k] += sp[i][k] * (S.w[k] / 100);
      return g;
    });
    const own = contrib.map((g) => Object.values(g).reduce((a, b) => a + b, 0));
    const u = own.map((s, i) => sharp * (s + (mlp ? C.beta.mkt * (S.marketMix / 100) * mlp[i] : 0)));
    const winP = softmax(u);

    // 自分の予想だけの勝率 (オッズを使わない係数)
    const Zn = standardize(feats, Object.keys(NO.beta));
    const modelP = softmax(players.map((_, i) => sharp * Object.entries(NO.beta).reduce((s, [k, b]) => s + b * Zn[i][k] * (GROUP[k] ? S.w[GROUP[k]] / 100 : 1), 0) + sharp * (spN[i].pos * S.w.pos + spN[i].record * S.w.record) / 100));
    const marketP = mlp ? mlp.map(Math.exp) : null;
    // 3着に残りやすさ (1着の強さとは別に学んだもの)。advisor.js の trifectaPicks が3連単オッズと合わせて使う
    const T3 = COEF.third, Z3 = T3 ? standardize(feats, Object.keys(T3.beta)) : null;
    const u3 = players.map((_, i) => (T3 ? T3.win * u[i] + Object.entries(T3.beta).reduce((s, [k, b]) => s + b * Z3[i][k], 0) : 0));

    // バー表示用: 各まとまりの寄与をレース内で標準化
    const z = {};
    for (const fa of FACTORS) {
      const v = contrib.map((g) => g[fa.key]), m = mean(v);
      const sd = Math.max(0.08, Math.sqrt(mean(v.map((t) => (t - m) ** 2))));
      z[fa.key] = v.map((t) => (t - m) / sd);
    }

    const riders = players.map((p, i) => ({
      carNo: p.carNo, name: (p.playerName || "").replace(/　+/g, " "), rank: p.rank,
      handicap: p.handicap || 0, age: p.age, bike: p.bikeName, lg: (p.placeName || "").replace(/[\s　]+/g, ""),
      f: feats[i].f, x: feats[i].x, contrib: contrib[i],
      z: Object.fromEntries(FACTORS.map((fa) => [fa.key, z[fa.key][i]])),
      score: u[i], u3: u3[i], modelP: modelP[i], marketP: marketP ? marketP[i] : null, winP: winP[i],
      tnsOdds: race.odds ? num(race.odds.tns[String(p.carNo)]) : null,
    }));
    const ranked = riders.slice().sort((a, b) => b.winP - a.winP);
    ranked.forEach((r, i) => (r.rank_ = i + 1));

    const p1 = winP;
    const p2 = normalize(p1.map((p) => Math.pow(p, COEF.lam2)));
    const p3 = normalize(p1.map((p) => Math.pow(p, COEF.lam3)));
    const n = riders.length, exacta = [], trifecta = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const pij = p1[i] * p2[j] / (1 - p2[i]);
      const a = riders[i].carNo, b = riders[j].carNo;
      const o2 = race.odds ? num((race.odds.rtw[a] || {})[b]) : null;
      exacta.push({ combo: [a, b], p: pij, pm: pij, odds: o2, ev: o2 ? pij * o2 : null, edge: null });
      for (let k = 0; k < n; k++) {
        if (k === i || k === j) continue;
        const pk = pij * p3[k] / (1 - p3[i] - p3[j]);
        const cN = riders[k].carNo;
        const o3 = race.odds ? num(((race.odds.rt3[a] || {})[b] || {})[cN]) : null;
        trifecta.push({ combo: [a, b, cN], p: pk, pm: pk, odds: o3, ev: o3 ? pk * o3 : null, edge: null });
      }
    }
    // p  : 的中率の表示用。オッズがあれば組み合わせオッズと混ぜて実際の的中に合わせる (過去データで学習)
    // pm : モデル自身の確率。買い目の並び順に使う (過去データでこの順に買う方が回収率が高かった)
    // edge = pm / p : 妙味。モデルが大勢より高く評価している度合い
    if (race.odds && COEF.combo) {
      blendCombo(exacta, COEF.combo.rtw);
      blendCombo(trifecta, COEF.combo.rt3);
    }
    exacta.sort((x, y) => y.pm - x.pm);
    trifecta.sort((x, y) => y.pm - x.pm);
    return { riders, ranked, exacta, trifecta, wet, distance, settings: S, hasMarket: !!mlp };
  }

  const activeFactors = () => FACTORS.filter((fa) => fa.feats.some((f) => f in COEF.noMkt.beta || f in COEF.withMkt.beta));
  // ---------- スタート予想 (1周目の順位) ----------
  // 公式の周回ごとの順位 (RaceResult の grandNoteList) の1周目で学習した Plackett-Luce。係数は START_COEF。
  const START_FEATS = ["hcm", "st", "pSt", "blk10", "blk20", "slot", "stFront", "trial", "inn", "outc"];
  let START_COEF = null;
  try { START_COEF = ((typeof module !== "undefined" && module.exports) ? require("./start_coef.js") : root.YOSOU_START) || null; } catch (e) { START_COEF = null; }
  // list: [{handicap, x, f}] (予想結果の riders か、addStructure 後の行)
  function startX(list) {
    const raw = list.map((r) => ({
      hcm: -(r.handicap || 0) / 10,
      st: r.x.st == null ? null : r.x.st * 100,
      pSt: r.x.pSt ?? null,
      blk10: r.x.blk10 || 0, blk20: r.x.blk20 || 0, slot: r.x.slot || 0,
      stFront: r.x.stFront == null ? 0 : r.x.stFront * 100,
      trial: r.x.trial == null ? null : r.x.trial * 100,
      inn: r.f.course === "イン" ? 1 : 0, outc: r.f.course === "アウト" ? 1 : 0,
    }));
    for (const k of ["st", "pSt", "trial"]) {
      const v = raw.map((x) => x[k]).filter((x) => x != null);
      const m = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
      raw.forEach((x) => { if (x[k] == null) x[k] = m; });
    }
    return raw;
  }
  // 1周目の予想順位と、各選手が先頭になる確率
  function startPredict(riders) {
    if (!START_COEF) return null;
    const X = startX(riders);
    const u = X.map((x) => START_FEATS.reduce((s, k) => s + (START_COEF[k] || 0) * x[k], 0));
    const m = Math.max(...u), e = u.map((v) => Math.exp(v - m)), Z = e.reduce((a, b) => a + b, 0);
    const order = riders.map((_, i) => i).sort((a, b) => u[b] - u[a]);
    return { order: order.map((i) => riders[i].carNo), lead: riders.map((r, i) => ({ carNo: r.carNo, p: e[i] / Z })), u };
  }
  const setStartCoef = (c) => { START_COEF = c; };

  const setScores = (s) => { SCORES = s; };

  const api = { setScores, noMktFor, startX, startPredict, setStartCoef, START_FEATS, activeFactors, predict, features, addStructure, standardize, marketLogP, DEFAULT_SETTINGS, FACTORS, SITUATION, isWet, rankOrdinal, COEF };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.YosouModel = api;
})(typeof window !== "undefined" ? window : globalThis);
