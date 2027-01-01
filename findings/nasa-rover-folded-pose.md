# NASA's Perseverance model already contains the folded landing pose

Many animations show the rover landing with its camera mast standing up. In reality the mast and arm were folded during the landing and were raised later. You don't have to pose this by hand: the model carries it in its own animation.

We read the joint positions after importing NASA's `perseverance.glb` into Blender at 24 frames a second:

| Frame | Height of the camera head | Pose |
|---|---|---|
| 0 | 1.24 m | Mast lying flat, as during the landing |
| 24 | 1.91 m | Almost up |
| 48 | 1.92 m | Mast up, as during driving |

The arm stayed tucked at every frame we sampled.

**How to use it.** Go to frame 0, save each object's local transform, and only then clear the animation. Clearing it first leaves the pose to chance. That was our mistake.

**Limit.** The wheels are one fixed part in this model. In the real landing they swung down while the rover was being lowered, and the model has no joint for that.
