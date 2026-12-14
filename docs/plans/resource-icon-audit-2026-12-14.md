# Resource icon audit

14 December 2026 · `decks` at `3ab6fa68` · Art review only

## Recommendation

Keep the three shapes that tell players what kind of resource they found. Change the drawings inside them. Start with the seven strategic resources. Players need to tell those apart to decide where to settle and what to trade for. The next priority is the luxury set. Fourteen of its 24 drawings need a different subject or silhouette.

I would keep six designs, refine 19 and redraw 20. **Keep** means the current silhouette works. **Refine** means the subject works but its proportions or details get in the way. **Redraw** means the little picture suggests a different thing or loses its identity when small. These are visual judgments. We have no player recognition scores yet.

## Ten studies

![Ten current resource pins paired with proposed silhouettes, shown enlarged and at small sizes](resource-pin-study-2026-12-14.png)

I used the game's atlas painter to try single-colour silhouettes with a few open cuts, like the illustrations in a printed merchant's inventory. Each pair uses the same outer frame. The strategic studies also use more of the available shield width. None of these drawings ships with the game.

- **Camels, Iron and Wine** show the clearest gains. The gap below the camel, the waist of the anvil and the space between grapes do most of the work.
- **Niter and Sugar** need a better subject first. The crystal cluster separates Niter from Science. The joints and leaves identify cane, although the short second stalk still needs testing beside Reeds.
- **Furs and Pearls** need another sketch. The hide looks a little like a cross and the pearl can read as a flower. Try them alongside Copper and Cotton before adopting either.
- **Wheat** is a useful control. Compare both versions against Rice and Reeds. There is little reason to replace the original unless the full crop group gets easier to tell apart.

## What breaks at game size

1. **The pictures compete with meanings players already know.** Niter and Science both use a conical flask with a liquid line. Silver resembles the Gold yield, and the Gold resource wears a crown. Fix the resource family together. Keep the established yield marks.
2. **Too little room inside the shields.** A 28 px marker gives an ordinary drawing about 17.2 px of working space and a strategic one about 14.4 px before the drawing's own margins. The current Camel uses only about 10.4 by 8.7 px of that shield. Its four legs merge. A larger source texture would preserve the same shape. The studies change the shield multiplier from 0.84 to 0.97 and check the lower corners against the taper.
3. **One stroke width produces uneven visual weight.** The occupied area ranges from 19.1% for Amber to 45.6% for Rich Ore. The latter has nearly 2.4 times the ink. Compare them in rows, especially on the small trade chips. Give each design its own spacing. A global weight reduction would make Amber even fainter.
4. **Iron loses the tip of the anvil.** Its path reaches x = −2.5 before accounting for the stroke in a 0–24 drawing. The SVG mask crops it. Canvas draws into a larger area so the board can show the whole horn. It was the only drawing to cross a view box edge in this check.
5. **The classes already help.** Bonus resources sit on circles, strategic resources on red-edged shields and luxuries on gold-edged scallops. Keep those cues and the pin locations. Give the art character through the pose, grain and outline of the object. Leave ornament to the frame.

## Every resource

### Strategic · 7

| Resource | Recommendation | Design note |
|---|---|---|
| Copper | Redraw | The pinched square looks like another frame inside the shield. Tilt the four-cornered ingot and show its thickness. |
| Obsidian | Refine | The upright shard looks like a pen nib. Angle a single uneven flake and cut one long highlight into its side. |
| Horses | Keep | The arch of the neck and raised head separate it from the other animals. Preserve the stance. |
| Camels | Redraw | The neck and hump are the same height and the legs close up. Raise the head above one hump and open the gap under the belly. |
| Iron | Refine | The anvil extends beyond the left edge of the UI mask. Recenter the horn and open the waist below the flat top. |
| Niter | Redraw | The flask repeats Science. Show three tall saltpeter crystals growing from a common base. |
| Ivory | Redraw | A dog bone suggests a different material. Use two tapering tusks with the cut end visible on the larger one. |

### Bonus · 14

| Resource | Recommendation | Design note |
|---|---|---|
| Wheat | Keep | The simple upright ear is clear. Keep its symmetry and separate the grains with broad gaps. |
| Cattle | Refine | Wide horns survive shrinking. Give the head a square muzzle so it cannot pass for a sheep. |
| Deer | Refine | The antlers crowd the ears. Keep two forks per side and give the muzzle more length. |
| Fish | Keep | The sideways fish reads at a glance. Keep the forked tail and open the gap behind the gill. |
| Stone | Redraw | A perfect cube suggests a package or building block. Use two unequal pieces of broken stone with a flat face. |
| Rice | Refine | Three upright heads resemble Reeds. Lean one heavy grain head over a clear waterline. |
| Maize | Refine | The cob can look like a feather. Keep the diagonal and open two leaves around a blunt cob. |
| Bananas | Refine | A single curved outline resembles a pepper. Use two hanging fruits joined at the stem. |
| Tin | Refine | The stacked bars resemble an equals sign when small. Offset them and expose a broad end on the top bar. |
| Clay | Keep | The wide lip and vase belly are distinct. Keep one open space in the pot. |
| Reeds | Refine | The top looks like a small star. Spread a papyrus fan above two long, straight stems. |
| Crabs | Refine | The legs merge into a fringe. Give the claws more space and keep only two clear leg shapes on each side. |
| Bison | Redraw | This is a third front-facing animal head. Show the side profile with a high shoulder, short horn and dropped beard. |
| Rich Ore | Refine | The tiny nodules disappear into the boulder. Widen one vein all the way across the stone. Keep it distinct from plain Stone. |

