// node tests/test_trifecta.js  3連単のおすすめ順: 3着の確率を足すと2連単の確率に戻る・オッズなしなら元の順・売れていない高オッズを上位にしない
"use strict";
const assert = require("assert"), A = require("../web/advisor.js");
const C = [1, 2, 3, 4], w = { 1: 0.5, 2: 0.25, 3: 0.15, 4: 0.1 }, ex = [], tri = [];
for (const a of C) for (const b of C) if (a !== b) {
  const p = (w[a] * w[b]) / (1 - w[a]);
  ex.push({ combo: [a, b], odds: 0.7 / p });
  for (const c of C) if (c !== a && c !== b) tri.push({ combo: [a, b, c], odds: (0.7 / p) * ((1 - w[a] - w[b]) / w[c]), p: 0.01 });
}
const out = (o) => ({ hasMarket: true, exacta: ex, trifecta: tri, riders: C.map((c) => ({ carNo: c, marketP: w[c], u3: 0 })), ...o });
const l = A.trifectaPicks(out()), sum = (f) => l.filter(f).reduce((s, x) => s + x.p, 0);
assert.strictEqual(l.length, tri.length);
assert(Math.abs(sum(() => true) - 1) < 1e-9);
assert(Math.abs(sum((x) => x.combo[0] === 1 && x.combo[1] === 2) - A.exactaPicks(out()).find((x) => x.combo.join() === "1,2").p) < 1e-9);
assert.deepStrictEqual(l[0].combo, [1, 2, 3]);
const none = out({ hasMarket: false });
assert.strictEqual(A.trifectaPicks(none), none.trifecta);
const odd = tri.map((x) => (x.combo.join() === "4,3,2" ? { ...x, odds: 5000 } : x.combo.join() === "1,2,4" ? { ...x, odds: null } : x));
const m = A.trifectaPicks(out({ trifecta: odd }));
assert(m.every((x) => Number.isFinite(x.p)) && !m.slice(0, 5).some((x) => x.combo.join() === "4,3,2"));
console.log("OK");
// 3着固定: 固定した人は頭に入らない・6点・最低オッズは6点の最小・おすすめは30倍以上から1人だけ
const ranked = C.map((c) => ({ carNo: c }));
const th = A.thirdFixed(out({ ranked }));
assert.deepStrictEqual(th.map((x) => x.carNo), C);
assert.deepStrictEqual(th[0].heads, [2, 3, 4]);
assert(th.every((x) => x.bets.length === 6 && x.bets.every((b) => b.combo[2] === x.carNo) && x.minOdds === Math.min(...x.bets.map((b) => b.odds))));
const hi = A.thirdFixed(out({ ranked, trifecta: tri.map((x) => ({ ...x, odds: x.odds * 10 })) }));
assert(hi.filter((x) => x.pick).length === 1 && hi.find((x) => x.pick).minOdds >= 30);
assert.deepStrictEqual(A.thirdFixed(out({ ranked, hasMarket: false })), []);
console.log("OK 3着固定");
// 危ない本命: 人気30%以上・予想が20ポイント以上低い・試走が速い選手が2人以上、の全部がそろったときだけ
const R3 = (o) => ({ hasMarket: true, riders: [{ carNo: 1, name: "a", marketP: 0.5, modelP: 0.25, f: { trial: 3.35 }, ...o }, { carNo: 2, marketP: 0.3, modelP: 0.4, f: { trial: 3.33 } }, { carNo: 3, marketP: 0.2, modelP: 0.35, f: { trial: 3.34 } }] });
assert.strictEqual(A.shakyFav(R3()).faster, 2);
for (const o of [{ modelP: 0.35 }, { f: { trial: 3.33 } }, { f: { trial: null } }]) assert.strictEqual(A.shakyFav(R3(o)), null);
assert.strictEqual(A.shakyFav({ ...R3(), hasMarket: false }), null);
console.log("OK 危ない本命");
