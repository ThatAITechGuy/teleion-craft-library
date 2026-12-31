#!/usr/bin/env python3
"""Find a module.  python3 search.py wet road reflections      add --json for tools and AI agents"""
import json, pathlib, sys
SAME = {"cars": "car", "auto": "car", "race": "racing", "plane": "aircraft", "airplane": "aircraft", "planes": "aircraft", "sr71": "sr-71", "blackbird": "sr-71", "reflections": "reflection", "mirror": "reflection", "shiny": "reflection", "rain": "wet", "puddles": "puddle", "textures": "texture", "surfaces": "surface", "materials": "surface", "material": "surface", "tires": "car", "wheels": "car", "lowpoly": "blocky", "toy": "blocky", "videos": "video", "comparison": "compare"}
def find(words, limit=6):
    q = [SAME.get(w.lower().strip("?,."), w.lower().strip("?,.")) for w in words if len(w) > 1]; out = []
    for m in json.loads((pathlib.Path(__file__).parent / "catalog.json").read_text())["modules"]:
        t, name, body = [x.lower() for x in m["tags"]], m["name"].lower(), m["what"].lower(); s = sum(4 * (w in name.split()) + 3 * (w in t) + (w in body) for w in q); out.append((s - 2 * (m["status"] != "good") if s else 0, m))
    return [m for s, m in sorted(out, key=lambda x: -x[0]) if s > 0][:limit]
if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--json"]; r = find(a)
    if "--json" in sys.argv: print(json.dumps(r, indent=1))
    else: print("\n\n".join(f"{m['name']}{'' if m['status'] == 'good' else '  [NEEDS WORK]'}\n  {m['what']}\n  {m.get('source', '') + '/blob/main/' if 'source' in m else ''}{m['file']}\n  {m['use']}" for m in r) or "Nothing found. Try one plain word, such as car, road or jet.")
    sys.exit(not r)
