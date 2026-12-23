#!/usr/bin/env python3
"""選手の特徴（走法 イン/アウト/自在、スタート力・独走力・追い上げ力・湿走路の5段階）を公式プロフィールから取得する

  python3 players.py --data hist/data --out web/players.js

出走表に出てくる選手のうち、未取得か30日以上前に取得した選手だけ取り直す。
"""
import argparse, datetime as dt, glob, json, os, re, sys
import fetch

COURSE = {"1": "イン", "2": "アウト", "3": "自在"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--out", default="web/players.js")
    ap.add_argument("--days", type=int, default=30)
    a = ap.parse_args()
    old = {}
    if os.path.exists(a.out):
        m = re.search(r"const P = (\{.*?\});\n", open(a.out, encoding="utf-8").read(), re.S) or \
            re.search(r"=\s*(\{.*\});?\s*$", open(a.out, encoding="utf-8").read(), re.S)
        if m:
            old = json.loads(m.group(1))
    codes = set()
    for d in a.data:
        for f in glob.glob(os.path.join(d, "*", "*", "*.json")):
            if not os.path.basename(f)[0].isdigit():
                continue
            try:
                for p in json.load(open(f, encoding="utf-8"))["program"]["players"]:
                    if p.get("playerCode"):
                        codes.add(str(p["playerCode"]))
            except (OSError, ValueError, KeyError):
                pass
    today = dt.date.today()
    todo = [c for c in sorted(codes) if c not in old or
            (today - dt.date.fromisoformat(old[c].get("at", "2000-01-01"))).days >= a.days]
    print(f"選手 {len(codes)}人 / 取得 {len(todo)}人", file=sys.stderr)
    cl = fetch.Client()
    for i, c in enumerate(todo):
        try:
            b = (cl.post("/race_info/Profile", {"playerCode": c}).get("body") or {})
            ch = b.get("characteristics") or {}
            num = lambda k: int(ch[k]) if str(ch.get(k) or "").isdigit() else None
            old[c] = {"course": COURSE.get(str(ch.get("course"))), "st": num("startPower"), "alone": num("runAlonePower"),
                      "catch": num("catchUpPower"), "wet": num("wetTrackSkill"), "at": today.isoformat()}
        except Exception as e:  # 1人失敗しても続ける
            print("失敗", c, e, file=sys.stderr)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write("// 選手の特徴 (公式プロフィール): course=走法 st=スタート力 alone=独走力 catch=追い上げ力 wet=湿走路 (1〜5)\n")
        f.write("(function (root) {\n  const P = " + json.dumps(old, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + ";\n"
                "  if (typeof module !== \"undefined\" && module.exports) module.exports = P;\n  else root.YOSOU_PLAYERS = P;\n"
                "})(typeof window !== \"undefined\" ? window : globalThis);\n")
    print("保存", len(old), file=sys.stderr)


if __name__ == "__main__":
    main()
