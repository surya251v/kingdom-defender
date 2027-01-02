# Rampart Rush

A 3D running game you play with your whole body through the phone's front camera, and a workout at the same time.
You are a palace messenger racing along the sandstone walls of a lake fort at sunset, with a tiger on your heels.

Play: https://surya251v.github.io/kingdom-defender/rampart-rush/

## How to play

Turn the phone sideways, prop it up at about waist height, step back 2 to 3 steps so your head, hips and knees
are in the picture, and press **Start with my camera**. Hold still for a moment while the game finds you.

| Move | What happens |
| --- | --- |
| Run on the spot | The runner runs at full speed. Stop and the tiger catches up |
| Jump (or raise both hands) | Jump over hurdles and broken gaps in the wall |
| Duck or squat | Slide under hanging beams; stay down to keep sliding |
| Lean or step left / right | Change lanes to get round the stone lamp pillars |

Big words on the screen (JUMP, DUCK, LEAN LEFT) tell you what is coming. Hitting something lets the tiger close in;
two hits close together and it catches you. Speed rises the longer you run. Coins are 10 points, green gems 50.

Your workout (running time, steps, jumps, squats and a rough calorie estimate) is shown while you play and at the
end of each run, and the day's totals are on the menu. The calorie figure is only an estimate.

Also playable with touch (swipe) or keys (arrows, space), and there is a demo. Picture: Auto (adjusts to keep it
smooth), Sharpest, or Fastest (best when casting to a TV from an older phone). Add `?stats=1` to see frame rate.

Body tracking is MediaPipe Pose (lite), running on the phone; the camera picture is not sent anywhere.
Uses three.js and MediaPipe from this repository's `lib/` and `models/` folders (shared with Kingdom Defender).

Tests: `node test/game-test.mjs` (a late-reacting pretend player survives 4 minutes on every difficulty) and
`node test/motion-test.mjs` (made-up camera poses give the right moves).
