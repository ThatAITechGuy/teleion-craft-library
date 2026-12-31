"""Check a film script (JSON) against the house format.  python check.py film.json"""
import json, re, sys
JARGON = r"\b(wasm|webgl2?|pbr|gtao|leadr|agx|v\d|r\d{3}|gv\d|guard|0-import|draw calls?|tris?|lufs|sota|hyper-?real\w*|insane|crazy|killed|dead)\b"
def check(f):
    e = []; bad = lambda c, t: e.append(t) if c else None; S = f["shots"]
    bad(len(f["hook"].split()) > 6, f'hook has {len(f["hook"].split())} words; the limit is 6'); bad(S[0]["seconds"] < 1.5, "the first shot is too short to read the hook")
    for i, s in enumerate(S, 1):
        words = " ".join(str(s.get(k, "")) for k in ("headline", "note")) + " " + " ".join(h["label"] for h in s.get("halves", [])); n = len(words.split()); bad(n / 2.6 * 1.5 > s["seconds"] + .8, f"shot {i}: {n} words need about {n / 2.6 * 1.5:.1f} s, it has {s['seconds']} s")
        m = re.search(JARGON, words, re.I); bad(m, f"shot {i}: say '{m and m[0]}' in plain words"); bad(words.isupper(), f"shot {i}: use sentence case")
        if "halves" in s:
            a, b = s["halves"]; diff = [k for k in ("model", "surface", "light") if a.get(k) != b.get(k)]
            if (a.get("gait"), a.get("step"), a.get("load")) != (b.get("gait"), b.get("step"), b.get("load")): diff.append("motion")
            bad(len(diff) != 1, f"shot {i}: the halves differ in {diff or 'nothing'}; exactly one thing may differ"); bad(not s.get("change"), f"shot {i}: name the one change"); bad(len(s.get("change", "").split()) > 3, f"shot {i}: the change needs three words or fewer")
    bad(not f.get("close"), "missing the closing line"); bad(not f.get("credit"), "missing the credit"); return e
if __name__ == "__main__":
    e = check(json.load(open(sys.argv[1]))); print("\n".join(e) or "ok"); sys.exit(bool(e))
