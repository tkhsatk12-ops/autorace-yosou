// node tests/test_weights.js  オッズなしの重みが 湿/同ハンデ/試走前 で正しく切り替わるか、試走の秒差が標準化されないか
"use strict";
const assert = require("assert"), M = require("../web/model.js"), A = M.COEF.noMktAlt;
const pick = (hc, tr, wet) => M.noMktFor(hc.map((handicap) => ({ handicap })), tr.map((trial) => ({ f: { trial } })), wet);
const T = [3.3, 3.31, null], N = [null, null, null], F = [0, 0, 0], H = [0, 10, 20];
assert.strictEqual(pick(H, T, false), M.COEF.noMkt);
for (const [k, a] of Object.entries({ flat: [F, T, false], wet: [H, T, true], pre: [H, N, false], preflat: [F, N, false], prewet: [F, N, true] })) assert(A[k] && pick(...a) === A[k], k);

const rows = M.addStructure([1, 2, 3].map((carNo) => ({ carNo, handicap: 0 })), T.map((trial) => ({ x: {}, f: { trial, st: null } })), false);
const Z = M.standardize(rows, ["trialGap", "trialLead"]);
[[0.005 / 0.03, 0.5], [-0.005 / 0.03, 0], [0, 0]].forEach(([g, l], i) => assert(Math.abs(Z[i].trialGap - g) < 1e-9 && Math.abs(Z[i].trialLead - l) < 1e-9, JSON.stringify(Z)));
console.log("OK");
