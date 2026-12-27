// node tests/test_model.js  失格・落車などの走 (タイム "0.000") を競走タイムの平均に入れない
"use strict";
const assert = require("assert"), M = require("../web/model.js");
const run = (raceTime) => ({ raceTime, trialTime: "3.35", situationCode: 0, order: "1", stTime: "0.10" });
const f = M.features({ playerCode: "1", handicap: 0 }, { latest10: { 1: [run("3.400"), run("0.000"), run(null), run("3.420")] }, stats90: {}, win: {}, rate180: {} }, false, 3100).f;
assert(Math.abs(f.raceAvg - 3.41) < 1e-9, f.raceAvg);
console.log("OK");
