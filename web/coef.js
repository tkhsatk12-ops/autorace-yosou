// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-21, 1769レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-23",
  "mode": "light",
  "races": 1769,
  "from": "2026-10-01",
  "to": "2026-12-21",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.8895,
      "pred": 0.2571,
      "apt": 0.0769,
      "nLine": 0.0538,
      "outBehindIn": -0.0525,
      "pWet": 0.1193
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.496,
      "cond": 0.164,
      "recent": 0.2083,
      "trial": 0.5878,
      "hc": -0.4428,
      "apt": 0.0878,
      "r1": 0.1865,
      "age": -0.0923,
      "blk10": -0.2159,
      "blk20": -0.0611,
      "slot": 0.1499,
      "stFront": 0.0382,
      "nLine": 0.0952,
      "free": 0.0534,
      "pSt": 0.1659,
      "pCatch": 0.1097,
      "pWet": 0.2423,
      "catchBlk": 0.1773,
      "outBehindIn": -0.0679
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
    "ll": -6.7152,
    "llMkt": -6.7003
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
