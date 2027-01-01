"""Shot contracts: say what a shot must show, and check it in the 3D scene BEFORE rendering. No pictures needed, seconds per film.

Every rule here exists because a finished-looking shot once broke it:
  whole     the subject is cut off by the frame             (a jet lost its tail in three shots)
  see       something the narration names cannot be seen    (the missile was outside the frame in its own opening)
  size      the subject is too small to notice, or fills everything
  clear     the subject sits under the captions
  steady    the picture jumps between two rendered frames, so smoothing would smear it
  touch     something stands in the air or sinks in the ground (a jet lay on its belly)
  fact      a distance or number the narration states       (an explosion was far too big and close)

    from shotcheck import check
    faults = check(scene, camera, pose, contracts)     # pose(shot, u) puts the scene at moment u (0..1)
    report(faults)                                     # prints SHOTCHECK PASS, or every fault
"""
import math
from mathutils import Vector
CAPTION = (.17, .27)       # share of the height, from the bottom, where captions sit

def points(objs, most=260):
    out = []
    for o in objs:
        if o.type != "MESH" or o.hide_render: continue
        v = o.data.vertices; step = max(1, len(v) // max(8, most // max(1, len(objs)))); out += [o.matrix_world @ v[i].co for i in range(0, len(v), step)]
    return out
def to_screen(cam, scene, p):
    """0..1 across and up; depth below zero is behind the camera."""
    q = cam.matrix_world.inverted() @ p; w, h = scene.render.resolution_x, scene.render.resolution_y; d = cam.data; t = d.sensor_height / 2 / d.lens if d.sensor_fit == "VERTICAL" else d.sensor_width / 2 / d.lens * h / max(w, h); z = -q.z
    return (.5 + q.x / z / t / 2 * h / w, .5 + q.y / z / t / 2, z) if z > 1e-6 else (9., 9., z)
def box(cam, scene, objs):
    s = [to_screen(cam, scene, p) for p in points(objs)]
    return (min(a[0] for a in s), min(a[1] for a in s), max(a[0] for a in s), max(a[1] for a in s)) if s else None
def seen(cam, scene, dg, objs, names):
    """Share of the subject that is in the frame with nothing in front of it."""
    P = points(objs, 90); hit = 0; o = cam.matrix_world.translation
    for p in P:
        x, y, z = to_screen(cam, scene, p)
        if z <= 0 or not (0 <= x <= 1 and 0 <= y <= 1): continue
        d = p - o; ok, at, _, _, ob, _ = scene.ray_cast(dg, o, d.normalized(), distance=d.length * .9995); hit += (not ok) or ob.name in names or (at - p).length < d.length * .004
    return hit / max(1, len(P))
def check(scene, cam, pose, contracts, frames=None):
    import bpy
    faults = []
    for shot, c in contracts.items():
        bad = lambda u, t: faults.append(f"{shot} at {u:.0%}: {t}"); last = {}; n = (frames or {}).get(shot, 60)
        for u in c.get("at", (0., .5, 1.)):
            pose(shot, u)
            for o in scene.objects:
                if o.type == "MESH" and o.hide_viewport != o.hide_render: o.hide_viewport = o.hide_render
            bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); m = c.get("margin", .015)
            for name, objs in c.get("whole", {}).items():
                b = box(cam, scene, objs())
                if not b: bad(u, f"{name} is not in the scene"); continue
                cut = [w for w, k in (("left", b[0] < m), ("bottom", b[1] < m), ("right", b[2] > 1 - m), ("top", b[3] > 1 - m)) if k]
                if cut: bad(u, f"{name} is cut off at the {' and '.join(cut)}")
            for name, (objs, share, pixels) in c.get("see", {}).items():
                O = objs(); b = box(cam, scene, O)
                if not b: bad(u, f"{name} is not in the scene"); continue
                s = seen(cam, scene, dg, O, {o.name for o in O}); px = max((min(b[2], 1) - max(b[0], 0)) * scene.render.resolution_x, (min(b[3], 1) - max(b[1], 0)) * scene.render.resolution_y)
                if s < share: bad(u, f"only {s:.0%} of {name} can be seen; it needs {share:.0%}")
                elif px < pixels: bad(u, f"{name} is {px:.0f} pixels long; it needs {pixels}")
            for name, (objs, lo, hi) in c.get("size", {}).items():
                b = box(cam, scene, objs()); s = max(b[2] - b[0], b[3] - b[1]) if b else 0
                if not lo <= s <= hi: bad(u, f"{name} fills {s:.0%} of the frame; it should be {lo:.0%} to {hi:.0%}")
            for name, objs in c.get("clear", {}).items():
                b = box(cam, scene, objs()); over = max(0, min(b[3], CAPTION[1]) - max(b[1], CAPTION[0])) / max(1e-6, b[3] - b[1]) if b else 0
                if over > .25: bad(u, f"{over:.0%} of {name} is behind the captions")
            for name, (objs, ground, slack) in c.get("touch", {}).items():
                z = min(p.z for p in points(objs(), 4000)) - ground()
                if abs(z) > slack: bad(u, f"{name} is {abs(z):.2f} m {'above' if z > 0 else 'inside'} the ground")
            for text, test in c.get("fact", {}).items():
                if not test(): bad(u, f"does not match the narration: {text}")
        for name, objs in c.get("steady", {}).items():
            for k in range(0, n - 1, max(1, n // 6)):
                q = []
                for f in (k, k + 1): pose(shot, f / (n - 1)); bpy.context.view_layer.update(); b = box(cam, scene, objs()); q.append(((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) if b else (0, 0))
                j = math.hypot((q[1][0] - q[0][0]) * scene.render.resolution_x, (q[1][1] - q[0][1]) * scene.render.resolution_y)
                if j > c.get("jump", 45): bad(k / (n - 1), f"{name} moves {j:.0f} pixels in one frame"); break
    return faults
def report(faults):
    """Print the result. Other tools look for the exact words SHOTCHECK PASS, so don't change them."""
    print("SHOTCHECK PASS" if not faults else f"SHOTCHECK FAIL: {len(faults)} faults", flush=True)
    for f in faults: print("SHOTCHECK  -", f, flush=True)
    return not faults
