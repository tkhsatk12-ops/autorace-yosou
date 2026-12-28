// スーパースター王座決定戦トライアル: 4走の着順得点の上位8人が決定戦に進む。このレースの前までの得点と立場を出す
(function (root) {
  "use strict";
  const PT = { 1: 10, 2: 8, 3: 6, 4: 5, 5: 4, 6: 3, 7: 2, 8: 1 }, RUNS = 4, SEATS = 8;

  // レース名は発売が近づくまで空なので、それまでは開催名と日目で見分ける
  function isTrial(race, venue) {
    if (race.grade !== "SG" || race.raceNo < 11 || !/スーパースター/.test(venue.title || "")) return false;
    return race.raceName ? /トライアル/.test(race.raceName) : venue.day <= RUNS;
  }

  // races = トライアルの2レース (16人)、day = 何日目か。順延で日付が飛んでもいいように、16人がこの場で走った直近の (day-1) 日ぶんを数える
  function standings(races, date, day) {
    const sq = (s) => String(s || "").replace(/\s/g, ""), here = (r, h) => h.raceDate < date && sq(h.placeName) === sq(r.placeName);
    const days = [...new Set(races.flatMap((r) => r.program.players.flatMap((p) => (r.program.latest10[p.playerCode] || []).filter((h) => here(r, h)).map((h) => h.raceDate))))].sort().reverse();
    if (day < 2 || day > RUNS || days.length < day - 1) return null;
    const l = races.flatMap((r) => r.program.players.map((p) => {
      const runs = (r.program.latest10[p.playerCode] || []).filter((h) => here(r, h) && h.raceDate >= days[day - 2]);
      return { raceNo: r.raceNo, carNo: p.carNo, code: p.playerCode, orders: runs.map((h) => h.order).reverse(), pt: runs.reduce((s, h) => s + (PT[h.order] || 0), 0) };
    }));
    if (l.length !== 16) return null;
    const done = day - 1;
    const max = (RUNS - done) * PT[1], s = l.map((x) => x.pt).sort((a, b) => b - a);
    for (const x of l) {
      const o = l.filter((y) => y !== x);
      x.rank = 1 + o.filter((y) => y.pt > x.pt).length;
      x.gap = x.pt - (x.rank <= SEATS ? s[SEATS] : s[SEATS - 1]);  // 圏内は9位との差、圏外は8位との差
      x.state = o.filter((y) => y.pt + max >= x.pt).length < SEATS ? "safe" : o.filter((y) => y.pt > x.pt + max).length >= SEATS ? "out" : x.rank <= SEATS ? "in" : "below";
    }
    return { done, left: RUNS - done, list: l };
  }

  const api = { isTrial, standings };
  if (typeof module !== "undefined") module.exports = api; else root.YosouPoints = api;
})(this);
