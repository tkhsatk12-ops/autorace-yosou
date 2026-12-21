#!/usr/bin/env python3
"""過去レースの出走表・確定オッズ・払戻結果を取得する (予想の答え合わせ用)

  python3 backfill.py --out hist --from 2026-11-01 --to 2026-12-20

1日1場につき 払戻1回 + レースごとに 出走表・オッズ の2回 通信する。取得済みはスキップ。
"""
import argparse
import datetime as dt
import json
import os
import sys

import fetch


def months(d0, d1):
    m = d0.replace(day=1)
    while m <= d1:
        yield m.strftime("%Y-%m")
        m = (m.replace(day=28) + dt.timedelta(days=4)).replace(day=1)


def slim_result(r):
    ri = r.get("refundInfo") or {}
    def lst(k):
        return (ri.get(k) or {}).get("list") or []
    return {
        "rtw": [[x["1thCarNo"], x["2thCarNo"], x["refund"], x.get("pop")] for x in lst("rtw")],
        "rt3": [[x["1thCarNo"], x["2thCarNo"], x["3thCarNo"], x["refund"], x.get("pop")] for x in lst("rt3")],
        "tns": [[x["carNo"], x["refund"], x.get("pop")] for x in lst("tns")],
        "absent": ri.get("absent") or [],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="hist")
    ap.add_argument("--from", dest="d0", required=True)
    ap.add_argument("--to", dest="d1", required=True)
    a = ap.parse_args()
    d0, d1 = dt.date.fromisoformat(a.d0), dt.date.fromisoformat(a.d1)
    cl = fetch.Client()
    days = []  # (date, placeCode, placeKey, placeName)
    for m in months(d0, d1):
        cal = cl.get(f"/race_info/XML/Calendar?date={m}")
        for v in cal.get("body") or []:
            for c in v.get("calendar") or []:
                if c.get("race") and d0.isoformat() <= c["date"] <= d1.isoformat():
                    days.append((c["date"], v["placeCode"], v["placeKey"], fetch.re.sub(r"\s", "", v["placeName"].replace("　", ""))))
    days = sorted(set(days), reverse=True)  # 新しい日から
    print(f"{len(days)} venue-days", flush=True)
    for i, (date, pc, pk, pn) in enumerate(days):
        vdir = os.path.join(a.out, date, pk)
        done_flag = os.path.join(vdir, "_done")
        if os.path.exists(done_flag):
            continue
        try:
            ref = cl.post("/race_info/RaceRefund", {"placeCode": pc, "raceDate": date})
            races = ref.get("body") or []
            if ref.get("result") != "Success" or not races:
                print(date, pk, "no result", flush=True)
                continue
            n = 0
            for r in races:
                no = r["raceNo"]
                path = os.path.join(vdir, f"{no}.json")
                if os.path.exists(path):
                    continue
                res = slim_result(r)
                if not res["rt3"] and not res["rtw"]:
                    continue  # 中止など
                p = cl.post("/race_info/Program", {"placeCode": pc, "raceDate": date, "raceNo": no})
                if p.get("result") != "Success" or not (p.get("body") or {}).get("playerList"):
                    continue
                o = cl.post("/race_info/Odds", {"placeCode": pc, "raceDate": date, "raceNo": no})
                ob = o.get("body") if o.get("result") == "Success" else None
                trial = {q["carNo"]: q.get("trialTime") for q in (ob or {}).get("playerList") or []}
                prog = fetch.slim_program(p["body"])
                for q in prog["players"]:
                    if not q.get("trialRunTime") and trial.get(q["carNo"]):
                        q["trialRunTime"] = trial[q["carNo"]]
                fetch.write_json(path, {
                    "placeCode": pc, "placeKey": pk, "placeName": pn, "date": date, "raceNo": no,
                    "program": prog, "odds": fetch.slim_odds(ob) if ob else None, "result": res,
                })
                n += 1
            os.makedirs(vdir, exist_ok=True)
            open(done_flag, "w").close()
            print(f"[{i + 1}/{len(days)}] {date} {pn} {n}R", flush=True)
        except Exception as e:
            print(date, pk, "ERROR", e, file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
