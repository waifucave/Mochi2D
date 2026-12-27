# Sample models

## `rosette/` — Rosette

[Rosette](rosette/Rosette.model3.json) is the default sample in the viewer
and the embed, PixiJS and Node examples. Her model and artwork are
distributed under the [MIT License](rosette/LICENSE.txt).

![Rosette turning, winking and changing expressions in Mochi2D](../docs/images/rosette-expressions.png)

Run `npm run dev` and [open Rosette](http://localhost:5173/?model=samples/rosette/Rosette.model3.json).
Double-click a file in **Resources** to play it. Try **HeadTurn** under
**Motions › Turn**, then **Glare** or **Crimson** under **Expressions**.
**Ornaments** adds the floating bow, chains and hearts.

![DeathStare, HollowShock and Lunatic on Rosette](../docs/images/rosette-lighting.png)

From left to right, **DeathStare** has glowing violet rings, **HollowShock**
raises the lower eyelids around pale blue irises, and **Lunatic** pairs a
crooked smile with a nearly level gaze. Switch between them during a motion to
see the light move with her face. Each expression keeps the blink and lip
sync controls active. The earlier red-eyed DeathStare is now **Crimson**.

The viewer and examples start Rosette with the physics at rest. In a
custom MochiView, use `runtime: { animation: { settle: true } }` so the
hair, eyelids and skirt start in place before the first movement.

The folder contains a version 4 `.moc3`, two 4096 × 4096 textures, display
names, physics, ten motions and fifteen expressions, including Ornaments.
The rig has 135 parameters and 203 drawables. It uses the EyeBlink and LipSync groups
and has four hit areas. The 5120 × 4096 canvas leaves room for movement
around the portrait. The viewer fits the pose above its playback controls.

To include Rosette in a static viewer, run
`npm run build:static -- --models samples/rosette`. Serve `dist/viewer/`
and use `?model=rosette/Rosette.model3.json` to open her at startup.

## `mochi/` — «Mochi»

A small model to try: `mochi.model3.json`, `mochi.moc3` (version 5), its texture, display info,
physics for the front hair and a three-second idle motion. Its parameters use the usual IDs
(`ParamAngleZ`, `ParamEyeLOpen`, `ParamEyeROpen`, `ParamMouthOpenY`, `ParamHairFront`), and its
settings name the EyeBlink and LipSync groups. It uses neither glue nor blend shapes.

It is the example model of Mochi Maker's getting-started guide, copied unchanged from Mochi
Maker's `samples/mochi/`. Mochi Maker's own code draws its art and builds and exports it; no
third-party art or model is involved. It is under the MIT License, like the rest of this
repository.
