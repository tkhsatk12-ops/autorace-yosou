// スタート予想 (1周目の順位) の係数。tests/startfit.js で学習 (公式の周回ごとの順位の1周目)。
(function (root) {
  // 2026-06〜12月の1,295レースで学習。直近324レースで確認: 1周目の先頭的中 85.8%（ハンデ順だけだと83.3%）、順位相関 0.896（0.871）
  const C = {"hcm":4.137,"st":0.033,"pSt":0.885,"blk10":0.348,"blk20":0.337,"slot":0.206,"stFront":-0.003,"trial":0.067,"inn":0.437,"outc":0.404};
  if (typeof module !== "undefined" && module.exports) module.exports = C;
  else root.YOSOU_START = C;
})(typeof window !== "undefined" ? window : globalThis);
