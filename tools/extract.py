"""One-time extraction from the original studios. Records where each module came from."""
import pathlib, re, hashlib, json
H = pathlib.Path.home(); N = H / "Neural-Scene-Lab/observatory"; M = pathlib.Path(__file__).parent.parent / "modules"; M.mkdir(exist_ok=True)
rd = lambda p: (N / p).read_text() if not str(p).startswith("/") else pathlib.Path(p).read_text()
def cut(t, name):
    """Take one top-level function with its comment block."""
    m = re.search(r"(?:/\*\*(?:(?!\*/)[\s\S])*\*/\n)?(?:export )?(?:async )?function " + name + r"\b", t); i = m.start(); k = t.index("{", t.index(")", m.end())); d = 0
    # skip destructured default arguments: the body starts at the first "{" after the parameter list closes
    p = t.index("(", m.end() - 1); d = 0
    for k in range(p, len(t)):
        d += (t[k] == "(") - (t[k] == ")")
        if d == 0: break
    k = t.index("{", k); d = 0
    for e in range(k, len(t)):
        d += (t[e] == "{") - (t[e] == "}")
        if d == 0: return t[i:e + 1] + "\n\n"
T = "import * as THREE from 'three';\n\n"; log = {}
def put(name, body, src): (M / name).write_text(body); log[name] = {"from": src, "sha256": hashlib.sha256(body.encode()).hexdigest()[:16]}
w = rd("cinema_real_assets/wet_noir_coupe/src/pbr_materials.js"); help_ = "".join(cut(w, f) for f in re.findall(r"^function (\w+)", w, re.M) if f in ("hash2", "tileableNoise2D", "fbmTileable"))
put("car-paint.js", T + help_ + cut(w, "createCarPaintMicroNormal") + cut(w, "attachLeadrRoughnessBroadening"), "wet_noir_coupe")
put("wet-road.js", T + help_ + cut(w, "createRoadPuddleMask"), "wet_noir_coupe"); put("contact-shadow.js", T + cut(w, "createChassisContactShadowTexture"), "wet_noir_coupe")
s = rd("cinema_real_assets/skunkworks_real_cad/src/materials.js"); put("aircraft-skin.js", s.replace(cut(s, "loadPolyHavenPBRSet").rstrip(), ""), "skunkworks_real_cad")
c = rd("cinema_real_assets/carrier_fleet_airwing_cinema/src/materials.js"); put("creased-normals.js", T + cut(c, "computeSmoothCreasedNormals"), "carrier_fleet_airwing_cinema"); 
g = rd("aaa_studio/tokyo_midnight_engine/src/car_builder.js"); p = rd("aaa_studio/tokyo_midnight_engine/src/pbr_textures.js"); put("gt-coupe.js", g.replace("import { applyLEADRDetailShader } from './pbr_textures.js';", "") + "\n" + cut(p, "applyLEADRDetailShader").replace("export ", ""), "tokyo_midnight_engine")
j = rd("aaa_studio/storm_carrier_v2/src/f27_apex_jet.js"); q = rd("aaa_studio/storm_carrier_v2/src/pbr_textures.js"); put("apex-jet.js", j.replace("import { applyMicroLeadrHook } from './pbr_textures.js';", "") + "\n" + cut(q, "applyMicroLeadrHook").replace("export ", ""), "storm_carrier_v2")
put("drift-car-physics.js", rd(str(H / "projects/wave17-next-frontier-20261230/physics_vehicle_sandbox_3d/rigid_body_vehicle_engine.js")), "wave17 physics_vehicle_sandbox_3d")
(M / "provenance.json").write_text(json.dumps(log, indent=1) + "\n"); print({k: len((M / k).read_text().splitlines()) for k in log})
