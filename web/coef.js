// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-25, 1850レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-25",
  "mode": "light",
  "races": 1850,
  "from": "2026-10-01",
  "to": "2026-12-25",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.8916,
      "pred": 0.2598,
      "apt": 0.0726,
      "nLine": 0.0542,
      "outBehindIn": -0.054,
      "pWet": 0.1191
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.4981,
      "cond": 0.1562,
      "recent": 0.2157,
      "trial": 0.5887,
      "hc": -0.431,
      "apt": 0.0874,
      "r1": 0.1877,
      "age": -0.0858,
      "blk10": -0.2277,
      "blk20": -0.0774,
      "slot": 0.1528,
      "stFront": 0.044,
      "nLine": 0.0959,
      "free": 0.043,
      "pSt": 0.1524,
      "pCatch": 0.1208,
      "pWet": 0.2339,
      "catchBlk": 0.1792,
      "outBehindIn": -0.0627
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
    "from": "2026-12-12",
    "n": 281,
    "ll": -6.6828,
    "llMkt": -6.6696
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
