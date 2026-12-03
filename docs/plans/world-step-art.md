# The world step's painting: the prompt

The first step of a new game ("Draw a world") has a picture window at the left, in the place the leader step has its portrait. The user approved the screen on 2026-12-02 (`docs/flags.md`, "New game and the leader sheet: the second pass is approved") and ruled that this window is not the leader's arch, because it is not a picture of a leader: "a rounded rectangle is fine".

No painting exists yet. Until one does, the window shows an engraved stand-in: a globe on its stand and a pair of dividers on a table, in gilt lines on hatched lapis (`worldEngravingNode` in `src/ui/worldStep.ts`).

## How the painting gets into the game

1. Make the painting at 3:4, 960 by 1280 pixels, as a JPEG of about 85 quality. This is the leader portraits' shape and size, so the two steps match.
2. Save it as `public/art/splash/world/world.jpg`.
3. In `src/ui/worldStep.ts`, change `WORLD_PAINTINGS` to `['world']`.
4. `test/ui/worldStep.test.ts` fails if the list and the folder do not agree.

## How the picture is cut

- The window is a rounded rectangle at exactly 3:4, so the whole painting shows. Only the four corners lose a little to the rounding.
- The window is about 420 to 560 pixels wide on screen, so the subject must read at that size: one clear object, not a busy scene.
- Keep the subject in the middle and the lower half. Leave calm sky in the top third.

## The prompt

The style is the house style of the leader portraits and the title painting (`docs/plans/splash-art-prompts-2026-11-21.md`, section 1). Use the same style reference and Midjourney values that you used for the leader portraits.

```text
A terrestrial globe in a brass meridian ring on a turned wooden stand, standing on a heavy wooden table by an open window, a pair of open brass dividers and a half-rolled blank map beside it, the globe painted with invented coastlines and no real continents, no lettering anywhere, the world as an object to be measured, seen from a little below so the globe stands against the open sky, one clear subject in the middle and lower half of the frame with calm open sky in the top third, flat gouache painting on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, cream and salmon-orange light on the brass and the wood, blue-violet shadows, plain deep ultramarine sky, apricot-lit cumulus clouds low in the frame, matte, very little fine detail --ar 3:4 --no text, lettering, writing, numbers, border, frame, black bars, letterbox, signature, watermark
```

## Other subjects, if the globe does not work

- An armillary sphere on a stone sill, with a sea and a far coast below it.
- A cartographer's table seen from above at an angle: a blank map held flat by stones, a compass rose cut into the wood, dividers and an inkwell.

Each takes the same tail: everything from "flat gouache painting on grained paper" to the end of the prompt above.
