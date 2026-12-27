"""fetch.py の流れをネットに出ずに確認する (保存済み応答を返すモック)"""
import json, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import fetch
src = sys.argv[1]
P = json.load(open(os.path.join(src, "Program.json"), encoding="utf-8"))
O = json.load(open(os.path.join(src, "Odds.json"), encoding="utf-8"))
HOLD = {"result": "Success", "body": {"date": "2026-12-21 23:30:14", "today": [
  {"placeCode": 5, "placeKey": "iizuka", "placeName": "飯塚", "periodStartDate": "2026-12-20", "paragraphday": 2,
   "cancelFlg": "0", "nowRaceNo": 8, "resultRaceNo": 7, "situationCode": 1, "distance": 3100, "raceName": "予選"}]}}
calls = []
class Mock(fetch.Client):
    def get(self, path): return HOLD
    def post(self, path, params, retry=2):
        calls.append((path, params.get("raceNo")))
        if path.endswith("RaceRefund"): return {"result": "Success", "body": []}
        if params["raceNo"] > 10: return {"result": "Failure", "errors": [{"code": "x"}], "body": []}
        return P if path.endswith("Program") else O
fetch.Client = Mock
fetch.WAIT = 0
out = tempfile.mkdtemp()
sys.argv = ["fetch.py", "--out", out]
fetch.main()
n1 = len(calls); fetch.main(); n2 = len(calls) - n1
idx = json.load(open(os.path.join(out, "index.json"), encoding="utf-8"))
v = idx["venues"][0]
assert v["date"] == "2026-12-21", v["date"]
assert [r["raceNo"] for r in v["races"]] == list(range(1, 11))
assert all(r["hasOdds"] for r in v["races"] if r["raceNo"] in (8, 9, 10))
r8 = json.load(open(os.path.join(out, "2026-12-21/iizuka/8.json"), encoding="utf-8"))
assert r8["situationCode"] == 1 and r8["odds"]["rt3"] and r8["raceName"] == "予選"
# 締切後・結果前 (まだ upcoming 扱い) に確定オッズが来たら、その前のオッズを oddsPre に残す
import copy
O_pre = copy.deepcopy(O); O_pre["body"]["statusCode"] = 0
O_fin = copy.deepcopy(O); O_fin["body"]["statusCode"] = 1
cur = {"o": O_pre}
class Mock2(Mock):
    def post(self, path, params, retry=2):
        r = Mock.post(self, path, params, retry)
        return cur["o"] if path.endswith("Odds") and params["raceNo"] <= 10 else r
fetch.Client = Mock2
out2 = tempfile.mkdtemp(); sys.argv = ["fetch.py", "--out", out2]
fetch.main()
cur["o"] = O_fin; fetch.main()
r8 = json.load(open(os.path.join(out2, "2026-12-21/iizuka/8.json"), encoding="utf-8"))
assert r8["odds"]["final"] and r8.get("oddsPre") and not r8["oddsPre"]["final"], r8.get("oddsPre", {}).keys()
fetch.main()
r8b = json.load(open(os.path.join(out2, "2026-12-21/iizuka/8.json"), encoding="utf-8"))
assert r8b["oddsPre"] == r8["oddsPre"]
# 1分おきの軽い更新: 次の2レースのオッズだけ取り直す
fetch.Client = Mock
c0 = len(calls); sys.argv = ["fetch.py", "--out", out, "--quick", "2"]; fetch.main()
q = calls[c0:]
assert [c for c in q if c[0].endswith("Odds")] == [("/race_info/Odds", 8), ("/race_info/Odds", 9)], q
assert not any(c[0].endswith("Program") for c in q)
# 発走5分前を過ぎたら、その時点のオッズを予想用に固定する
import datetime as dt
now = dt.datetime.now(fetch.JST); today = now.date().isoformat()
def T(mins):
    pt = now + dt.timedelta(minutes=mins)
    hh = pt.hour + (24 if pt.date() > now.date() else 0)
    return {"nowRaceNo": 3, "raceStartTime": f"{hh}:{pt.minute:02d}"}
r = {"raceNo": 3, "odds": {"final": False, "tns": {"1": "2.0"}}}
fetch.lock_check(T(10), today, r); assert "oddsLock" not in r and r["postTime"]
fetch.lock_check(T(4), today, r); assert r["oddsLock"]["tns"] == {"1": "2.0"} and r["oddsLock"]["lockedAt"]
r["odds"] = {"final": False, "tns": {"1": "3.0"}}
fetch.lock_check(T(2), today, r); assert r["oddsLock"]["tns"] == {"1": "2.0"}   # 一度固定したら変えない
r2 = {"raceNo": 4, "odds": {"final": False}}; fetch.lock_check(T(1), today, r2); assert "oddsLock" not in r2  # 今のレース以外は触らない
# 今のレースが先へ進んだあとに出走表を取り直しても、距離とレース名は消えない
fetch.Client = Mock2; cur["o"] = O_pre; H0 = HOLD["body"]["today"][0]; H0["nowRaceNo"] = 9
sys.argv = ["fetch.py", "--out", out]; fetch.main()
r8 = json.load(open(os.path.join(out, "2026-12-21/iizuka/8.json"), encoding="utf-8"))
assert r8["distance"] == 3100 and r8["raceName"] == "予選"
# 1場の取得に失敗しても、その場は前回の内容で残る
class Broken(Mock):
    def post(self, *a, **k): raise OSError("x")
fetch.Client = Broken; fetch.main()
idx = json.load(open(os.path.join(out, "index.json"), encoding="utf-8"))
assert idx["errors"] and [v["placeKey"] for v in idx["venues"]] == ["iizuka"]
print("1回目リクエスト", n1, "/ 2回目", n2)
print("OK")
