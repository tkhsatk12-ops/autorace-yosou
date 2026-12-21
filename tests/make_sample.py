"""保存済みの API 応答から web/sample/ にデモ用データを作る (fetch.py の変換を使う)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import fetch

src = sys.argv[1]
out = sys.argv[2]
prog = json.load(open(os.path.join(src, "Program.json"), encoding="utf-8"))["body"]
odds = json.load(open(os.path.join(src, "Odds.json"), encoding="utf-8"))["body"]
race = {"placeCode": 5, "placeKey": "iizuka", "placeName": "飯塚", "date": "2026-12-21", "raceNo": 8,
        "raceName": "予選", "distance": 3100, "situationCode": 1, "fetchedAt": "2026-12-21T23:32:40+09:00",
        "program": fetch.slim_program(prog), "odds": fetch.slim_odds(odds)}
fetch.write_json(os.path.join(out, "2026-12-21/iizuka/8.json"), race)
fetch.write_json(os.path.join(out, "index.json"), {"updatedAt": "2026-12-21T23:32:40+09:00", "sample": True, "errors": [],
  "venues": [{"placeKey": "iizuka", "placeCode": 5, "placeName": "飯塚", "title": "飯塚ミッドナイトオートレース", "grade": "普通開催",
    "nighter": "ミッドナイト", "day": 2, "situationCode": 1, "weather": "曇", "temp": "7.0", "roadtemp": "9.0",
    "nowRaceNo": 8, "resultRaceNo": 7, "startTime": "23:45", "date": "2026-12-21",
    "races": [{"raceNo": 8, "hasOdds": True, "trial": True, "done": False}]}]})
print(os.path.getsize(os.path.join(out, "2026-12-21/iizuka/8.json")), "bytes")
