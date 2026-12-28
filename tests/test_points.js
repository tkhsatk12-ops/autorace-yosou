// node tests/test_points.js  トライアルの得点・順位・当確/脱落 の判定
"use strict";
const assert = require("assert"), P = require("../web/points.js");
const run = (raceDate, order, placeName = "川　口") => ({ raceDate, order, placeName });
const mk = (days, orderOf) => [11, 12].map((raceNo, k) => {
  const players = [], latest10 = {};
  for (let c = 1; c <= 8; c++) {
    const code = `${raceNo}${c}`; players.push({ carNo: c, playerCode: code });
    latest10[code] = [...days.map((d) => run(d, orderOf(c, k))).reverse(), run("2026-12-23", "1"), run("2026-12-25", "1", "山　陽")];
  }
  return { raceNo, placeName: "川口", program: { players, latest10 } };
});
const at = (t, raceNo, carNo) => t.list.find((x) => x.raceNo === raceNo && x.carNo === carNo);

let t = P.standings(mk(["2026-12-27"], (c) => String(c)), "2026-12-28", 2);
assert.deepStrictEqual([t.done, t.left], [1, 3]);
assert.deepStrictEqual([at(t, 11, 1).pt, at(t, 11, 1).rank, at(t, 12, 1).rank, at(t, 11, 2).rank], [10, 1, 1, 3]);  // 前の開催や他場の1着は数えない・同点は同順位
assert.deepStrictEqual([at(t, 11, 4).state, at(t, 11, 4).gap, at(t, 11, 5).state, at(t, 11, 5).gap], ["in", 1, "below", -1]);

t = P.standings(mk(["2026-12-27", "2026-12-28", "2026-12-29"], (c) => String(c)), "2026-12-30", 4);
assert.deepStrictEqual([1, 4, 5, 8].map((c) => at(t, 11, c).state), ["safe", "in", "below", "out"]);

t = P.standings(mk(["2026-12-27"], (c) => (c === 1 ? null : String(c))), "2026-12-28", 2);
assert.strictEqual(at(t, 11, 1).pt, 0);  // 失格など着順なしは0点
assert.strictEqual(P.standings(mk([], () => "1"), "2026-12-27", 1), null);  // 初日は出さない

const v = { title: "スーパースターフェスタ", day: 2 }, r = { grade: "SG", raceNo: 12 };
assert(P.isTrial(r, v) && P.isTrial({ ...r, raceName: "ＳＳトライアル戦" }, v));
assert(!P.isTrial({ ...r, raceNo: 10 }, v) && !P.isTrial(r, { ...v, day: 5 }) && !P.isTrial({ ...r, raceName: "ＳＳ王座決定戦" }, { ...v, day: 4 }) && !P.isTrial({ ...r, grade: "普通開催" }, v));
console.log("OK");
