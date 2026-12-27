// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-26, 1871レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-26",
  "mode": "light",
  "races": 1871,
  "from": "2026-10-01",
  "to": "2026-12-26",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.8858,
      "pred": 0.2621,
      "apt": 0.0832,
      "nLine": 0.0494,
      "outBehindIn": -0.0592,
      "pWet": 0.1167
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.5045,
      "cond": 0.1431,
      "recent": 0.2146,
      "trial": 0.5777,
      "hc": -0.4312,
      "apt": 0.1082,
      "r1": 0.1914,
      "age": -0.0819,
      "blk10": -0.2267,
      "blk20": -0.074,
      "slot": 0.1461,
      "stFront": 0.0367,
      "nLine": 0.0914,
      "free": 0.0397,
      "pSt": 0.1545,
      "pCatch": 0.1262,
      "pWet": 0.2286,
      "catchBlk": 0.1807,
      "outBehindIn": -0.0674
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
    "from": "2026-12-13",
    "n": 282,
    "ll": -6.649,
    "llMkt": -6.6425
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
