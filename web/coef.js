// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-24, 1830レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-24",
  "mode": "light",
  "races": 1830,
  "from": "2026-10-01",
  "to": "2026-12-24",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.89,
      "pred": 0.2564,
      "apt": 0.0749,
      "nLine": 0.0546,
      "outBehindIn": -0.0605,
      "pWet": 0.1139
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.496,
      "cond": 0.1595,
      "recent": 0.2125,
      "trial": 0.5881,
      "hc": -0.44,
      "apt": 0.0908,
      "r1": 0.1853,
      "age": -0.0849,
      "blk10": -0.2259,
      "blk20": -0.0741,
      "slot": 0.1534,
      "stFront": 0.0443,
      "nLine": 0.0947,
      "free": 0.0514,
      "pSt": 0.1574,
      "pCatch": 0.1221,
      "pWet": 0.2296,
      "catchBlk": 0.1861,
      "outBehindIn": -0.0717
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
    "from": "2026-12-11",
    "n": 281,
    "ll": -6.7752,
    "llMkt": -6.7535
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
