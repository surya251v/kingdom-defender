# Kingdom Defender

> Also in this repository: **Rampart Rush**, a camera running game: [play it](https://surya251v.github.io/kingdom-defender/rampart-rush/) ([about](rampart-rush/README.md)).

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
| Raise your free (left) hand in front of you | The dhaal shield in the king's left hand blocks |
| Duck / jump (watch for the warnings) | Dodge high swings and elephant stomps |
| Lean or step sideways | Side-step and dodge arrows |
| Run or march on the spot (move your legs) | The king runs forward |
| Turn your shoulders | The king turns |
| Mouth wide open | Roar (a Maha Roar when the rage bar is full) |
| Fierce frown | The sword catches fire |
| Smile | Heal and rally your archers |
| Raise the sword high for a second | Call an arrow volley |
| Puff your cheeks | Blow the conch: the royal elephant charges |
| Eyebrows up, eyes wide | Hawk eyes: time slows |
| Knock out 5 enemies | A power: first the Garuda Leap (giant jumps that shake the ground), then a royal dinosaur to ride, and so on |

The king's face, shown in the corner, copies your expressions (eyes, blinks, brows, smile, open mouth, puffed cheeks).
Whoever stands in front of the camera is the king (the biggest, most central person if there are several).

**King and Queen (2 players):** tap the pink button on the start screen. Two people stand side by side, a little apart.
Whoever is on the left of the picture is the king, whoever is on the right is the queen. Both bodies, hands and faces
are tracked at the same time, each person drives their own hero, enemies go after both, and you share one health bar
(150) and one score. If one of you steps out, the other keeps fighting; the game waits only when nobody is in view.

**TV:** turn the phone sideways (landscape) and cast or mirror it to the TV; the game fills the whole screen.
After you turn the phone, the game finds your standing spot again by itself. The full-screen button also keeps
the screen turned the way it is, where the browser allows it (Android Chrome; on iPhone use Add to Home Screen).

There is also **Watch a demo** (a pretend player) and **Play with touch** (drag to swing, tap to shoot,
buttons for the rest; keyboard works too: arrows or WASD, space, R, H, C, T, V, F, G, X).

## Privacy

The camera picture is read on the device, frame by frame, by MediaPipe running in the browser.
It is never recorded, saved or uploaded.

## Notes

- Open it in Safari or Chrome from its own web address. Pages embedded in other apps usually block the camera.
- Everything the game needs is in this repository: three.js (MIT) in `lib/`, MediaPipe Tasks Vision
  (Apache 2.0) in `lib/` and its models in `models/`. Licences are in `lib/`.
- Tests (run `npm i --no-save three@0.188.0` first): `node test/camera-path-test.mjs
node test/two-player-test.mjs 240   # king and queen: two pretend players in one picture` (camera-shaped frames keep the king following you), `node test/gesture-test.mjs` (every move detected from simulated landmarks) and
  `node test/sim-test.mjs normal 600` (a pretend player fights through the kingdoms).
