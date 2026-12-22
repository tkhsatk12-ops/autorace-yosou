// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-22, 1789レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-22",
  "mode": "light",
  "races": 1789,
  "from": "2026-10-01",
  "to": "2026-12-22",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.9015,
      "pred": 0.2526,
      "apt": 0.0775,
      "nLine": 0.0486
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.5071,
      "cond": 0.1655,
      "recent": 0.239,
      "trial": 0.5875,
      "hc": -0.2008,
      "apt": 0.0973,
      "r1": 0.2362,
      "age": -0.0245,
      "blk10": -0.2213,
      "blk20": -0.0481,
      "slot": 0.1175,
      "stFront": 0.0435,
      "nLine": 0.134,
      "free": -0.063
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
    "from": "2026-12-09",
    "n": 281,
    "ll": -6.7444,
    "llMkt": -6.7266
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
