// tests/fit.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-20, 1749レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-21",
  "races": 1749,
  "from": "2026-10-01",
  "to": "2026-12-20",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.9075,
      "pred": 0.2463,
      "apt": 0.0783
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.5189,
      "cond": 0.1579,
      "recent": 0.2427,
      "trial": 0.5303,
      "hc": -0.2935,
      "apt": 0.0975,
      "r1": 0.2258,
      "age": -0.0413
    }
  },
  "combo": {
    "rtw": {
      "a": 0.9,
      "b": 0.2
    },
    "rt3": {
      "a": 1,
      "b": 0
    }
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
