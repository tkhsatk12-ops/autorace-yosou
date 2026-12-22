// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-21, 1769レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-22",
  "mode": "light",
  "races": 1769,
  "from": "2026-10-01",
  "to": "2026-12-21",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.906,
      "pred": 0.2504,
      "apt": 0.08,
      "nLine": 0.049
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.5136,
      "cond": 0.1722,
      "recent": 0.2403,
      "trial": 0.5779,
      "hc": -0.2044,
      "apt": 0.0937,
      "r1": 0.2351,
      "age": -0.0287,
      "blk10": -0.215,
      "blk20": -0.0462,
      "slot": 0.1196,
      "stFront": 0.0475,
      "nLine": 0.1345,
      "free": -0.0572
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
  },
  "windowScore": {
    "from": "2026-12-08",
    "n": 282,
    "ll": -6.7154,
    "llMkt": -6.7003
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
