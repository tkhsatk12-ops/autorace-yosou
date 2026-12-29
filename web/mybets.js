/* 自分の買い目の記録: 組番の読み取り・払戻の計算・集計 (保存は index.html が端末の中だけに行う) */
(function (root) {
  "use strict";
  const uniq = (a) => [...new Set(a)];
  // "1-4" "146-146-5" "8-3.7" "4=8" (裏表) "14" "146" → 組番の配列。読めなければ null
  function parse(text) {
    let t = String(text || "").normalize("NFKC").replace(/[ー−‐–—―]/g, "-").replace(/[\s.,、・]/g, "");
    if (/^[1-8]{2,3}$/.test(t)) t = t.split("").join("-");
    const m = t.match(/^([1-8]+)=([1-8]+)(?:-([1-8]+))?$/), ls = m ? [[m[1], m[2], m[3]], [m[2], m[1], m[3]]].map((l) => l.filter(Boolean)) : [t.split("-")];
    if (ls.some((l) => l.length < 2 || l.length > 3 || l.some((x) => !/^[1-8]+$/.test(x)))) return null;
    const out = ls.flatMap((l) => l.reduce((acc, x) => acc.flatMap((c) => x.split("").filter((n) => !c.includes(Number(n))).map((n) => [...c, Number(n)])), [[]]));
    return out.length ? uniq(out.map((c) => c.join("-"))) : null;
  }
  // 1件の払戻 (円)。結果がまだなら null。欠車を含む組と不成立のレースは返還
  function payout(b, res) {
    if (!res) return null;
    const n = b.c[0].split("-").length, w = (res[n === 2 ? "rtw" : "rt3"] || []).filter((x) => x[0]);
    if (!w.length) return b.y * b.c.length;
    const ab = (res.absent || []).map((x) => String(x && x.carNo !== undefined ? x.carNo : x));
    return b.c.reduce((s, c) => {
      const hit = w.find((x) => x.slice(0, n).join("-") === c);
      return s + (hit ? (b.y / 100) * hit[n] : c.split("-").some((k) => ab.includes(k)) ? b.y : 0);
    }, 0);
  }
  // 精算済みの合計。app = 同じレースをアプリどおりに買った場合 (1レース1回だけ数える)
  function total(list) {
    const t = { n: 0, cost: 0, pay: 0, wait: 0, app: [0, 0], aim: [0, 0] }, seen = new Set();
    for (const b of list) {
      if (b.p === undefined || b.p === null) { t.wait++; continue; }
      t.n++; t.cost += b.y * b.c.length; t.pay += b.p;
      const k = `${b.d}/${b.v}/${b.r}`;
      if (seen.has(k) || !b.a) continue;
      seen.add(k); t.app[0] += b.a[0]; t.app[1] += b.a[1]; t.aim[0] += b.a[2]; t.aim[1] += b.a[3];
    }
    return t;
  }
  const api = { parse, payout, total };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.YosouMyBets = api;
})(typeof window !== "undefined" ? window : globalThis);
