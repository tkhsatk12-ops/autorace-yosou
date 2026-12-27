// node tests/test_scores.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), M = require("../web/model.js"), T = require("./scores.js");
const race = JSON.parse(fs.readFileSync(path.join(__dirname, "../web/sample/2026-12-21/iizuka/8.json"), "utf8"));
const P = race.program.players, hs = P.map((p) => p.handicap || 0), front = P.find((p) => (p.handicap || 0) === Math.min(...hs)), back = P.find((p) => (p.handicap || 0) === Math.max(...hs));
const w = { mk: [0, 0.3, 0.35], no: [0, 0.45, 0.4] }, win = (o, no) => o.riders.find((x) => x.carNo === no).winP;
assert(front.handicap !== back.handicap);
const base = M.predict(race, {});
M.setScores({ on: true, w, r: { [front.playerCode]: [0, 0, -40, 1000] } });  // 前の選手が後ろを詰まらせる
assert(win(M.predict(race, {}), back.carNo) < win(base, back.carNo));
M.setScores({ on: true, w, r: { [back.playerCode]: [20, 300, 0, 0] } });     // 人気以上に走る選手
assert(win(M.predict(race, {}), back.carNo) > win(base, back.carNo));
M.setScores({ on: false, w, r: { [back.playerCode]: [20, 300, 0, 0] } });    // 止めているときは変わらない
assert.strictEqual(win(M.predict(race, {}), back.carNo), win(base, back.carNo));
assert(T.decide([["d", 600, 6, 15, 0, 0]]).on && !T.decide([["d", 600, -30, 15, 0, 0]]).on && T.decide([["d", 100, -30, 15, 0, 0]]).on);
console.log("OK");
