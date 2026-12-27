#!/usr/bin/env python3
"""オートレース公式サイト (autorace.jp) から本日の出走表・オッズを取得し、
予想アプリ (web/) が読む JSON を data/ に書き出す。

標準ライブラリだけで動く。GitHub Actions から数分おきに実行する想定。

  python3 fetch.py            # data/ に書き出す
  python3 fetch.py --out DIR  # 出力先を変える
"""
import argparse
import datetime as dt
import http.cookiejar
import json
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request

BASE = "https://autorace.jp"
UA = "Mozilla/5.0 (personal autorace yosou app)"
WAIT = 0.8          # リクエスト間隔(秒) サイトに負荷をかけないため
ODDS_AHEAD = 3      # 次のレースから何レース先までオッズを毎回取るか
FAR_ODDS_MIN = 15   # それより先のレースのオッズは何分おきに取り直すか
MAX_RACES = 12
KEEP_DAYS = 3       # これより古い日付のデータは消す
JST = dt.timezone(dt.timedelta(hours=9))


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.token = None

    def _open(self, req):
        time.sleep(WAIT)
        with self.opener.open(req, timeout=30) as r:
            return r.read().decode("utf-8")

    def refresh_token(self):
        html = self._open(urllib.request.Request(BASE + "/race_info/", headers={"User-Agent": UA}))
        m = re.search(r'name="csrf-token" content="([^"]+)"', html)
        if not m:
            raise RuntimeError("csrf-token が見つからない")
        self.token = m.group(1)

    def get(self, path):
        return json.loads(self._open(urllib.request.Request(BASE + path, headers={"User-Agent": UA})))

    def post(self, path, params, retry=2):
        if self.token is None:
            self.refresh_token()
        req = urllib.request.Request(
            BASE + path,
            data=json.dumps(params).encode(),
            headers={
                "User-Agent": UA,
                "Content-Type": "application/json",
                "X-CSRF-TOKEN": self.token,
                "X-Requested-With": "XMLHttpRequest",
                "Referer": BASE + "/race_info/",
            },
            method="POST",
        )
        try:
            return json.loads(self._open(req))
        except urllib.error.HTTPError as e:
            if e.code == 419 and retry > 0:  # トークン切れ
                self.refresh_token()
                return self.post(path, params, retry - 1)
            raise


# ---------- データを軽くする ----------

RACE_KEYS = ("raceDate", "placeName", "raceNo", "order", "raceTime", "trialTime",
             "stTime", "situationCode", "accidentName", "raceClassCode")


def slim_program(b):
    def slim_races(lst):
        return [{k: r.get(k) for k in RACE_KEYS} for r in lst or []]

    def cond(d):
        return {c: {"aveOrder": v.get("aveOrder"), "rate2": v.get("rate2")} for c, v in (d or {}).items() if v}

    return {
        "players": b.get("playerList") or [],
        "latest10": {c: slim_races(v) for c, v in (b.get("latest10List") or {}).items()},
        "stats90": b.get("latest90List") or {},
        "rate180": b.get("latest180List") or {},
        "win": b.get("winList") or {},
        "good5": cond(b.get("latest5GoodTrackList")),
        "wet5": cond(b.get("latest5WetTrackList")),
    }


def slim_odds(b):
    return {
        "final": b.get("statusCode") == 1,
        "updatedAt": (b.get("salesInfo") or {}).get("updateDate"),
        "tns": b.get("tnsOddsList") or {},
        "rtw": b.get("rtwOddsList") or {},
        "rt3": b.get("rt3OddsList") or {},
        "pop3": (b.get("popInfo") or {}).get("rt3", [])[:10],
        "expect": b.get("expectInfo") or {},
    }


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


def minutes_since(iso):
    try:
        return (dt.datetime.now(JST) - dt.datetime.fromisoformat(iso)).total_seconds() / 60
    except (TypeError, ValueError):
        return 1e9


def hold_date(t):
    """開催初日 + (開催日目 - 1) = その開催の今日の日付 (ミッドナイトの日付またぎにも強い)"""
    start = dt.date.fromisoformat(t["periodStartDate"])
    return (start + dt.timedelta(days=(t.get("paragraphday") or 1) - 1)).isoformat()


