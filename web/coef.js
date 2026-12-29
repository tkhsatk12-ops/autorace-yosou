// tests/retrain.js が過去レースから自動生成した係数 (2026-10-01〜2026-12-28, 1911レース)
(function (root) {
  const COEF = {
  "trainedAt": "2026-12-29",
  "mode": "light",
  "races": 1911,
  "from": "2026-10-01",
  "to": "2026-12-28",
  "lam2": 0.8,
  "lam3": 0.7,
  "withMkt": {
    "beta": {
      "mkt": 0.8803,
      "pred": 0.2621,
      "apt": 0.0843,
      "nLine": 0.0514,
      "outBehindIn": -0.0575,
      "pWet": 0.1748
    }
  },
  "noMkt": {
    "beta": {
      "pred": 0.4172,
      "cond": 0.1654,
      "recent": 0.2068,
      "trial": -0.0345,
      "hc": -0.522,
      "apt": 0.1091,
      "r1": 0.1539,
      "age": -0.0693,
      "blk10": -0.177,
      "blk20": -0.0615,
      "slot": 0.1492,
      "stFront": 0.0358,
      "nLine": 0.0719,
      "free": 0.1103,
      "pSt": 0.1544,
      "pCatch": 0.1124,
      "pWet": 0.2669,
      "catchBlk": 0.1947,
      "outBehindIn": -0.0679,
      "trialGap": 0.6043,
      "trialLead": 0.1895
    }
  },
  "noMktAlt": {
    "wet": {
      "beta": {
        "pred": 0.1376,
        "cond": 0.2123,
        "recent": 0.1657,
        "trial": 0.1418,
        "hc": -0.3927,
        "apt": 0.1553,
        "r1": 0.1268,
        "age": -0.0769,
        "blk10": -0.1849,
        "blk20": -0.0442,
        "slot": 0.1188,
        "stFront": 0.0025,
        "nLine": 0.0147,
        "free": -0.0132,
        "pSt": 0.0668,
        "pCatch": 0.0031,
        "pWet": 0.3582,
        "catchBlk": 0.0938,
        "outBehindIn": -0.0085,
        "trialGap": 0.4883,
        "trialLead": 0.0649
      }
    },
    "flat": {
      "beta": {
        "pred": 0.3603,
        "cond": 0.1887,
        "recent": 0.2333,
        "trial": -0.0103,
        "hc": -0.4957,
        "apt": 0.0642,
        "r1": 0.2189,
        "age": -0.1104,
        "blk10": -0.2184,
        "blk20": -0.1024,
        "slot": 0.5144,
        "stFront": 0.022,
        "nLine": 0.0724,
        "free": 0.0292,
        "pSt": 0.37,
        "pCatch": 0.0261,
        "pWet": 0.2904,
        "catchBlk": 0.1899,
        "outBehindIn": -0.0467,
        "trialGap": 0.6123,
        "trialLead": 0.1185
      }
    },
    "pre": {
      "beta": {
        "pred": 0.2953,
        "cond": 0.0894,
        "recent": 0.2496,
        "trial": 0,
        "hc": -0.0901,
        "apt": 0.0723,
        "r1": 0.2217,
        "age": -0.0889,
        "blk10": -0.1927,
        "blk20": -0.0837,
        "slot": 0.0353,
        "stFront": 0.0209,
        "nLine": 0.0909,
        "free": -0.0263,
        "pSt": 0.1037,
        "pCatch": 0.1248,
        "pWet": 0,
        "catchBlk": 0.1133,
        "outBehindIn": -0.0258
      }
    },
    "preflat": {
      "beta": {
        "pred": 0.3023,
        "cond": 0.2152,
        "recent": 0.2097,
        "trial": 0,
        "hc": -0.0901,
        "apt": 0.049,
        "r1": 0.2964,
        "age": -0.1738,
        "blk10": -0.1927,
        "blk20": -0.0837,
        "slot": 0.3473,
        "stFront": 0.0209,
        "nLine": 0.0909,
        "free": -0.0263,
        "pSt": 0.3175,
        "pCatch": 0.0676,
        "pWet": 0,
        "catchBlk": 0.1133,
        "outBehindIn": -0.0258
      }
    },
    "prewet": {
      "beta": {
        "pred": 0.0856,
        "cond": 0.2779,
        "recent": 0.2234,
        "trial": 0,
        "hc": -0.0478,
        "apt": 0.1776,
        "r1": 0.1608,
        "age": -0.1143,
        "blk10": -0.161,
        "blk20": -0.0322,
        "slot": 0.0268,
        "stFront": 0.0284,
        "nLine": 0.0508,
        "free": -0.0504,
        "pSt": 0.0398,
        "pCatch": 0.0132,
        "pWet": 0.459,
        "catchBlk": 0.0432,
        "outBehindIn": -0.0122
      }
    }
  },
  "third": {
    "mkt": 1.0514,
    "win": 0.006,
    "beta": {
      "pred": 0.0497,
      "cond": -0.0312,
      "recent": -0.0286,
      "trial": -0.1122,
      "hc": 0.0189,
      "apt": 0.0122,
      "r1": -0.0261,
      "age": 0.02,
      "blk10": -0.0773,
      "blk20": -0.0391,
      "slot": 0.0225,
      "stFront": -0.0161,
      "nLine": 0.0126,
      "free": -0.0268,
      "pSt": 0.0009,
      "pCatch": 0.0315,
      "pWet": 0.0395,
      "catchBlk": 0.046,
      "outBehindIn": -0.0217,
      "trialGap": 0.079,
      "trialLead": 0.1118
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
    "from": "2026-12-15",
    "n": 282,
    "ll": -6.6482,
    "llMkt": -6.6414
  }
};
  if (typeof module !== "undefined" && module.exports) module.exports = COEF;
  else root.YOSOU_COEF = COEF;
})(typeof window !== "undefined" ? window : globalThis);
