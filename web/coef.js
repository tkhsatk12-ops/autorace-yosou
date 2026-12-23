// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-23, 1809レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-23",
  "mode": "light",
  "races": 1809,
  "from": "2026-10-01",
  "to": "2026-12-23",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.8825,
      "pred": 0.2572,
      "apt": 0.075,
      "nLine": 0.0533,
      "outBehindIn": -0.0564,
      "pWet": 0.1259
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.4973,
      "cond": 0.151,
      "recent": 0.2067,
      "trial": 0.583,
      "hc": -0.4473,
      "apt": 0.0945,
      "r1": 0.1907,
      "age": -0.0857,
      "blk10": -0.226,
      "blk20": -0.0708,
      "slot": 0.155,
      "stFront": 0.0326,
      "nLine": 0.0889,
      "free": 0.0533,
      "pSt": 0.1607,
      "pCatch": 0.1203,
      "pWet": 0.2431,
      "catchBlk": 0.1913,
      "outBehindIn": -0.0668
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
    "from": "2026-12-10",
    "n": 280,
    "ll": -6.8099,
    "llMkt": -6.7856
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
