"""Is this real animation, or a slideshow?  python motion.py FRAMES_FOLDER plan.json      (also: import motion; motion.faults(...))

A slideshow is a still picture that is held, slid or zoomed. Real animation changes INSIDE the picture: things move against each other.
For each shot this takes pairs of rendered frames, finds the slide, zoom and turn that best explains the second from the first, removes it,
and looks at what is left. If almost nothing is left anywhere, the shot is a still photo with a moving frame.

!!! NEVER MAKE A FILM OUT OF STILLS. NEVER FILL A MISSING SHOT WITH A HELD PICTURE. A STORYBOARD IS NOT A VIDEO AND IS NEVER SHOWN AS ONE. !!!
"""
import glob, json, os, sys
import numpy as np
from PIL import Image, ImageFilter
W, H = 180, 320
def load(p): return np.asarray(Image.open(p).convert("L").resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.3)), np.float32) / 255
def warp(a, m):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); u, v = x - W / 2, y - H / 2; sx, sy = m[0] * u - m[1] * v + m[2] + W / 2, m[1] * u + m[0] * v + m[3] + H / 2; ok = (sx >= 0) & (sx < W - 1) & (sy >= 0) & (sy < H - 1); x0, y0 = np.clip(sx.astype(int), 0, W - 2), np.clip(sy.astype(int), 0, H - 2); fx, fy = sx - x0, sy - y0
    return a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x0 + 1] * fx * (1 - fy) + a[y0 + 1, x0] * (1 - fx) * fy + a[y0 + 1, x0 + 1] * fx * fy, ok
def left_over(a, b):
    """Share of the picture that a slide, zoom or turn of the first frame cannot explain."""
    m = np.array([1., 0., 0., 0.]); y, x = np.mgrid[0:H, 0:W].astype(np.float32); u, v = x - W / 2, y - H / 2
    for _ in range(25):
        w, ok = warp(a, m); gy, gx = np.gradient(w); e = b - w; J = np.stack([gx * u + gy * v, -gx * v + gy * u, gx, gy], -1)[ok]; r = e[ok]; k = 1 / (1 + (r / .03) ** 2); A = (J * k[:, None]).T @ J + 1e-6 * np.eye(4); d = np.linalg.solve(A, (J * k[:, None]).T @ r); m += d
        if np.abs(d * [W / 2, H / 2, 1, 1]).max() < .01: break
    w, ok = warp(a, m); ok[:4] = ok[-4:] = False; ok[:, :4] = ok[:, -4:] = False
    near = np.min([np.abs(b - np.roll(w, (i, j), (0, 1))) for i in (-1, 0, 1) for j in (-1, 0, 1)], axis=0)      # a one-pixel shimmer along edges is not movement
    return float((near[ok] > .03).mean()), float(np.abs(a - b).mean())
def faults(folder, plan, need=.0015):
    out = []
    for s in plan["shots"]:
        F = sorted(glob.glob(f"{folder}/{s['name']}_[0-9]*.[pj][np]g")); n = s["frames"]
        if len(F) < n: out.append(f"{s['name']}: {len(F)} of {n} frames exist. Render the rest; never hold a picture to fill the gap."); continue
        g = max(1, round(s["fps"] * .5)); I = [load(F[i]) for i in np.linspace(0, n - 1 - g, 4).astype(int)]; K = [load(F[i + g]) for i in np.linspace(0, n - 1 - g, 4).astype(int)]; L = [left_over(a, b) for a, b in zip(I, K)]; inside, change = max(q[0] for q in L), max(q[1] for q in L)
        if change < .0008: out.append(f"{s['name']}: nothing changes. This is a held still.")
        elif inside < need: out.append(f"{s['name']}: only the camera moves ({inside:.1%} of the picture changes by itself). This is a photo being slid or zoomed.")
    return out
def notes(plan, play=24):
    """Not a fault, but look closely: computed in-between frames tear needles, lamps, flames and anything that blinks."""
    return [f"{s['name']}: {s['fps']} real frames a second, played at {play}. Check blinking and fast parts, or render every frame." for s in plan["shots"] if s["fps"] < play]
if __name__ == "__main__":
    f = faults(sys.argv[1], json.load(open(sys.argv[2]))); print("MOTION PASS" if not f else f"MOTION FAIL: {len(f)} faults"); [print("MOTION  -", x) for x in f]; [print("MOTION  note -", x) for x in notes(json.load(open(sys.argv[2])))]; sys.exit(bool(f))
