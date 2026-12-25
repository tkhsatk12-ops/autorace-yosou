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
    const ex3 = out.exacta.slice(0, 3).map((x) => x.combo.join("-")).join("、");
    const tri = out.trifecta.slice(0, 5).map((x) => x.combo.join("-")).join("、");
    const ex3hit = out.exacta.slice(0, 3).reduce((s, x) => s + x.p, 0);
    let concl;
    if (!out.hasMarket) concl = `${who(fav)}軸。2連単は ${ex3}。オッズ発表後に的中率を確認。`;
    else if (level === "混戦") concl = `混戦。過去の検証では混戦レースは回収率が低いので見送り推奨。買うなら2連単 ${ex3}。`;
    else concl = `${who(fav)}軸。2連単 ${ex3}（3点のどれかが当たる確率${pct(ex3hit)}）。3連単なら ${tri}。` +
      (overFav && sec && !out.exacta.slice(0, 3).some((x) => x.combo[0] === sec.carNo && x.combo[1] === fav.carNo) ? `本命は人気しすぎなので裏の ${sec.carNo}-${fav.carNo} も押さえ。` : "");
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
  const PICK = 1.5, EVEN = 1.3;
  const isPick = (x) => x.ratio >= PICK && !(x.odds >= 10 && x.odds < 20);
  const GRADE = (g) => !!g && g !== "普通開催";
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
    const ce = cheapExacta(out), picks = ce.filter(isPick);
    const top = ce.length ? ce[0].ratio : 0;
    const fmt = (x) => `${x.combo.join("-")}（${x.odds.toFixed(1)}倍）`;
    if (picks.length && GRADE(grade))
      return { k: "either", label: "どちらでも", short: "△", picks: [], why: `割安な組（${picks.map(fmt).join("、")}）はあるが、グレードレースでは効きが落ちる（過去約88%）。買うなら少額で。` };
    if (picks.length)
      return { k: "buy", label: "狙い目", short: "狙い", picks, why: `買うなら割安2連単 ${picks.map(fmt).join("、")} だけ（各100円）。締切時点でもこの条件なら過去の回収率113%。ただ、発走5分前に割安でも締切までに割安度が下がることが多く（平均1.5→1.37）、その分を見込むと100%前後。当たるのは15回に1回ほど。` };
    if (top >= EVEN)
      return { k: "either", label: "どちらでも", short: "△", picks: [], why: `割安な組はあるが弱め（割安度${top.toFixed(2)}）。過去の回収率は約98%でほぼトントン。買うなら少額で。` };
    return { k: "skip", label: "見送り推奨", short: "見送", picks: [], why: `割安な組がない（または弱い）。こういうレースはどの買い方でも過去の回収率が70〜85%。` };
  }

  function cheapExacta(out, oddsKey) {
    const ex = out.exacta.filter((x) => x.odds), tr = out.trifecta.filter((x) => x.odds);
    if (!out.hasMarket || ex.length < out.exacta.length * 0.8 || tr.length < out.trifecta.length * 0.8) return [];
    const S2 = ex.reduce((s, x) => s + 1 / x.odds, 0), S3 = tr.reduce((s, x) => s + 1 / x.odds, 0), syn = {};
    tr.forEach((x) => { const k = x.combo[0] + "-" + x.combo[1]; syn[k] = (syn[k] || 0) + 1 / x.odds / S3; });
    return ex.map((x) => ({ ...x, ratio: (syn[x.combo.join("-")] || 0) / (1 / x.odds / S2) }))
      .filter((x) => x.odds < 50 && x.ratio >= 1.1).sort((a, b) => b.ratio - a.ratio);
  }

  // 大穴枠 (お楽しみ): 3連単100〜300倍の中から、アプリの予想順に3点。
  // 前期1092R 的中1.8%・回収89% / 後期667R 的中1.8%・回収82%（約55レースに1回の的中）
  function longshots(out, n) {
    if (!out.hasMarket) return [];
    return out.trifecta.filter((x) => x.odds >= 100 && x.odds < 300).slice(0, n || 3);
  }

  const api = { advise, safeBets, allocate, judge, cheapExacta, longshots };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.YosouAdvisor = api;
})(typeof window !== "undefined" ? window : globalThis);
