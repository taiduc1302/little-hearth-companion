# Living character: first slice of issue #5

## What is in it

- The original pet is cut into layers (`src/pet/parts.ts`): ears, body, belly, eyes, cheeks, mouth, paws, feet, scarf. Props such as the apple, sponge, book and pencil are drawn for this game in the same file. No third-party assets, no new dependency.
- Clips (`src/pet/clips.ts`) have an anticipation, an action and a recovery: hello, petting, eating, declining food when full, washing, yawning and sleeping, reading, listening in the garden, working at the bench, showing the scarf, plus idle life and walking.
- Behaviour (`src/pet/behavior.ts`) is plain data moved on by a pure function. It decides where the pet stands and what follows. A new action interrupts the old one from the exact pose it was in. After nine quiet seconds the pet visits the chosen corner by itself and comes back; a formed habit shortens the wait.
- Context: the pet walks to the book, lifts it from the floor, reads and puts it back; sits on the garden mat; works at the bench with the chosen tool while a postcard is being made.
- Touch (`src/pet/gesture.ts`): tap, or stroke sideways, on the pet. One gesture asks for petting once, when the hand lifts, and not more often than every 1.2 seconds. A vertical swipe still scrolls the page. The care buttons remain the keyboard way.
- Reduced motion, from the system or from the settings: one still picture per action, no walking, no wandering, no blending.

## What did not change

Rewards, timers and the save format. The scene only reads the game; a test runs every behaviour on a deeply frozen game and checks that nothing is dispatched.

`src/sceneMotion.ts` from PR #4 is gone together with the floating treats it moved. The rule it protected, no movement when motion is reduced, is now tested for every behaviour in `tests/pet.test.ts`.

## Not in this slice

Toys and play, more bench clips, native device tests and the observation of 8 to 12 players.
