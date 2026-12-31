import json, pathlib, subprocess, sys
R = pathlib.Path(__file__).parent.parent; sys.path.insert(0, str(R)); sys.path.insert(0, str(R / "format")); from search import find; from check import check
C = json.loads((R / "catalog.json").read_text())["modules"]
for m in C: assert "source" in m or (R / m["file"]).exists(), m["file"]
for q, want in {"car paint": "Car paint", "wet road reflections": "Wet road", "SR71 titanium surface": "Aircraft skin", "car racing physics": "Drift car physics", "low effort blocky": "Blocky gate", "side by side video": "Side-by-side films"}.items(): assert find(q.split())[0]["name"] == want, (q, find(q.split())[0]["name"])
good = json.loads((R / "format/three-fixes.json").read_text()); assert check(good) == []
bad = json.loads(json.dumps(good)); bad["shots"][0]["halves"][1]["light"] = "flat"; assert any("exactly one thing" in e for e in check(bad)); bad["hook"] = "This insane trick will change how you render forever"; assert any("hook" in e for e in check(bad))
print("ok", len(C), "modules")
