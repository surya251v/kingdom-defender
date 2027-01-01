# Kingdom Defender

A 3D battle game you play with your whole body through the phone's front camera.
You are the king. Six rival kingdoms march on your fort in waves: foot soldiers, spearmen,
shield bearers, archers, horse riders, war elephants and their commanders. No guns: only swords,
bows, arrows and knives, in an old Indian battlefield setting.

## How to play

Prop the phone up, stand about two steps back with light in front of you, hold a stick, and press
**Start with my camera**.

| Move | What happens |
| --- | --- |
| Swing your stick | Sword slash. Faster swings hit harder. |
| Hands together, pull one back, hold still (or snap it forward) | Shoot an arrow |
| Flick your free hand out | Throw a knife |
| Both hands up in front of your face | Golden shield |
| Duck / jump (watch for the warnings) | Dodge high swings and elephant stomps |
| Lean or step sideways | Side-step and dodge arrows |
| Run in place | The king runs forward |
| Turn your shoulders | The king turns |
| Mouth wide open | Roar (a Maha Roar when the rage bar is full) |
| Fierce frown | The sword catches fire |
| Smile | Heal and rally your archers |
| Raise the sword high for a second | Call an arrow volley |
| Puff your cheeks | Blow the conch: the royal elephant charges |
| Eyebrows up, eyes wide | Hawk eyes: time slows |

There is also **Watch a demo** (a pretend player) and **Play with touch** (drag to swing, tap to shoot,
buttons for the rest; keyboard works too: arrows or WASD, space, R, H, C, T, V, F, G, X).

## Privacy

The camera picture is read on the device, frame by frame, by MediaPipe running in the browser.
It is never recorded, saved or uploaded.

## Notes

- Open it in Safari or Chrome from its own web address. Pages embedded in other apps usually block the camera.
- Everything the game needs is in this repository: three.js (MIT) in `lib/`, MediaPipe Tasks Vision
  (Apache 2.0) in `lib/` and its models in `models/`. Licences are in `lib/`.
- Tests: `node test/gesture-test.mjs` (every move detected from simulated landmarks) and
  `node test/sim-test.mjs normal 600` (a pretend player fights through the kingdoms).
