# Teleion Craft Library

Tested parts for making 3D that doesn't look like stacked boxes: aircraft skin, car paint, wet roads, vehicle physics, whole jets, a quality gate and fair side-by-side films.

![Apex jet](previews/apex-jet.png)

The library has 20 modules, free to use under the MIT licence unless a module says otherwise. It also has a check that inspects each shot in the 3D scene before you render it, and a test that tells real animation from a slideshow.

[Open the gallery](https://thataitechguy.github.io/teleion-craft-library/gallery.html)

## Find what you need

```bash
python3 search.py wet road reflections
python3 search.py --json aircraft titanium     # for scripts and AI agents
```

`catalog.json` lists every module with a line of code to start from. It also points to modules in our other repositories.

## Stop blocky models

```js
import { inspect } from './modules/blocky-gate.js';
const { pass, score, faults } = inspect(model);
// "100% of the surface is plain boxes. Bevel, loft or replace them."
```

A car made of six boxes scores 0. The Apex jet scores 100. **The gate can be fooled.** It gave 85 to our own GT coupe, which has a floating roof, so that model sits in `needs-work`. Always look at the model yourself.

## Make a fair side by side

Both halves share one camera, one clock and one crop, and only one thing may differ. The checker refuses anything else.

```bash
python3 format/check.py format/three-fixes.json
python3 -m http.server 8000 &
node tools/capture.mjs 'http://127.0.0.1:8000/compare.html?film=format/three-fixes.json' film.mp4
```

The rules for hooks, wording and layout are in [HOUSE_FORMAT.md](format/HOUSE_FORMAT.md). `capture.mjs` needs Node 22 or newer, FFmpeg and Google Chrome at its usual macOS location.

## Check shots before rendering

`format/shotcheck.py` runs inside Blender and needs no pictures. You write a short contract for each shot:

```python
contracts = {"hook": dict(
    whole={"the jet": jet},                      # never cut off by the frame
    see={"the smoke trail": (trail, .5, 250)},   # at least half visible, 250 pixels long
    clear={"the jet": jet},                      # not behind the captions
    fact={"more than two miles away": lambda: distance() > 3704})}
faults = check(scene, camera, pose, contracts)
```

On an 18-shot film it took about 30 seconds and found six framing faults we had missed by eye. We then broke four shots on purpose, and it caught all four. It can't judge beauty or sense, so still watch the film.

## Refuse slideshows

`format/motion.py` looks at pairs of rendered frames, removes whatever a slide, zoom or turn of the picture can explain, and measures what is left. A held still and a zoomed photo both left 0.0%. Our real 3D shots left 0.3% to 6%. It needs NumPy and Pillow.

```bash
python3 format/motion.py frames plan.json
```

## Run it in a container

```bash
docker build -t craft-library . && docker run -p 8000:8000 craft-library
```

Then open http://localhost:8000/gallery.html. The build runs the catalog tests. We haven't been able to test the container itself yet.

## Notes

The modules came out of larger studio projects, and `modules/provenance.json` records which. Three.js 0.188 is loaded from a public CDN. All models here are original designs.

MIT licence.

## Findings

Short pages with what we measured while making films with this library:

- [Saw-tooth shadows far from the scene's centre](findings/far-from-centre.md)
- [Telling animation from a slideshow](findings/slideshow-or-animation.md)
- [Where computed in-between frames break](findings/in-between-frames.md)
- [The folded landing pose inside NASA's rover model](findings/nasa-rover-folded-pose.md)
- [What outside reviewers caught after our checks passed](findings/outside-reviewers.md)
