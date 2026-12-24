// スタート予想 (1周目の順位) の係数。tests/startfit.js で学習。
(function (root) {
  const C = {"hcm":4.501,"st":0.029,"pSt":0.95,"blk10":0.253,"blk20":0.433,"slot":0.306,"stFront":0.016,"trial":0.112,"inn":0.466,"outc":0.522};
  if (typeof module !== "undefined" && module.exports) module.exports = C;
  else root.YOSOU_START = C;
})(typeof window !== "undefined" ? window : globalThis);
