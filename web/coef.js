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
      "mkt": 0.9081,
      "pred": 0.2438,
      "apt": 0.0784
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.5194,
      "cond": 0.1614,
      "recent": 0.239,
      "trial": 0.5324,
      "hc": -0.2952,
      "apt": 0.0947,
      "r1": 0.2268,
      "age": -0.04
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
    "ll": -6.7159,
    "llMkt": -6.7003
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
