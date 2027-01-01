# Is it animation, or a slideshow with a moving camera?

A still picture that is slid or zoomed looks busy to a simple "did the pixels change?" test. [`format/motion.py`](../format/motion.py) asks a better question: after removing the slide, zoom and turn that best explain the next frame, does anything inside the picture still move?

| What we tested | Share of the picture that moves by itself |
|---|---|
| Stills that were held or zoomed | 0.0% |
| Real animated shots from one film | 0.28% to 6.3% |
| Limit we use | 0.15% |

Run it on a folder of frames: `python format/motion.py FRAMES plan.json`. It prints `MOTION PASS`, or names each shot that fails.

**Limits.** The range comes from one film, so check the limit against your own work. A pass means something moves. It does not mean the movement is good.
