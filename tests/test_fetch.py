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
print("1回目リクエスト", n1, "/ 2回目", n2)
print("OK")
