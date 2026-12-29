// node tests/test_mybets.js  自分の買い目: 組番の読み取り・払戻・集計
"use strict";
const assert = require("assert"), B = require("../web/mybets.js"), eq = assert.deepStrictEqual;
eq(B.parse("1-4"), ["1-4"]); eq(B.parse("１４"), ["1-4"]); eq(B.parse("146"), ["1-4-6"]);
eq(B.parse("4=8"), ["4-8", "8-4"]); eq(B.parse("8-3.7"), ["8-3", "8-7"]); eq(B.parse("4=8-1"), ["4-8-1", "8-4-1"]);
eq(B.parse("146-146-5"), ["1-4-5", "1-6-5", "4-1-5", "4-6-5", "6-1-5", "6-4-5"]); eq(B.parse("146ー146ー5").length, 6);
for (const x of ["", "9-1", "1", "1-1", "1-2-3-4", "abc", "1--2", "<b>"]) eq(B.parse(x), null);
const res = { rtw: [[1, 4, 680, 1]], rt3: [[1, 4, 2, 2410, 5]], absent: [3] };
eq(B.payout({ c: ["1-4", "4-1"], y: 500 }, res), 3400);
eq(B.payout({ c: ["1-4-2"], y: 100 }, res), 2410);
eq(B.payout({ c: ["1-3", "1-2"], y: 200 }, res), 200);          // 欠車を含む組は返還
eq(B.payout({ c: ["1-2"], y: 300 }, { rtw: [[0, 0, 0]] }), 300); // 不成立は全額返還
eq(B.payout({ c: ["1-2"], y: 300 }, null), null);
const t = B.total([{ d: "a", v: "k", r: 1, c: ["1-4"], y: 500, p: 3400, a: [300, 680, 100, 0] }, { d: "a", v: "k", r: 1, c: ["1-2"], y: 100, p: 0, a: [300, 680, 100, 0] }, { d: "a", v: "k", r: 2, c: ["1-2"], y: 100 }]);
eq([t.n, t.cost, t.pay, t.wait, t.app, t.aim], [2, 600, 3400, 1, [300, 680], [100, 0]]);
console.log("OK");
