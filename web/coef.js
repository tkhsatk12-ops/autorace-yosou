// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-27, 1891レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-27",
  "mode": "light",
  "races": 1891,
  "from": "2026-10-01",
  "to": "2026-12-27",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.8799,
      "pred": 0.2656,
      "apt": 0.0837,
      "nLine": 0.0556,
      "outBehindIn": -0.0555,
      "pWet": 0.1658
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.5527,
      "cond": 0.1577,
      "recent": 0.2092,
      "trial": 0.5172,
      "hc": -0.406,
      "apt": 0.1033,
      "r1": 0.1809,
      "age": -0.0904,
      "blk10": -0.2178,
      "blk20": -0.0754,
      "slot": 0.1399,
      "stFront": 0.039,
      "nLine": 0.1,
      "free": 0.0486,
      "pSt": 0.1437,
      "pCatch": 0.1246,
      "pWet": 0.3072,
      "catchBlk": 0.1819,
      "outBehindIn": -0.0675
    }
  },
  "noMktWet": {
    "races": 7301,
    "beta": {
      "pred": 0.1685,
      "cond": 0.2209,
      "recent": 0.1713,
      "trial": 0.7523,
      "hc": -0.3437,
      "apt": 0.1566,
      "r1": 0.1282,
      "age": -0.0792,
      "blk10": -0.2035,
      "blk20": -0.0452,
      "slot": 0.1173,
      "stFront": 0.0039,
      "nLine": 0.031,
      "free": -0.0325,
      "pSt": 0.0637,
      "pCatch": 0.0068,
      "pWet": 0.3581,
      "catchBlk": 0.0874,
      "outBehindIn": -0.0134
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
    "from": "2026-12-14",
    "n": 282,
    "ll": -6.6525,
    "llMkt": -6.6473
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