### Luxury · 24

| Resource | Recommendation | Design note |
|---|---|---|
| Gems | Keep | The wide cut and pointed base are distinctive. Keep one broad facet. |
| Silk | Redraw | The hanging strip looks like a banner. Show a rolled bolt with one flowing fold. |
| Wine | Refine | The grape outlines clog. Use a triangular bunch of six solid grapes under a single leaf. |
| Spices | Keep | The hooked stem gives the pepper its character. Keep a single tapered pod, distinct from the banana bunch. |
| Salt | Redraw | A modern shaker breaks the period. Use a low mound of coarse salt on a shallow dish, separate from Niter’s upright crystals. |
| Incense | Refine | Smoke and bowl blend into a fork. Use a footed burner with one sweeping plume. |
| Jade | Redraw | Concentric circles read as a target. Keep the pierced jade disc, suspend it from a short cord and add one curved cut. |
| Marble | Redraw | A whole temple reads as a building. Use one fluted column capital with a broken base. |
| Furs | Redraw | A paw means wildlife. Show a spread hide with a tapered tail and one cut for the grain. |
| Dyes | Redraw | The bucket looks like a paint tool. Hang a dipped strip of cloth from a rod with one detached drop. |
| Amber | Redraw | An isolated drop reads as water. Give the resin an irregular outline with one dark inclusion. |
| Tea | Refine | One leaf is too general. Show a tip bud between a broad leaf and a narrower leaf. |
| Coffee | Refine | Cup and steam compete with Incense. Try two oval beans with a wide, curved split in each. |
| Cotton | Refine | The flat bar through the boll makes a small pot. Lift three rounded lobes out of a pointed husk. |
| Sugar | Redraw | The wrapped sweet looks modern. Show jointed cane with an arcing spray of leaves. |
| Olives | Refine | The fruit and leaves run together. Let two large olives hang below a slanted branch. |
| Lapis Lazuli | Redraw | The flecked dome becomes a dark arch. Use a broad, polished oval with one clear star-shaped fleck. |
| Silver | Redraw | Stacked coins suggest spendable Gold. Use a paired silver bar and a thin cast round viewed edge-on. |
| Gold | Redraw | The crown suggests rank. Use a lumpy gold nugget with a single glint. Reserve the round coin for the Gold yield. |
| Honey | Refine | One hexagon over a dot reads as a map pin. Nest two comb cells and attach a broad drip to the lower one. |
| Pearls | Redraw | The bead floats above a bowl. Nest a large pearl in a scallop with an open rim. |
| Coral | Refine | The tidy three-way fork reads as a trident. Stagger the branches and thicken their ends. |
| Whales | Redraw | A fluke over a line resembles a sprout. Show a broad-backed whale in profile with a raised tail. |
| Tyrian Murex | Redraw | The spiral reads as a swirl. Draw a thorny shell with a long tapered tip and a broad opening. |

## How I checked

I matched all 45 entries in [the resource registry](../../data/resources.json) to the [mark library](../../src/art/resourceMarks.ts) and the board atlas. All have drawings. There were no unused marks or emoji fallbacks in this set. Twenty use Tabler paths and 25 are original. The registry includes Rich Ore, a buried resource with zero normal spawn frequency. The six yield icons and the 3D props are separate from the 45. I checked the yield symbols for visual conflicts.

- **Board.** I rendered the 128 px cells through [TileIcons](../../src/render3d/badges3d.ts), inspected them at 46, 28 and 18 px, and checked [placement and visibility](../../src/render3d/lens3d.ts). The size examples use the same camera-independent pin art. Actual sizes depend on zoom and display scale. The 28 px calculations use 0.74 × 0.90 × 0.92 and an additional 0.84 for shields. See [the display settings](../../data/view3d.json).
- **Inline.** I rendered the [UI masks](../../src/ui/resourceMark.ts) beside 14 and 20 px type. The base rule gives them 1.05 em. The [diplomacy screen](../../src/ui/diplomacyScreen.css) has separate 56% and 62% rules. I traced the same art to the tile readout, resource requirements, diplomacy, tech reveals and the Compendium. The images above use an exact 14 px sample for comparison.
- **Weight and clipping.** I summed alpha coverage in a 96 × 96 transparent canvas for each 24-unit drawing using the game's stroke width and round joins, then divided by the full square. This measures ink coverage, not recognition. I checked the SVG path bounds separately in Chromium. The review used the atlas and UI masks directly. It did not simulate every background or zoom.

## How to ship a redesign

1. Draw the strategic family together. Then compare the metal and gemstone group, the three animal heads, the grain crops, and the trade goods. Put the proposed marks on a crowded map beside the unchanged yield symbols. Check the same options in a dark tooltip and on a light trade card.
2. Ask a player to identify each resource without its label and to find a requested one among its closest neighbours. Record which items they confuse. Compare the same task with the current set. Choose the clearer version of each.
3. Keep one drawing for both renderers. The Canvas and SVG code already support filled shapes and cutouts. Keep atlas batching, visibility rules and the gallery. Update [the drawing tests](../../test/render/resources3d.test.ts) when adopting new shapes. They currently require unfilled outlines and more than a third of the set to come from Tabler. Replace those style constraints with coverage for attribution, actual bounds including relative paths, and matching fills and cutouts in both outputs. Retain the checks for missing, duplicate and unused drawings.
