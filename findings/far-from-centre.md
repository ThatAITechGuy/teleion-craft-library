# Saw-tooth shadows in a close-up? Check how far the object is from the scene's centre

![Left: an instrument panel built 200 km from the centre, with saw-tooth shadows. Right: the same panel 40 m from the centre, with clean shadows.](far-from-centre.jpg)

*Left: built 200 km from the centre. Right: the same panel, 40 m from the centre. The two pictures come from different moments and render sizes.*

We built a small cockpit panel 200,000 m from the centre of a Blender scene to keep it away from everything else. Every button and dial then had comb-like shadow edges. Moving the panel near the centre removed them. Nothing else about the panel changed.

**Why.** Blender stores positions as 32-bit numbers. The farther from zero, the coarser the steps between them.

| Distance from the centre | Smallest step | One pixel in our test close-up |
|---|---|---|
| 2,000 m | 0.12 mm | 0.5 mm |
| 200,000 m | 15.6 mm | 0.5 mm |

**What to do.** Build close-up scenes near 0, 0, 0 and hide what you don't need. Move the distant world, not the close-up.

**Check it automatically.** [`format/shotcheck.py`](../format/shotcheck.py) compares the step size with the size of one pixel for each subject, and fails the shot when the step is more than a quarter of a pixel. In a test with the same object at 0, 2,000 and 200,000 m, it flagged only the last one. It raised no false alarm on the 20 shots of a real film.

Measured on 1 January 2027 with Blender 5.3.1.