def load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def update_odds(cl, t, date, race, upcoming):
    """オッズを取り直して race に反映する"""
    res = cl.post("/race_info/Odds", {"placeCode": t["placeCode"], "raceDate": date, "raceNo": race["raceNo"]})
    prev_at = race.get("oddsAt")
    race["oddsAt"] = dt.datetime.now(JST).isoformat(timespec="seconds")
    if not upcoming:
        race["finalTried"] = True
    if res.get("result") == "Success" and res.get("body"):
        new = slim_odds(res["body"])
        # 確定オッズに置き換わる直前に、締切前に最後に取ったオッズを残す (買う時点のオッズでの検証用)。
        # 締切〜結果発表の間は「まだ終わっていないレース」扱いで確定オッズが来るので、状態によらずここで残す
        if new.get("final") and race.get("odds") and not race["odds"].get("final") and not race.get("oddsPre"):
            race["oddsPre"] = dict(race["odds"], fetchedAt=prev_at)
        race["odds"] = new
        # オッズ側の試走タイムが新しいことがあるので反映
        tt = {p["carNo"]: p.get("trialTime") for p in res["body"].get("playerList") or []}
        for p in race["program"]["players"]:
            if tt.get(p["carNo"]):
                p["trialRunTime"] = tt[p["carNo"]]


LOCK_MIN = 5  # 発走の何分前で予想 (に使うオッズ) を固定するか


def post_time(t, date):
    """今のレース (nowRaceNo) の発走時刻。ミッドナイトの 24:05 のような表記にも対応"""
    m = re.fullmatch(r"(\d{1,2}):(\d{2})", str(t.get("raceStartTime") or ""))
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2))
    base = dt.datetime.fromisoformat(date).replace(tzinfo=JST)
    pt = base + dt.timedelta(hours=h, minutes=mi)
    if pt < dt.datetime.now(JST) - dt.timedelta(hours=12):  # 日付をまたいだ 0:05 のような表記
        pt += dt.timedelta(days=1)
    return pt


def lock_check(t, date, race):
    """今のレースに発走時刻を記録し、発走 LOCK_MIN 分前を過ぎたらその時点のオッズを予想用に固定する"""
    if race.get("raceNo") != t.get("nowRaceNo") or race.get("result"):
        return
    pt = post_time(t, date)
    if pt is None:
        return
    race["postTime"] = pt.isoformat(timespec="minutes")
    now = dt.datetime.now(JST)
    if not race.get("oddsLock") and race.get("odds") and not race["odds"].get("final") and now >= pt - dt.timedelta(minutes=LOCK_MIN):
        race["oddsLock"] = dict(race["odds"], lockedAt=now.isoformat(timespec="seconds"))


def quick_odds(cl, out, ahead):
    """次の ahead レースのオッズだけを取り直す (1分おきの軽い更新。出走表・結果は通常の取得で)"""
    hold = cl.get("/race_info/XML/Hold/Today")
    n = 0
    for t in (hold.get("body") or {}).get("today") or []:
        if str(t.get("cancelFlg")) != "0":
            continue
        date = hold_date(t)
        result_no = t.get("resultRaceNo") or 0
        for no in range(result_no + 1, result_no + 1 + ahead):
            path = os.path.join(out, date, t["placeKey"], f"{no}.json")
            race = load_json(path)
            if race is None:
                break
            try:
                update_odds(cl, t, date, race, True)
                lock_check(t, date, race)
                write_json(path, race)
                n += 1
            except Exception as e:  # 1レースの失敗で止めない
                print("ERROR", t.get("placeName"), no, e, file=sys.stderr)
    idx = load_json(os.path.join(out, "index.json"))
    if idx:
        idx["updatedAt"] = dt.datetime.now(JST).isoformat(timespec="seconds")
        write_json(os.path.join(out, "index.json"), idx)
    print(f"OK quick odds={n}")


