# Computed in-between frames tear blinking lights and fast needles

Rendering 12 frames a second and letting FFmpeg's `minterpolate` compute the rest saves half the rendering. In one of our films it looked fine on slow shots. A reviewer who went through the frames found where it broke:

| What was on screen | What the computed frame showed |
|---|---|
| A warning light switching on or off | A grey, torn ghost of the light for one frame |
| A sweeping instrument needle | Two needles, or a needle crossing itself |
| A tiny bright dot crossing the sky | Two faint specks, so the dot flickered |
| Engine flames | Sharp on one frame, smeared on the next |

**What to do.** Render every frame for shots that have anything blinking, thin, tiny or fast. Use computed frames only for slow, solid movement, and look at three neighbouring frames before trusting them.

[`format/motion.py`](../format/motion.py) lists every shot that has fewer real frames than the film plays, so you know where to look.

**Limits.** One film, one interpolation setting (`mci`, `aobmc`, `bidir`). Other tools may do better.
