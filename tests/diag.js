// 要素ごとの効き目: その要素だけで予想 / 人気 + その要素
"use strict";
const M = require("../web/model.js");
const { loadRaces, evaluate } = require("./backtest.js");
const { races } = loadRaces(process.argv[2]);
const keys = Object.keys(M.DEFAULT_SETTINGS.w);
const best = (base) => { let b = null; for (const sh of [15, 30, 55, 90, 140, 200]) { const e = evaluate(races, { ...base, sharpness: sh }); if (!b || e.llWin > b.e.llWin) b = { sh, e }; } return b; };
for (const k of keys) {
  const w = Object.fromEntries(keys.map((x) => [x, x === k ? 10 : 0]));
  const solo = best({ w, marketMix: 0 });
  const mix = best({ w, marketMix: 70 });
  console.log(k.padEnd(9), "単独 llWin", solo.e.llWin, "top1", solo.e.top1, "(sharp", solo.sh + ")", "| 人気70%+これ llWin", mix.e.llWin, "(sharp", mix.sh + ")");
}
console.log("人気のみ llWin", evaluate(races, { marketMix: 100 }).llWin);