def fetch_venue(cl, t, out):
    date = hold_date(t)
    key = t["placeKey"]
    vdir = os.path.join(out, date, key)
    result_no = t.get("resultRaceNo") or 0
    races = []
    # 終わったレースの払戻 (結果がまだ無いレースがあるときだけ、1場1回)
    results = {}
    if result_no and any(not (load_json(os.path.join(vdir, f"{n}.json")) or {}).get("result") for n in range(1, result_no + 1)):
        res = cl.post("/race_info/RaceRefund", {"placeCode": t["placeCode"], "raceDate": date})
        for r in (res.get("body") or []) if res.get("result") == "Success" else []:
            sr = slim_result(r)
            if sr["rt3"] or sr["rtw"]:
                results[r["raceNo"]] = sr
    for no in range(1, MAX_RACES + 1):
        path = os.path.join(vdir, f"{no}.json")
        old = load_json(path)
        upcoming = no > result_no
        near = upcoming and no <= result_no + ODDS_AHEAD
        # 近いレースは毎回、先のレースは FAR_ODDS_MIN 分おき、終わったレースは確定オッズを1回だけ
        want_odds = near or (upcoming and minutes_since((old or {}).get("oddsAt")) >= FAR_ODDS_MIN) \
            or (not upcoming and old is not None and not (old.get("odds") or {}).get("final") and not old.get("finalTried"))
        trial_done = bool(old and any(p.get("trialRunTime") for p in old["program"]["players"]))
        # 出走表: 未取得 / 試走前の近いレース は取り直す
        need_prog = old is None or (near and not trial_done) or (upcoming and no == result_no + 1)
        race = old
        if need_prog:
            params = {"placeCode": t["placeCode"], "raceDate": date, "raceNo": no}
            res = cl.post("/race_info/Program", params)
            if res.get("result") != "Success" or not (res.get("body") or {}).get("playerList"):
                if old is None:
                    break  # このレース番号は無い (=最終レースの次)
            else:
                race = {
                    "placeCode": t["placeCode"], "placeKey": key, "placeName": t["placeName"],
                    "date": date, "raceNo": no,
                    "program": slim_program(res["body"]),
                    "odds": old.get("odds") if old else None,
                }
                for f in ("oddsPre", "oddsAt", "finalTried", "result", "oddsLock", "postTime", "raceName", "distance"):  # 出走表の取り直しで消さない
                    if old and f in old:
                        race[f] = old[f]
        if race is None:
            break
        if want_odds:
            update_odds(cl, t, date, race, upcoming)
        lock_check(t, date, race)
        race["grade"] = t.get("gradeName")
        if no in results:
            race["result"] = results[no]
        if no == t.get("nowRaceNo"):
            race["raceName"] = t.get("raceName")
            race["distance"] = t.get("distance")
        if upcoming or race.get("situationCode") is None:
            race["situationCode"] = t.get("situationCode")
        race["fetchedAt"] = dt.datetime.now(JST).isoformat(timespec="seconds") if (need_prog or want_odds) else race.get("fetchedAt")
        write_json(path, race)
        races.append({
            "raceNo": no,
            "hasOdds": bool(race.get("odds")),
            "trial": any(p.get("trialRunTime") for p in race["program"]["players"]),
            "done": not upcoming,
            "result": bool(race.get("result")),
        })
    return date, {
        "placeKey": key, "placeCode": t["placeCode"], "placeName": t["placeName"],
        "title": t.get("titleCsv") or t.get("title"), "grade": t.get("gradeName"),
        "nighter": t.get("nighterName"), "day": t.get("paragraphday"),
        "situationCode": t.get("situationCode"), "weather": t.get("weather"),
        "temp": t.get("temp"), "roadtemp": t.get("roadtemp"),
        "nowRaceNo": t.get("nowRaceNo"), "resultRaceNo": result_no,
        "startTime": t.get("raceStartTime"), "races": races,
    }


def cleanup(out, keep_dates):
    if not os.path.isdir(out):
        return
    cutoff = (dt.datetime.now(JST).date() - dt.timedelta(days=KEEP_DAYS)).isoformat()
    for name in os.listdir(out):
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", name) and name < cutoff and name not in keep_dates:
            shutil.rmtree(os.path.join(out, name), ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data")
    ap.add_argument("--quick", type=int, default=0, help="次の N レースのオッズだけ取り直す")
    args = ap.parse_args()
    cl = Client()
    if args.quick:
        return quick_odds(cl, args.out, args.quick)
    hold = cl.get("/race_info/XML/Hold/Today")
    venues, dates, errors = [], set(), []
    prev = (load_json(os.path.join(args.out, "index.json")) or {}).get("venues") or []
    for t in (hold.get("body") or {}).get("today") or []:
        if str(t.get("cancelFlg")) != "0":
            continue
        try:
            date, v = fetch_venue(cl, t, args.out)
            dates.add(date)
            v["date"] = date
            venues.append(v)
        except Exception as e:  # 1場の失敗で全体を止めない
            errors.append(f"{t.get('placeName')}: {e}")
            print("ERROR", t.get("placeName"), e, file=sys.stderr)
            # 一時的な失敗でその場がアプリから消えないよう、前回の内容を残す
            venues += [v for v in prev if v["placeKey"] == t.get("placeKey") and v.get("day") == t.get("paragraphday")]
    write_json(os.path.join(args.out, "index.json"), {
        "updatedAt": dt.datetime.now(JST).isoformat(timespec="seconds"),
        "venues": venues,
        "errors": errors,
    })
    cleanup(args.out, dates)
    print(f"OK venues={len(venues)} errors={len(errors)}")


if __name__ == "__main__":
    main()
