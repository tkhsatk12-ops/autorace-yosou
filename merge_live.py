#!/usr/bin/env python3
"""アプリが取った当日データ (締切前オッズ oddsPre 付き) を過去データ (hist) に移す。

  python3 merge_live.py LIVE_DATA_DIR HIST_DATA_DIR

結果が入った昨日以前のレースだけ。hist に同じレースがあれば oddsPre だけ足す。
"""
import datetime as dt
import os
import sys

import fetch


def main():
    src, dst = sys.argv[1], sys.argv[2]
    today = dt.datetime.now(fetch.JST).date().isoformat()
    added = merged = 0
    for date in sorted(os.listdir(src)):
        if not (len(date) == 10 and date < today and os.path.isdir(os.path.join(src, date))):
            continue
        for pk in os.listdir(os.path.join(src, date)):
            vdir = os.path.join(src, date, pk)
            for f in os.listdir(vdir):
                if not f[0].isdigit():
                    continue
                race = fetch.load_json(os.path.join(vdir, f))
                if not race or not race.get("result") or not (race.get("odds") or {}).get("final"):
                    continue
                out = os.path.join(dst, date, pk, f)
                old = fetch.load_json(out)
                if old is None:
                    fetch.write_json(out, race)
                    added += 1
                elif any(race.get(k) and not old.get(k) for k in ("oddsPre", "oddsLock")):
                    for k in ("oddsPre", "oddsLock"):
                        if race.get(k) and not old.get(k):
                            old[k] = race[k]
                    fetch.write_json(out, old)
                    merged += 1
    print(f"当日データから追加 {added}レース / 締切前オッズを追記 {merged}レース")


if __name__ == "__main__":
    main()
