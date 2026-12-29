// 予想コメントと「負けない買い方」(トリガミ防止の資金配分)  ブラウザ / Node 両用
(function (root) {
  "use strict";

  const pct = (p) => Math.round(p * 100) + "%";
  const who = (r) => `${r.carNo}${r.name.split(" ")[0]}`;

  // ---------- 予想コメント ----------
  function reasons(r, out) {
    const f = r.f, rs = out.riders, wetK = out.wet ? "湿" : "良";
    const rankOf = (key, lower) => {
      const vals = rs.map((x) => x.f[key]).filter((v) => v !== null).sort((a, b) => (lower ? a - b : b - a));
      return vals.indexOf(f[key]) + 1;
    };
    const txt = {
      trial: () => f.trial !== null ? `試走${f.trial.toFixed(2)}は${rankOf("trial", true) === 1 ? "メンバー最速" : "メンバー" + rankOf("trial", true) + "番手"}（ハンデ${r.handicap}m）` : "最近の競走タイムが上位",
      raceTime: () => `最近の${wetK}走路の競走タイム${f.raceAvg !== null ? f.raceAvg.toFixed(3) : ""}が優秀`,
      recent: () => `近況が良い（近5走 ${f.orders.split("·").slice(0, 5).join("-")}）`,
      record: () => `2連対率（2着以内）${f.rate2 !== null ? f.rate2.toFixed(0) : "-"}%で地力上位（${r.rank}）`,
      start: () => `ST${f.st !== null ? f.st.toFixed(2) : "-"}とスタートが速い`,
      track: () => `${wetK}走路の2連対率${(out.wet ? f.wetRate : f.goodRate) ?? "-"}%で${wetK}が得意`,
      char: () => `公式評価でスタート力${r.x.pSt ?? "-"}・追い上げ力${r.x.pCatch ?? "-"}（5段階）`,
      pos: () => r.handicap > Math.min(...out.riders.map((q) => q.handicap)) && !f.blockGap ? "スタート位置の前が空いている" : `内から${f.slot}番目の好位置`,
    };
    const weak = {
      trial: "試走タイムは物足りない", raceTime: "競走タイムは見劣る", recent: "近況はいまひとつ",
      record: "地力は見劣る", start: "スタートが遅め", track: `${wetK}走路は苦手`,
      pos: f.blockGap ? `スタート位置が${f.blocker}番の真後ろ${f.course === "アウト" && f.blockerCourse === "イン" ? "（アウト走法で前はイン走法）" : ""}` : "スタート位置が不利",
      char: "公式評価のスタート力・追い上げ力が低め",
    };
    const zs = Object.entries(r.z).filter(([k]) => (out.settings.w[k] || 0) > 0).sort((a, b) => b[1] - a[1]);
    const good = zs.filter(([k, z]) => z >= 0.4 && txt[k]).slice(0, 2).map(([k]) => txt[k]());
    const bad = zs.filter(([k, z]) => z <= -0.6 && weak[k]).slice(-1).map(([k]) => weak[k]);
    return { good, bad };
  }

  function advise(out) {
    const R = out.ranked;
    if (!R.length) return null;
    const fav = R[0], sec = R[1];
    const lines = [];
    const top = fav.winP;
    const level = top >= 0.5 ? "堅い" : top >= 0.33 ? "本命有力" : top >= 0.22 ? "やや混戦" : "混戦";

    // 本命・対抗
    const fr = reasons(fav, out);
    lines.push({ k: "本命", t: `${who(fav)}。${fr.good.join("、") || "総合力で上位"}。${fr.bad.length ? "ただし" + fr.bad[0] + "。" : ""}` });
    if (sec) {
      const sr = reasons(sec, out);
      lines.push({ k: "対抗", t: `${who(sec)}。${sr.good.join("、") || "総合力で2番手"}。` });
    }

    // 展開: ハンデ構成から
    const hcs = [...new Set(out.riders.map((r) => r.handicap))].sort((a, b) => a - b);
    const front = out.riders.filter((r) => r.handicap === hcs[0]).sort((a, b) => (a.f.st ?? 1) - (b.f.st ?? 1));
    const back = out.riders.filter((r) => r.handicap === hcs[hcs.length - 1]);
    let ten = "";
    if (hcs.length > 1) {
      const lead = front[0];
      ten = `${hcs[0]}mの${front.map(who).join("・")}が前、${hcs[hcs.length - 1]}mに${back.map(who).join("・")}。`;
      if (lead && lead.f.st !== null) ten += `スタートは${who(lead)}（ST${lead.f.st.toFixed(2)}）が先行しそう。`;
      if (fav.handicap === hcs[hcs.length - 1]) ten += `本命は最後方から${hcs[hcs.length - 1] - hcs[0]}m差を追う形で、前が粘ると届かない場面も。`;
      else if (fav.handicap === hcs[0]) ten += "本命は前から逃げる形で、捕まらなければそのまま押し切り。";
      // スタート位置: 上位3人について、前の選手とコースが被るか
      const byCar = Object.fromEntries(out.riders.map((r) => [r.carNo, r]));
      const pos = [];
      for (const r of R.slice(0, 3)) {
        if (r.handicap === hcs[0]) continue;
        if (r.f.blockGap === 10) {
          const b = byCar[r.f.blocker];
          const st = r.f.stFront;
          pos.push(`${who(r)}は${b ? who(b) : r.f.blocker + "番"}の真後ろ（10m前）でスタートが出にくい${st !== null && st >= 0.02 ? "が、STは前より速く抜け出せる可能性あり" : st !== null && st <= -0.02 ? "うえ、STも前より遅い" : ""}`);
        } else if (r.x.free === 1) pos.push(`${who(r)}は前のコースが空いていて出やすい`);
      }
      if (pos.length) ten += pos.slice(0, 2).join("。") + "。";
    } else ten = "全員同ハンデ。スタートの速さがそのまま位置取りになる。";
    lines.push({ k: "展開", t: ten });

    // 穴: 人気より予想勝率が高く、ある程度勝負になる選手
    if (out.hasMarket) {
      const ana = R.slice(2).filter((r) => r.modelP >= 0.04 && r.marketP !== null && r.modelP > r.marketP * 1.3)
        .sort((a, b) => b.modelP / b.marketP - a.modelP / a.marketP)[0];
      if (ana) {
        const ar = reasons(ana, out);
        lines.push({ k: "穴", t: `${who(ana)}。1着の確率は人気だと${pct(ana.marketP)}だが、アプリの予想では${pct(ana.modelP)}と高い。${ar.good[0] || ""}${ar.good[0] ? "。" : ""}` });
      }
      const danger = R.filter((r) => r.marketP !== null && r.marketP - r.modelP >= 0.1)[0];
      if (danger === fav) lines.push({ k: "注意", t: `本命の${who(fav)}は人気しすぎ。1着の確率は人気だと${pct(fav.marketP)}だが、アプリの予想では${pct(fav.modelP)}で、そこまで信頼できない。頭固定の買い目はオッズ妙味が薄い。` });
      else if (danger) lines.push({ k: "危険", t: `${who(danger)}は人気ほどの信頼度はない。1着の確率は人気だと${pct(danger.marketP)}、アプリの予想では${pct(danger.modelP)}。` });
    }

    // 結論
    const overFav = out.hasMarket && fav.marketP !== null && fav.marketP - fav.modelP >= 0.1;
    const best = exactaPicks(out);
    const ex3 = best.slice(0, 3).map((x) => x.combo.join("-")).join("、");
    const tri = trifectaPicks(out).slice(0, 5).map((x) => x.combo.join("-")).join("、");
    const ex3hit = best.slice(0, 3).reduce((s, x) => s + x.p, 0);
    let concl;
    if (!out.hasMarket) concl = `${who(fav)}軸。2連単は ${ex3}。オッズ発表後に的中率を確認。`;
    else if (level === "混戦") concl = `混戦。過去の検証では混戦レースは回収率が低いので見送り推奨。買うなら2連単 ${ex3}。`;
    else concl = `${who(fav)}軸。2連単 ${ex3}（3点のどれかが当たる確率${pct(ex3hit)}）。3連単なら ${tri}。` +
      (overFav && sec && !best.slice(0, 3).some((x) => x.combo[0] === sec.carNo && x.combo[1] === fav.carNo) ? `本命は人気しすぎなので裏の ${sec.carNo}-${fav.carNo} も押さえ。` : "");
    lines.push({ k: "結論", t: concl });
    return { level, lines };
  }

  // ---------- 負けない買い方 ----------
  // 当たればどれでも投資額を上回るよう、オッズの逆数に比例して100円単位で配分する(均等払い戻し)
  function allocate(sel, budget) {
    const cost = (T) => sel.map((x) => Math.max(100, Math.ceil(T / x.odds / 100) * 100));
    if (sel.length * 100 > budget) return null;
    let lo = 0, hi = budget * Math.max(...sel.map((x) => x.odds));
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      cost(mid).reduce((a, b) => a + b, 0) <= budget ? (lo = mid) : (hi = mid);
    }
    const amt = cost(lo);
    const total = amt.reduce((a, b) => a + b, 0);
    const bets = sel.map((x, i) => ({ ...x, amount: amt[i], payout: Math.floor(amt[i] * x.odds) }));
    return { bets, total, minPayout: Math.min(...bets.map((b) => b.payout)) };
  }

  function safeBets(list, budget, mode, minMargin) {
    minMargin = minMargin || 1.0;
    let cands = list.filter((x) => x.odds && x.odds > 1);
    if (mode === "ev") cands = cands.filter((x) => x.edge >= 1.2 && x.p >= 0.005);
    cands = cands.slice(0, 30);
    // 順に1つずつ足し、「どれが当たってもプラス」が崩れる組は飛ばす (貪欲法)
    let sel = [], best = null;
    for (const c of cands) {
      const a = allocate([...sel, c], budget);
      if (!a || a.minPayout < a.total * minMargin) continue;
      sel.push(c);
      const hitP = a.bets.reduce((s, b) => s + b.p, 0);
      const exp = a.bets.reduce((s, b) => s + b.p * b.payout, 0) - a.total;
      best = { ...a, hitP, exp };
    }
    return best;
  }

  // 買うか見送るか: 割安2連単の強さで決める
  // 2020〜2026年 48,853レース (前2年で学習→その年を予想、確定オッズ) で検証:
  //   割安度1.5以上の組だけ買う → 11,475R 15,874点 回収106.5% (90%範囲 100〜114%、年別 82〜137%)
  //   割安度1.3〜1.5 → 約98%、1.1〜1.3 → 約83%、アプリ上位3点 → 70%。旧判定(本命一致)は狙い目・見送りとも70%で差なし。
  //   グレードレース(GII以上)では1.5以上でも約88%。
  // 12/24 PDCA: 10〜20倍の組は 20-23年 95% / 24-26年 93% と両期間で効かないので除外、グレードレースは狙い目にしない。
  //   → 割安度1.5以上・10〜20倍除く・普通開催: 20-23年 110% / 24-26年 115%、全体113% (90%範囲 104〜122%)、年別 82〜133%。
  //   日ごとに100%を超えるのは約4日に1日 (週・月でも約半分)。長く続けたときの成績で判断すること。
  // 12/26: 期待値で選ぶ形に変更。2連単の当たる確率は3連単オッズの合算でほぼ説明でき、単勝で少し補正すると一番よく合う。
  //   確率 ∝ (3連単の合算)^1.139 × (単勝から計算した1-2着の確率)^-0.11。期待値 = 確率×2連単オッズ。
  //   期待値1以上・確率3%以上・普通開催: 2021-23年 104% / 2024-26年 108%、全体107% (90%範囲 102〜112%)、対象レースの的中10.2%。
  //   記録オッズ70レースからの見込みは、発走5分前に選ぶと約94%、5分前と締切直前の両方で満たす組だけだと約102% (98〜105%)。
  const EV_PICK = 1.0, EV_LIST = 0.9, P_MIN = 0.03;
  const GRADE = (g) => !!g && g !== "普通開催";
  function exactaProb(out) {
    const ex = out.exacta.filter((x) => x.odds), tr = out.trifecta.filter((x) => x.odds);
    if (!out.hasMarket || ex.length < out.exacta.length * 0.8 || tr.length < out.trifecta.length * 0.8) return [];
    const S3 = tr.reduce((s, x) => s + 1 / x.odds, 0), syn = {}, w = {};
    tr.forEach((x) => { const k = x.combo[0] + "-" + x.combo[1]; syn[k] = (syn[k] || 0) + 1 / x.odds / S3; });
    out.riders.forEach((r) => { w[r.carNo] = r.marketP; });
    const q = {};
    let Z = 0;
    for (const x of out.exacta) {
      const [a, b] = x.combo, k = a + "-" + b;
      const m = Math.max((w[a] * w[b]) / Math.max(1 - w[a], 1e-9), 1e-7);
      Z += q[k] = Math.pow(Math.max(syn[k] || 0, 1e-7), 1.139) * Math.pow(m, -0.11);
    }
    return ex.map((x) => { const pv = q[x.combo.join("-")] / Z; return { ...x, p: pv, ev: pv * x.odds }; });
  }
  const valueExacta = (out) => exactaProb(out).filter((x) => x.p >= P_MIN && x.ev >= EV_LIST).sort((a, b) => b.ev - a.ev);
  // 2連単のおすすめ順 (12/27から): 確率 × 期待値^2 の大きい順。オッズがそろうまではアプリの予想順。
  //   上位3点を毎レース買った場合 (2021〜26年 約4.3万レース、過去の年だけで学習):
  //   的中 40.6%→43.3%、回収率 69.9%→79% (人気順は 44.1%・69.2%)。
  //   売上が少ない時間帯は、まだ買われていないだけの高オッズ (490倍など) を割が良いと誤るので、
  //   確率5%未満は後回し・期待値は110%で頭打ちにする。発走5分前のオッズで選んでも見込みは約2ポイント減るだけ。
  function exactaPicks(out) {
    const l = exactaProb(out), s = (x) => (x.p >= 0.05 ? x.p * Math.min(x.ev, 1.1) ** 2 : x.p * 1e-3);
    return l.length ? l.sort((a, b) => s(b) - s(a)) : out.exacta;
  }
  // 3連単のおすすめ順 (12/29から): (1-2着の確率) × (その3着になる確率) × 期待値^2。3着の確率は3連単オッズと選手の3着に残りやすさ (COEF.third) から出す。
  //   上位5点を毎レース買った場合 (2022〜26年 36,547レース、前2年だけで学習、確定オッズ):
  //   的中 25.9%→30.1%、回収率 68.1%→71.2% (年別 71/74/73/69/69%、以前は 69/68/67/71/66%。2025年だけ下がった)。
  function trifectaPicks(out) {
    const M3 = typeof module !== "undefined" && module.exports ? require("./coef.js").third : root.YOSOU_COEF.third;
    const p12 = Object.fromEntries(exactaProb(out).map((x) => [x.combo.join("-"), x.p])), u3 = Object.fromEntries(out.riders.map((r) => [r.carNo, r.u3])), rows = {};
    if (!M3 || !Object.keys(p12).length) return out.trifecta;
    out.trifecta.forEach((x) => { const k = x.combo[0] + "-" + x.combo[1]; if (p12[k]) (rows[k] = rows[k] || []).push(x); });
    const l = Object.entries(rows).flatMap(([k, r]) => {
      const lo = Math.min(...r.filter((x) => x.odds).map((x) => -Math.log(x.odds))) - 1;  // オッズなし = 一番売れていない組よりさらに低く
      const w = r.map((x) => Math.exp(M3.mkt * (x.odds ? -Math.log(x.odds) : lo) + u3[x.combo[2]])), s = w.reduce((a, b) => a + b, 0);
      return r.map((x, i) => { const p = s ? (p12[k] * w[i]) / s : 0; return { ...x, p, ev: x.odds ? p * x.odds : null }; });
    });
    const sc = (x) => (x.p >= 0.01 ? x.p * Math.min(x.ev || 0, 1.1) ** 2 : x.p * 1e-3);
    return l.sort((a, b) => sc(b) - sc(a));
  }
  function judge(out, grade) {
    const j = judgeCore(out, grade);
    // 試走前はオッズが薄く大きく動くので仮の判定 (試走タイムが入ってから確定)
    if (j.k !== "wait" && !out.riders.some((r) => r.f.trial !== null)) {
      j.prov = true; j.label += "（仮）"; j.why += "試走前の仮の判定で、試走タイムが出ると変わることがあります。";
    }
    return j;
  }
  function judgeCore(out, grade) {
    const wait = { k: "wait", label: "判定待ち", short: "", picks: [], why: "オッズが出そろうと判定します。" };
    if (!out.hasMarket) return wait;
    const ex = out.exacta.filter((x) => x.odds);
    if (ex.length < out.exacta.length * 0.8) return wait;
    if (out.trifecta.filter((x) => x.odds).length < out.trifecta.length * 0.8) return wait;
    const list = valueExacta(out), picks = list.filter((x) => x.ev >= EV_PICK);
    const fmt = (x) => `${x.combo.join("-")}（${x.odds.toFixed(1)}倍・当たる確率${Math.round(x.p * 100)}%）`;
    if (picks.length && GRADE(grade))
      return { k: "either", label: "どちらでも", short: "△", picks: [], why: `期待値の高い組（${picks.map(fmt).join("、")}）はあるが、グレードレースでは過去の回収率が約86%。買うなら少額で。` };
    if (picks.length)
      return { k: "buy", label: "狙い目", short: "狙い", picks, why: `買うなら2連単 ${picks.map(fmt).join("、")} だけ（各100円）。当たるのは10レースに1回ほど。締切直前にも条件を満たす組だけ買って、回収率は100%前後の見込み。` };
    if (list.length)
      return { k: "either", label: "どちらでも", short: "△", picks: [], why: `期待値はあと一歩（一番高い組で${Math.round(list[0].ev * 100)}%）。過去の回収率は100%弱。買うなら少額で。` };
    return { k: "skip", label: "見送り推奨", short: "見送", picks: [], why: "オッズに見合う組がない。こういうレースはどの買い方でも過去の回収率が70〜85%。" };
  }

  // 旧方式の割安度 (検証用に残す)
  function cheapExacta(out, oddsKey) {
    const ex = out.exacta.filter((x) => x.odds), tr = out.trifecta.filter((x) => x.odds);
    if (!out.hasMarket || ex.length < out.exacta.length * 0.8 || tr.length < out.trifecta.length * 0.8) return [];
    const S2 = ex.reduce((s, x) => s + 1 / x.odds, 0), S3 = tr.reduce((s, x) => s + 1 / x.odds, 0), syn = {};
    tr.forEach((x) => { const k = x.combo[0] + "-" + x.combo[1]; syn[k] = (syn[k] || 0) + 1 / x.odds / S3; });
    return ex.map((x) => ({ ...x, ratio: (syn[x.combo.join("-")] || 0) / (1 / x.odds / S2) }))
      .filter((x) => x.odds < 50 && x.ratio >= 1.1).sort((a, b) => b.ratio - a.ratio);
  }

  // 大穴枠 (お楽しみ): 3連単100〜300倍の中から、アプリの予想順に3点。
  // 2020〜26年 48,784R: 的中1.4%・回収率64%（約70レースに1回の的中）
  function longshots(out, n) {
    if (!out.hasMarket) return [];
    return out.trifecta.filter((x) => x.odds >= 100 && x.odds < 300).slice(0, n || 3);
  }

  // 3着固定 (お楽しみ): 選手ごとに「その人が3着・1着2着は残りの本命3人」の6点。pick = 最低オッズ30倍以上で期待値が一番高い人
  // 2020〜26年 48,319R: 的中4.2%・回収率65%・平均配当 約9,100円。最低100倍以上に絞ると1.1%・47%、200倍以上だと0.4%・30%。
  function thirdFixed(out) {
    const T = trifectaPicks(out), m = new Map(T.map((x) => [x.combo.join("-"), x])), rk = out.ranked.map((r) => r.carNo);
    if (!out.hasMarket || T[0]?.ev === undefined) return [];
    const l = rk.map((carNo) => {
      const heads = rk.filter((c) => c !== carNo).slice(0, 3);
      const bets = heads.flatMap((a) => heads.filter((b) => b !== a).map((b) => m.get(`${a}-${b}-${carNo}`))).filter((x) => x && x.odds);
      const sum = (k) => bets.reduce((s, x) => s + x[k], 0);
      return { carNo, heads: heads.slice().sort((a, b) => a - b), bets, minOdds: Math.min(...bets.map((x) => x.odds)), p: sum("p"), ev: sum("ev") / bets.length };
    }).filter((x) => x.bets.length === 6);
    const best = l.filter((x) => x.minOdds >= 30).sort((a, b) => b.ev - a.ev)[0];
    if (best) best.pick = true;
    return l;
  }

  // 危ない本命: 1番人気 (30%以上) なのに、試走が自分より速い選手が2人以上いて、オッズなしの予想が人気より20ポイント以上低い
  function shakyFav(out) {
    if (!out.hasMarket) return null;
    const r = out.riders.reduce((a, b) => (b.marketP > a.marketP ? b : a));
    if (r.f.trial === null || r.marketP < 0.3 || r.marketP - r.modelP < 0.2) return null;
    const faster = out.riders.filter((x) => x.f.trial !== null && x.f.trial < r.f.trial).length;
    return faster >= 2 ? { carNo: r.carNo, name: r.name, marketP: r.marketP, faster } : null;
  }

  const api = { advise, safeBets, allocate, judge, exactaPicks, trifectaPicks, valueExacta, cheapExacta, longshots, thirdFixed, shakyFav };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.YosouAdvisor = api;
})(typeof window !== "undefined" ? window : globalThis);
