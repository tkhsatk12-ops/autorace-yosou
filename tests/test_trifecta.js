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
