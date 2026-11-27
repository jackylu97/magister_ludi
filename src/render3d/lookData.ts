/**
 * Typed access to `data/view3d.json` — every look-and-feel number of the 3D
 * renderer in one place.
 *
 * The sibling of `render/viewData.ts` on the 3D side of the fence. The rule is
 * the same one that file exists to enforce: no module under `src/render3d/`
 * writes a tunable literal. Heights, jitter amplitudes, light intensities, the
 * palette itself and the overlay tints are all data a designer edits without
 * touching TypeScript, and Vite hot-reloads the JSON exactly as it does
 * `view.json`.
 *
 * What stays in TypeScript is *structure*: which shapes exist, how a prism is
 * lathed, what a hex ring is made of. A number that could sensibly be nudged
 * lives here; a number that would change what a thing *is* lives in the code.
 *
 * Colours are written as CSS hex strings because that is what a designer types
 * and what a colour picker emits, and are parsed once, at load, into the
 * 0xRRGGBB integers `THREE.Color` wants. Palette entries are referenced by
 * *name* from the terrain and feature tables, so the "twelve colours and no
 * more" discipline that produces the one-artist look is visible in the data
 * rather than being a convention nobody can check.
 */

import { APPROVED_WORKS, isApprovedWork } from './approvedWorkCatalog';
import viewJson from '../../data/view3d.json';

import type { DiscoveryKind } from '../sim/discoveryData';
import {
  IMPROVEMENT_IDS,
  type ImprovementId,
  improvementBaseRow,
} from '../sim/improvementData';
import type { ResourceId, ResourceKind } from '../sim/resourceData';
import type { FeatureId, TerrainId } from '../sim/terrainData';

import type { MiniAccent, MiniClass } from './geometry';

// --- shapes ----------------------------------------------------------------

interface PineSpec {
  trunkR: number;
  trunkH: number;
  coneR: number;
  coneH: number;
}

interface JungleSpec {
  trunkR: number;
  trunkH: number;
  ballR: number;
}

/** Top-face height above the waterline, per elevation class. */
interface HeightSpec {
  ocean: number;
  coast: number;
  land: number;
  hills: number;
  mountain: number;
}

interface BoardSpec {
  /** Hex circumradius in world units. Everything else is expressed in these. */
  hexRadius: number;
  /** Fraction of the radius each prism shrinks by, leaving the grout line. */
  tileGap: number;
  height: HeightSpec;
  /** Every prism's bottom face sits here, so nothing shows daylight beneath. */
  floorY: number;
  peak: { height: number; radius: number };
  /** ± fraction of uniform scale jitter applied per tile. */
  heightJitter: number;
  /** ± radians of yaw jitter applied per tile. */
  yawJitter: number;
  /** Substrate slab overhang past the board bounds, in hex radii. */
  substratePad: number;
  /** How far under the ocean top face the substrate's own top sits. */
  substrateDrop: number;
  /** `shade` amount applied to `earth` for the substrate colour. */
  substrateShade: number;
}

/**
 * A tuft of grass or a bed of reeds: a ring of thin cones out of one root.
 * `blades` is the count in the *shape*; how many tufts a tile gets is `max`.
 */
interface TuftSpec {
  coneR: number;
  coneH: number;
  blades: number;
  cluster: number;
}

/** How much of a scatter a kind of clutter is: chance the tile has any, and a cap. */
interface ScatterSpec {
  chance: number;
  max: number;
}

/**
 * Per-instance colour wobble, as fractions.
 *
 * The single cheapest diorama win there is. Ten thousand identical greens read
 * as a tileset; ten thousand greens that disagree by five percent read as a
 * painted model. It costs one float3 per instance and no extra draw call at all
 * (see `Tint` in `instances.ts` for why it cannot be done by varying the ink).
 */
interface VariationSpec {
  /** ± fraction of value jitter on decorations. */
  value: number;
  /** ± fraction of opposed red/blue tilt — a hue drift, not a value change. */
  hue: number;
  /** The same two, weaker, for the terrain prisms themselves. */
  terrainValue: number;
  terrainHue: number;
}

/**
 * The contact darkening baked into every prism's vertex colours.
 *
 * See `bakeContactShading` in `geometry.ts`: `aoBand` is how far below a tile's
 * top face the shading reaches, in world units, and `aoStrength` how dark it
 * gets at the bottom of that band.
 */
interface GroundSpec {
  aoBand: number;
  aoStrength: number;
}

/** Snow on the mountains: the top `fraction` of both cones of the peak. */
interface SnowCapSpec {
  fraction: number;
  color: number;
}

/**
 * The oasis: a pool of water on the desert with palms standing round it.
 *
 * Two shapes rather than one prop, because the two halves are read at different
 * distances. The pool is what says *water* from across the board — a round mark
 * in a field of sand, and the only round flat mark on the whole table — and the
 * palms are what say *oasis* once you are close enough to see a silhouette.
 */
interface OasisSpec {
  palm: {
    trunkR: number;
    trunkH: number;
    frondR: number;
    frondL: number;
    fronds: number;
    lean: number;
  };
  palmColor: number;
  palmShade: number;
  /** Most palms on one hex; the actual count is hashed, as every scatter is. */
  palms: number;
  /** How far the palms scatter from the tile centre, in hex radii. */
  palmSpread: number;
  poolColor: number;
  /** Pool radius as a fraction of the hex radius. */
  poolRadius: number;
  poolOpacity: number;
  poolLift: number;
}

/**
 * The floodplain: a wash of green on the face of a desert tile.
 *
 * A tint and not a prop, deliberately. A floodplain is the *ground being
 * different*, not a thing standing on it, and every alternative tried on the
 * board is worse at saying so: a scatter of crops reads as an improvement the
 * player did not build, and recolouring the prism outright loses the desert the
 * strip is cut out of. A translucent hexagon on the tile's own face keeps the
 * sand underneath legible — which is the read, a green ribbon through a desert —
 * and it survives the fog wash for free, because it is one of the board's own
 * instances and is dimmed with the hex like everything else on it.
 */
interface FloodplainSpec {
  color: number;
  opacity: number;
  /** Radius as a fraction of the hex radius; below 1 it sits inside the grout. */
  scale: number;
  lift: number;
}

/** The pale band on the top face of a land tile that touches the sea. */
interface ShoreSpec {
  color: number;
  opacity: number;
  /** Outer radius and band width as fractions of the hex radius. */
  outer: number;
  width: number;
  lift: number;
}

interface ClutterSpec {
  tuft: TuftSpec & ScatterSpec & { color: number; shade: number };
  flower: {
    stemR: number;
    stemH: number;
    headR: number;
    /** One ink per flower, picked by hash. Three is a meadow; six is confetti. */
    colors: number[];
  } & ScatterSpec;
  cactus: {
    bodyR: number;
    bodyH: number;
    armR: number;
    armH: number;
    color: number;
    shade: number;
  } & ScatterSpec;
  /** Pebbles reuse the boulder shape at `scale`, which costs no new geometry. */
  pebble: { scale: number; color: number; shade: number } & ScatterSpec;
}

/**
 * What grows where the land meets fresh water.
 *
 * Rivers arrived as blue bands in the grout and lakes as flat tiles, and both
 * read as *drawn on* until something is standing in them. Reeds are placed
 * toward the water rather than scattered over the tile — `edgeOffset` is how far
 * from the tile centre, in hex radii, the clump sits along the direction of the
 * river edge or the lake next door — which is the difference between a tile with
 * reeds on it and a river bank.
 */
interface ReedSpec extends TuftSpec, ScatterSpec {
  color: number;
  shade: number;
  edgeOffset: number;
  jitter: number;
  bankPebbleChance: number;
  bankPebbleMax: number;
  bankPebbleScale: number;
}

interface DecorSpec {
  pine: PineSpec;
  /** A second conifer silhouette, so a forest is not one tree stamped twice. */
  pineAlt: PineSpec;
  jungle: JungleSpec;
  jungleAlt: JungleSpec;
  rock: { radius: number };
  /** How far from the tile centre decorations may scatter, in hex radii. */
  spread: number;
  /** ± fraction of size jitter per decoration. */
  sizeJitter: number;
  /** Chance any one tree takes the alternate silhouette. */
  altChance: number;
  variation: VariationSpec;
  ground: GroundSpec;
  snowCap: SnowCapSpec;
  oasis: OasisSpec;
  floodplain: FloodplainSpec;
  shore: ShoreSpec;
  clutter: ClutterSpec;
  reeds: ReedSpec;
}

/**
 * The unit miniatures: the kit every sculpt in `geometry.ts` is cut from.
 *
 * Four numbers and three inks decide the whole roster's family resemblance. The
 * base disc is the load-bearing one — uniform radius and thickness across every
 * sculpt is what makes a catapult and a settler read as two pieces from the
 * same box rather than as two models — and the per-class heights are the other
 * half: a set of toys is a set because the toys are the same size.
 *
 * `heights` is keyed by *size* class, which is not the model class the board
 * draws by (`ModelClass`): several models share a size, and `polearm` and
 * `engine` currently have no model at all — they belong to the bench sculpts in
 * `geometry.ts`, and they stay because those sculpts are built to them.
 */
interface PiecesSpec {
  /** How far stacked pieces on one tile fan out from the centre. */
  stackSpread: number;
  /** Wider plinths in the approved painted chess kit need their own fan. */
  paintedStackSpread: number;
  paintedContactLift: number;
  paintedMovingContacts: number;
  /**
   * How far a routed caravan's ink is mixed toward `fog.exploredWash` — the
   * same parchment/chart tone remembered ground fades toward, reused here
   * rather than given a second colour, because both are the same claim:
   * "read this, don't act on it." 0 leaves a caravan carrying a route looking
   * exactly like an idle one; 1 would bleach it to the chart tone outright.
   * See `unitColor` in `pieces.ts` for where it is spent.
   */
  routedWash: number;
  /**
   * How much bigger the roundel over a piece is drawn than `badges.diameter`
   * (batch H7, the user: *"the unit banners … are a bit hard to see"*).
   *
   * A multiplier here rather than a bigger `badges.diameter` because that number
   * is also the *resource* roundel's and the tile marker's grid — one figure
   * over there would grow every disc on the board. This one is the pieces' own,
   * spent in `badgeDiameter()`, and the badge's lift, its hit target and the bar
   * above it all follow it because all three are measured off that one reading.
   */
  badgeScale: number;
  /**
   * How much thicker the ring of seat colour around that roundel is drawn than
   * `badges.rimWidth`, **on top of** growing with `badgeScale`.
   *
   * The ring is the half of a badge that says *whose*, and at a badge's shipping
   * size it was a hairline. Its own dial rather than a wider `rimWidth` for
   * `badgeScale`'s reason one field over: `rimWidth` is the medallion grid's too.
   */
  badgeRing: number;
  base: { radius: number; thickness: number };
  /** Shoulder radius of the abstract humanoid token. */
  tokenRadius: number;
  /** Total silhouette height, base included, per size class. */
  heights: Record<MiniClass, number>;
  /** The fixed inks the equipment is painted in. The body is the player's. */
  colors: Record<MiniAccent, number>;
  /**
   * Unit rows the board draws one grade finer than their model class — the
   * caravan today, and nothing else.
   *
   * `badges.byUnitType`'s twin and it earns its keep the same way: what a piece
   * *is* belongs on the unit row in `data/units.json`, and which drawing stands
   * in for it is a look decision that belongs in this file. A `sculpt:` column
   * over there would be the art reaching into the rules' own data. Keyed and
   * valued as open strings, checked against the roster and the sculpt registry
   * at load (`SCULPT_OVERRIDES` in `board3d.ts`) so a typo either side throws
   * rather than drawing somebody else's body.
   */
  byUnitType: Readonly<Record<string, string>>;
}

interface HouseSpec {
  width: number;
  depth: number;
  bodyH: number;
  roofH: number;
}

/** The little town on a city tile: a cluster of houses under a banner. */
interface CitySpec {
  /** Most houses ever drawn, however large the city grows. */
  houseCap: number;
  house: HouseSpec;
  /** How far from the tile centre houses scatter, in hex radii. */
  houseSpread: number;
  /** ± fraction of size jitter per house. */
  houseJitter: number;
  wallColor: string;
  roofColor: string;
  /**
   * The second roof tone an Æra II house may take, chosen per house by the same
   * hash its size and yaw come from.
   *
   * Two tones rather than one is the cheapest thing that says "this town was
   * built over time" — a row of identical roofs is a housing estate, and one
   * roof in three in a different tile is a village that grew. It is a *roof*
   * colour and never a wall colour on purpose: the walls staying one bone tone
   * is what keeps the cluster reading as one settlement (see the town's own
   * docblock on why only the flag carries the player's ink).
   */
  roofAltColor: string;
  /**
   * The Æra II house's ridged roof: from which tier, how tall, and how far the
   * eaves overhang.
   *
   * `fromTier` is the pattern every aged part below repeats, and it is the whole
   * reason the tiers are data rather than a switch in `cities3d.ts`: which age a
   * gable, a palisade, a shrine or a ziggurat belongs to is a *design* decision
   * about pacing, and a designer who wanted palisades to show from turn one
   * should not have to open TypeScript to try it. Code holds the algorithm —
   * `tier >= fromTier` — and the numbers live here.
   */
  gable: { fromTier: number; roofH: number; eave: number };
  /**
   * The Æra II wall: a ring of sharpened stakes on the hexagon's own perimeter.
   *
   * `perEdge` stakes on each of the six sides, so the ring is a hexagon rather
   * than a circle and sits square on the tile the way every other piece of this
   * board's furniture does. `ring` is where that hexagon's corners fall, as a
   * fraction of the hex radius — outside the houses, inside the tile's own rim.
   */
  palisade: {
    fromTier: number;
    perEdge: number;
    radius: number;
    height: number;
    point: number;
    ring: number;
    color: string;
  };
  /**
   * The Æra III wall: six crenellated stone segments, one on each hex edge.
   *
   * `length` is a fraction of the hex radius, which for a hexagon *is* the
   * length of a side — so 1 means the segments meet at the corners and anything
   * under it leaves a gap, which is what a gate looks like from far enough away.
   */
  wall: {
    fromTier: number;
    length: number;
    height: number;
    thickness: number;
    merlonH: number;
    merlons: number;
    ring: number;
    color: string;
  };
  /**
   * The shrine that stands when one has been built, from Æra II on: a stepped
   * plinth with a gilt needle. `offset` is how far from the tile centre it
   * stands, in hex radii, on its own fixed bearing (see `CityLayer.addWorks`).
   */
  shrine: {
    fromTier: number;
    width: number;
    stepH: number;
    taper: number;
    finialH: number;
    offset: number;
    color: string;
    finialColor: string;
  };
  /** The temple that stands in Æra III when one has been built: a ziggurat. */
  temple: {
    fromTier: number;
    width: number;
    stepH: number;
    steps: number;
    taper: number;
    offset: number;
    color: string;
  };
  /**
   * The palace, which the capital has in every age. The one place gilt touches
   * the world layer, and it is the finial only — see `cityPalaceFinial`.
   */
  palace: {
    fromTier: number;
    width: number;
    depth: number;
    bodyH: number;
    roofH: number;
    eave: number;
    skirt: number;
    finial: number;
    offset: number;
    color: string;
    roofColor: string;
    finialColor: string;
  };
  /**
   * A **wonder**: the outsized stepped plinth under a gilt tip that stands in a
   * town holding one, in every age (`fromTier: 1` — a wonder is not a thing a
   * people grows into, it is a thing they built).
   *
   * One generic sculpt for every wonder for now; per-wonder shapes arrive with
   * the rows. `tiers` and `taper` are the ziggurat's own knobs at a bigger
   * scale, and the numbers are chosen so the tip clears the palace's ridge —
   * that height difference is the whole spectacle (see `cityWonder`).
   */
  wonder: {
    fromTier: number;
    width: number;
    stepH: number;
    tiers: number;
    taper: number;
    tipH: number;
    offset: number;
    color: string;
    tipColor: string;
  };
  /**
   * The heraldic charge printed on the flag: its size, how far it stands in
   * front of the cloth, and how far in from the fly it sits.
   *
   * `chargeInset` is a fraction of the flag's width. A charge dead centre reads
   * as a logo; a charge set toward the hoist, where a real banner puts one,
   * leaves the fly free and lets the colour do its own work.
   */
  chargeSize: number;
  chargeNudge: number;
  chargeInset: number;
  /**
   * The **religion's device** printed on the fly, opposite the charge: the
   * canton's size and inset, and the pantheon signs stamped on it.
   *
   * The same three numbers the charge takes, plus two for the signs, and the
   * inset is a fraction of the flag's width for the same reason. Two devices on
   * one banner is exactly what a banner is for: the hoist says whose town this
   * is, the fly says what it believes, and neither is ever in the other's half.
   *
   * `deviceMarkSpread` is the radius of the rosette the signs are laid out on,
   * in world units — see `deviceLayout` in `cities3d.ts`, which is the pure
   * arithmetic and the thing a test can hold still.
   */
  deviceSize: number;
  deviceInset: number;
  deviceNudge: number;
  deviceMarkSize: number;
  deviceMarkSpread: number;
  deviceMarkNudge: number;
  /**
   * The **town's own mark** — the yoke a puppet flies (the user's ruling of
   * 2026-09-09), under the seat's charge on the hoist.
   *
   * Under it rather than beside it, and that is the whole placement decision. A
   * banner has two halves and both are spoken for: the hoist says whose town
   * this is and the fly says what it believes. A third mark competing for
   * either half would have cost one of those two its clear ground, so this one
   * hangs *clear of the cloth altogether*, on the charge's own line and just
   * below the flag — a tag tied to the staff under the arms, which is a
   * subscript on "whose town this is" and is exactly what a puppet is.
   *
   * `puppetInset` is a fraction of the flag's width, like the charge's, so the
   * two stay in one column when somebody dials `flagWidth`. `puppetDrop` is a
   * fraction of the flag's **height**, measured down from the flag's middle —
   * past a half, or the mark is on the cloth and fighting the charge.
   */
  puppetSize: number;
  puppetInset: number;
  puppetDrop: number;
  puppetNudge: number;
  /**
   * The **unrest mark** — the torch a town in unrest flies (batch WC1,
   * `docs/flags.md` (rrrrrr) part 1), hung clear of the cloth like the yoke but
   * under the **fly** rather than the hoist.
   *
   * Its own column because a town taken by force is very often a puppet and in
   * unrest at once, and the two marks must not stand on each other. The yoke
   * qualifies whose town this is, so it hangs under the charge; unrest is a
   * condition of the town itself, so it hangs under the other half of the
   * banner. The four numbers are the yoke's, read the same way: the inset is a
   * fraction of the flag's width, the drop a fraction of its height measured
   * down from its middle.
   */
  unrestSize: number;
  unrestInset: number;
  unrestDrop: number;
  unrestNudge: number;
  poleRadius: number;
  poleHeight: number;
  poleColor: string;
  flagWidth: number;
  flagHeight: number;
  /** How far below the top of the pole the flag hangs. */
  flagDrop: number;
  /**
   * The gap the DOM banner keeps above everything standing on the town's hex,
   * in world units (the user's ruling of 2026-09-09, U7).
   *
   * The plate is anchored at a world point and hung above it, and what it must
   * clear is not the flag but the *pieces*: this is the slack on top of the
   * tallest roster row's furniture, and the whole of the rise is computed from
   * it in `ui/cityBanners.ts` (`bannerRise`). A taste number — how far above the
   * town the label floats — and the only one in that arithmetic.
   */
  bannerClearance: number;
}

/**
 * Rivers: the water running in the grout between two prisms.
 *
 * A river here is not a tile, it is an *edge*, so it is drawn as a flat ribbon
 * lying across the gap the tile inset already leaves between neighbours. The
 * ribbon is much wider than that gap on purpose: its middle shows, and both ends
 * are buried inside the two prisms it runs between, which is what lets it look
 * like water in a channel rather than a blue stripe painted on the table.
 *
 * `drop` is the one number that has to be small. The gap is about 0.08 of a hex
 * radius wide and the camera looks down at 57°, so anything more than a few
 * hundredths below the tile face is hidden by the prism's own lip and the river
 * simply disappears. Dropping to the substrate — where the grout shadow actually
 * lives — would be invisible at every zoom.
 */
interface RiverSpec {
  /** Palette name of the water. */
  color: number;
  /** Ribbon width across the gap, in hex radii. Most of it is buried. */
  width: number;
  /** Ribbon length as a multiple of the edge; over 1 so corners close up. */
  overhang: number;
  /** How far below the lower of the two tiles' top faces the ribbon sits. */
  drop: number;
}

/**
 * Roads: the track a caravan wears into the ground between two towns.
 *
 * The river's opposite number in every sense, which is why the two specs are
 * neighbours and why they share a shape. A river is an *edge* and lies below the
 * tile faces, in the grout; a road is a fact about a **tile** (`Tile.road`) and
 * lies a whisker *above* its face, because it is a thing built on the ground
 * rather than a channel cut through it. So each paved hex draws its own half of
 * every link it is part of, out from its centre, and the neighbour draws the
 * other half — which is what lets one instance name one tile and fade with it
 * (see `roads3d.ts`).
 *
 * `width` is generous for a "line" and has to be: at this camera a strip much
 * under a sixth of a hex disappears into the grout on the first hill it climbs,
 * and a road that vanishes where the ground rises is a road nobody trusts. It is
 * still the specimen's hairline in spirit — a flat unlit-looking band of grout
 * colour with no texture, no gravel and no kerb, which is the whole of the
 * drawing.
 *
 * `overhang` is the one number with a job rather than a taste. A hexagon's
 * centre-to-centre span is `√3 · hexRadius`, so half a link is exactly
 * `√3/2 · hexRadius` and stops dead on the shared edge — where the tile gap
 * would leave a bright seam of table between the two halves. A little over 1
 * carries each half across the grout and under its neighbour's, and the depth
 * buffer does the rest.
 */
interface RoadSpec {
  /** How far above a tile's top face the strip floats, in world units. */
  lift: number;
  /** Palette name of the track, and the shade taken off it. */
  color: number;
  shade: number;
  /** Strip width, in hex radii. */
  width: number;
  /** Half-link length as a multiple of `√3/2 · hexRadius`. Over 1 by design. */
  overhang: number;
  /** The lone paved hex's hub, as a fraction of the hex radius. */
  hubScale: number;
}

/** Borders, and the hex rings marking which tiles a city's citizens work. */
interface TerritorySpec {
  /** Territory tint size as a fraction of the hex radius. */
  tintScale: number;
  /**
   * How strongly an owned tile's *interior* is washed in its owner's ink.
   *
   * Near zero by design since the border rework: the line is what says where a
   * country is, and a wash over every owned hex was a second, louder answer to
   * the same question that also fought the terrain under it. The key survives at
   * a whisper rather than being deleted, because the old look is exactly this
   * one number away — and a tint of `0` is honoured by drawing no instance at
   * all, so turning it off costs nothing to draw.
   */
  tintOpacity: number;
  /** Opacity of the border band drawn along an edge where ownership changes. */
  borderOpacity: number;
  /**
   * The band's thickness as a fraction of the hex radius, and the *only* number
   * the border line has: how far a band runs, where it stops, and how big the
   * mitre at a corner is are all derived from this and the hexagon's own angles
   * (`borderBandMatrix`, `borderCorner`).
   *
   * There used to be a `borderOverhang` beside it — a few percent of extra
   * length on every band, to close the notch where two of one tile's bands met
   * at a vertex. It closed that notch by overshooting it, which left a spur
   * poking out of the hexagon at every turn in every border. The joint is now
   * built rather than covered, so the overhang has no work left to do.
   */
  borderWidth: number;
  /**
   * **The inner stitch**: a second, thinner band lying just inside the border
   * line, in the seat's *secondary* (batch H7, `docs/flags.md` (oooo)).
   *
   * A fraction of the hex radius, in `borderWidth`'s own units, and it is
   * measured *inward from the line* rather than being part of it — so a country's
   * edge is still exactly `borderWidth` of primary where it meets its neighbour,
   * and the second colour is a trim on the home side, which is what a border
   * stitch is. Set it to `0` and no stitch instance is collected at all, which
   * is how a board with one-colour borders is asked for.
   */
  stitchWidth: number;
  /**
   * How the board shows which hexes a city's citizens work (`citizenMarks.ts`):
   * the inset outlines (the pointer on a city, and the Manage citizens mode).
   * `ground` is the set-back ground and the warm rim of a worked hex, which
   * the painted board's own materials paint while a city screen is open
   * (`SET_BACK_PAINT` in `paintedFogLook.ts`): for a free hex and for a hex
   * the city cannot work, how dark (`Shade`, 1 is no change), how grey and how
   * far toward `ink`. `openLevel` is the share of that shade a city screen
   * shows with the mode off (the mode shows all of it). `openRim` and
   * `manageRim` are the share of the rim in the two views: the mode has
   * outlines, so its rim is fainter. `fadeMs` is how long a change takes.
   */
  citizens: Omit<typeof viewJson.territory.citizens, CitizenColorKey | 'ground'> & Record<CitizenColorKey, number> & {
    ground: Omit<typeof viewJson.territory.citizens.ground, 'ink' | 'rim'> & { ink: number; rim: number };
  };
}

/**
 * The lenses: the yield glyphs, the resource roundels, and the settler site tint.
 *
 * The yield colours are written out as hex rather than referenced from the board
 * palette on purpose. They are the *interface's* yield voices — the same green,
 * orange and gilt the city panel and the top bar count in — muted a step for the
 * diorama. A player who has learned that green means food in the HUD must not
 * have to learn a second vocabulary on the board.
 *
 * The three yield numbers used to be pips: coloured dots, one per point. They
 * are glyphs now — a sheaf, a hammer, a coin, drawn in the badge stroke language
 * and rasterised into the tile atlas (`badges3d.ts`) — because a dot can only
 * say *how many* and the player still had to remember which row was which. The
 * *disc* under each glyph is what survived the rework: the voice colour as a
 * mass is what makes a row readable across a table, and a thin green stroke on
 * green grass is not.
 *
 * The discs are stacked rather than spaced, and smaller than they were. Four
 * separate tokens with gaps between them took the width of the hex they were
 * printed on, which is space the terrain, the props and the unit standing there
 * all need more than the readout does; overlapped, four points cost about half
 * that. `yieldStackStep` sets the overlap, `yieldShadow*` sets the shading that
 * keeps overlapping discs of one colour countable.
 */
interface LensSpec {
  /** Side of one yield glyph's quad, in world units. */
  glyphSize: number;
  /**
   * How far along the row each glyph after the first steps, as a fraction of
   * the *printed disc's* diameter — not of the quad, which carries transparent
   * margin the eye never sees.
   *
   * Well under 1, so the discs overlap like a fanned stack of coins rather than
   * standing apart as separate tokens. Four of them then cost about half the
   * hex a spaced row used to, which is the whole point: the glyphs are a
   * readout printed *on* a tile that also has terrain, props and a unit on it.
   */
  yieldStackStep: number;
  /** Gap between the rows — one row per yield voice. */
  rowSpacing: number;
  /**
   * Most glyphs ever stacked for one yield. Past it the row becomes one glyph
   * and a numeral — five identical marks is a number nobody reads at a glance,
   * and a stack that deep stops being countable at all.
   */
  yieldStackMax: number;
  /**
   * The voice disc's radius as a fraction of its atlas cell, and how far its
   * drop shadow is offset from it (same units).
   *
   * Both live here rather than in `icons` because they are the same decision as
   * `yieldStackStep`: how much of the quad is ink decides how far two quads must
   * sit apart to overlap by the fraction asked for. The disc is smaller than a
   * parchment roundel's (`paperRadiusFraction`) by about the offset, so the
   * shadow has room inside the cell and cannot bleed into its neighbour.
   */
  yieldDiscRadius: number;
  yieldShadowOffset: number;
  /**
   * How far the shadow is mixed toward ink from its own voice colour — a shade,
   * not an alpha. The tile atlas is alpha-*tested* and opaque (see `TileIcons`),
   * so a translucent shadow is not available to bake: anything under the cutoff
   * disappears and anything over it prints at full strength. A darker shade of
   * the disc's own colour is what this renderer says "underside" with anyway —
   * it is `sideDarken` by another name.
   */
  yieldShadowShade: number;
  /** The "and this many" numeral beside a stacked-out glyph. */
  numeralSize: number;
  numeralGap: number;
  /** How far the flat icons sit above the tile face, on top of `overlay.lift`. */
  glyphLift: number;
  /** Side of a resource roundel's quad, in world units. */
  resourceIconSize: number;
  /**
   * How high a resource marker's roundel floats above the tile face, measured to
   * its *centre*, in world units.
   *
   * The number that decides whether the marker reads as planted or as litter: it
   * has to clear the diorama props under it — the tallest of which is about half
   * a hex — without floating so far that the eye stops connecting it to the
   * ground it names. It is also the pin's length, because the pin runs from the
   * face to the roundel's centre; one tunable, not two that can disagree.
   */
  resourceMarkerLift: number;
  /**
   * How far the marker's anchor is nudged toward the tile's upper edge (−z, which
   * is up-screen under this camera), in world units.
   *
   * The yield glyphs still lie flat in the middle of the hex, so a pin planted
   * dead centre would come up through them. This is the offset that keeps the
   * two readouts out of each other's way.
   */
  resourceMarkerOffset: number;
  /**
   * The other half of that nudge: how far the anchor moves *across* the hex
   * (−x, which is left on screen), in world units.
   *
   * It exists because the collision that matters most is not with the ground at
   * all — it is with the unit standing on the tile, whose class badge floats
   * centre-top over its head. Raising the marker cannot win that argument, and
   * z buys little on screen because the camera's tilt squashes it; x is
   * unsquashed, so this is the number that actually separates a marker from a
   * badge. Together with `resourceMarkerOffset` it plants the pin toward the
   * hex's upper-left corner, well inside the tile it names.
   */
  resourceMarkerOffsetX: number;
  /** The pin under a marker: its radius at the top, and its taper toward the
   * ground as a fraction of that. Ink-coloured, one instanced draw for the lot. */
  resourceStemRadius: number;
  resourceStemTaper: number;
  resourceStemColor: number;
  /**
   * The settler lens's recommendation mark (`src/art/settleMarks.ts`): the disc's
   * size, how far it stands off the ground, and the shoulder of the hex it is
   * planted on.
   *
   * A set of its own rather than the resource marker's reused, because the two
   * stand on the **same hex at the same moment** — a recommended site with wheat
   * in it wears both — and the pair has to be legible together. The offsets put
   * this one on the upper *right*, opposite the roundel, with the yield glyphs
   * between them.
   *
   * Larger than `resourceIconSize` on purpose: a roundel names a thing on the
   * ground and is read once, while this is an answer the board is volunteering
   * and has to be seen without being looked for.
   */
  settleMarkSize: number;
  settleMarkLift: number;
  settleMarkOffset: number;
  settleMarkOffsetX: number;
  settleStemColor: number;
  foodColor: number;
  productionColor: number;
  goldColor: number;
  scienceColor: number;
  cultureColor: number;
  faithColor: number;
  /**
   * Ground the reducer would refuse a city on, in a refusal ink rather than a
   * shade: crimson, the colour this interface already says *no* in (the attack
   * tint, a camp under the explorer lens). A darkening said "this hex is dim",
   * which a player reads as fog long before they read it as a rule.
   */
  siteRefusedColor: number;
  siteRefusedOpacity: number;
  /**
   * A luxury on the ground, ringed in grape so a settler can aim at one.
   *
   * A ring and never a wash: the wash is spoken for by the site grades, and this
   * is a fact about what is *on* the hex rather than about what a city there
   * would be — so it is drawn on refused ground too. Inset by
   * `siteLuxuryRingScale` so it sits inside an estuary's ring rather than in it.
   */
  siteLuxuryColor: number;
  siteLuxuryRingOpacity: number;
  siteLuxuryRingScale: number;
  /**
   * The two things that decide a city site, each with its own ink: a tile
   * touching the sea, and a tile with fresh water. See `lens3d.ts`.
   */
  siteCoastColor: number;
  siteFreshColor: number;
  siteOpacity: number;
  /** An estuary is both: the two inks blended by `mix`, ringed, and stronger. */
  siteEstuaryMix: number;
  siteEstuaryOpacity: number;
  siteEstuaryRingOpacity: number;
  /**
   * The explorer lens: an unclaimed discovery site, and — in a hostile ink — a
   * barbarian camp the seat has charted.
   *
   * Two colours and no grades, unlike the settler lens's four, because the lens
   * answers one question with two answers: *go here* and *do not walk into
   * that*. The ring is at full opacity on both, which is the "strong ring" this
   * lens is for: a discovery is a handful of hexes on a whole map and the point
   * is to be able to find it without hunting.
   */
  discoveryColor: number;
  discoveryOpacity: number;
  discoveryRingOpacity: number;
  campColor: number;
  campOpacity: number;
  campRingOpacity: number;
  /**
   * The settler lens's third tint: legal ground with no water. Its own opacity,
   * because straw over green grass is weaker than the two blues at the same
   * strength. Land that takes no city has a fourth tint, `siteRefusedColor` at
   * `siteRefusedOpacity`: a muted red, much lighter than the three.
   */
  siteDryColor: number;
  siteDryOpacity: number;
  /** The marks that mean "we recommend this hex", and the explorer lens's marks. See `LensAdviceSpec`. */
  advice: LensAdviceSpec;
  /**
   * The faith lens: how heavily a town under the tide is washed, and how the
   * things worth pointing at on it are ringed.
   *
   * There is deliberately **no colour here**. Every other lens picks its own
   * inks; this one paints in whoever founded the faith that is pressing, because
   * the whole question it answers is "whose argument is this", and a palette of
   * its own would be a second vocabulary for something the board already says in
   * twelve tinctures.
   *
   * `faithFullPressure` is the pressure at which a hex is washed at
   * `faithOpacity` — the saturation point of the alpha ramp, in the tide's own
   * units, so retuning `rules.religion.siteStrength` and this together keeps the
   * picture honest. Below it the wash falls off toward `faithMinOpacity`, which
   * is a floor rather than zero: a town one point of pressure from turning must
   * be visible, and an invisible answer is indistinguishable from no answer.
   *
   * `faithFollowRing*` and `faithPressedRing*` are the city rings the
   * 2026-08-28 ruling added: strong and bright for a town that **follows** a
   * faith (`cityReligion` names a majority), faint for one merely **pressed** by
   * one it does not yet follow. Two grades rather than the site ring's one,
   * because "flying the banner" and "under a tide that has not yet turned it"
   * are different enough answers that one ring cannot honestly stand for both.
   */
  faithOpacity: number;
  faithMinOpacity: number;
  faithFullPressure: number;
  faithSiteRingOpacity: number;
  faithSiteRingScale: number;
  faithFollowRingOpacity: number;
  faithFollowRingScale: number;
  faithPressedRingOpacity: number;
  faithPressedRingScale: number;
}

/**
 * How the units are drawn.
 *
 * `style` is the whole of the art-direction switch: `pieces` is the sculpted
 * toon miniature the board was designed around and the default, `sprites` swaps
 * in painted billboards for the unit types that have artwork and falls back to
 * the sculpt for the ones that do not. Both paths are maintained — see
 * `pieces.ts` — so this is a one-word edit in `data/view3d.json` and nothing
 * else. `pieces.html` shows both side by side.
 */
interface UnitStyleSpec {
  style: 'pieces' | 'sprites';
  /** World-space hull widths; unit hover leaves the board's ink untouched. */
  outlineWidth: number;
  hoverOutlineWidth: number;
  /**
   * How strongly a unit's x-ray ghost shows through whatever is standing in
   * front of it — see `MaterialLibrary.silhouette`.
   *
   * The one number that decides whether the feature reads as "there is a piece
   * behind that pine" or as "the pine has gone translucent". Low by design: a
   * silhouette is a *hint about position*, not a second way to look at a unit,
   * and everything a player needs to identify the piece is on the badge floating
   * clear of the canopy anyway.
   */
  silhouetteAlpha: number;
  /**
   * The ink an **enemy's** piece is outlined and ghosted in — a red of the
   * board's own that is deliberately no seat's colour (`warRed`).
   *
   * The user's ruling of 2026-09-03: *"units that belong to players you're at
   * war with should glow red. Please use a red that's different from the
   * current crimson player type."* So it is a palette entry rather than a reuse
   * of `crimson` or `oxblood` — the first is a seat may wear, the second is the
   * deck's word for blood — and it is a *hostility* mark rather than a seat
   * mark: an empire you have declared on reads as something you may hit.
   *
   * It reaches exactly two of the three meshes a piece is drawn from: the
   * outline shell and the x-ray ghost. The sculpt's body keeps the owner's own
   * colour, because the question a player asks first is still *whose is it* —
   * the glow answers *may I hit it*, which is the second question and belongs
   * on the rim.
   *
   * **The wild is not glowed** (user, 2026-09-08; `hostileOwners` in
   * `pieces.ts` holds the clause). A barbarian piece is `wildRed` to the ankles
   * now, so a red rim and a red ghost over a red body would be three reds on
   * one piece and would put the wild back in the crimson seat's family — which
   * is the whole thing the base colour was moved to fix.
   */
  hostileGlow: number;
  /**
   * How far the outline shell's ink is mixed toward `hostileGlow`.
   *
   * `pieces.routedWash`' twin one layer over and spent through the same
   * machinery (`InstanceCollector.setShellWash`). High by design: a rim that is
   * *slightly* redder than the ordinary outline is a rim nobody notices, and
   * the whole point of the mark is that a board full of pieces reads at a
   * glance. 0 turns the glow off without deleting it; 1 replaces the outline's
   * ink outright.
   */
  hostileGlowMix: number;
  /** The one-time glow on a piece that gained a line trait. See `TraitGlowSpec`. */
  traitGlow: TraitGlowSpec;
  sprite: SpriteSpec;
}

/**
 * **The trait glow** (Scientific batch S10): the gilt glow a piece wears for a
 * moment on the turn its line gains a trait (`traitGlow.ts`). Its outline
 * shell is washed toward `color` and back, so the glow restores the piece's
 * resting look exactly.
 */
interface TraitGlowSpec {
  /** The glow's ink: the interface's gilt (`--gilt`), the ink of "yours". */
  color: number;
  /** How long the whole glow lasts, in milliseconds. Zero or less is no glow. */
  durationMs: number;
  /** How far toward `color` the outline goes at the top of the glow, 0 to 1. */
  peak: number;
  /** The share of the duration spent rising, 0 to 1. The rest is spent settling. */
  rise: number;
  /**
   * The glow's strength above which the outline is drawn at the hover width.
   * The width has two values only, so the colour carries the smooth part.
   */
  widenAt: number;
}

/**
 * The billboard sprites: how the source art is keyed, and how big it stands.
 *
 * The source images are opaque illustrations on a white ground with no alpha
 * channel at all, so the transparency is *made* at load time by thresholding
 * whiteness (see `sprites3d.ts`). Both ends of that threshold are here because
 * they are the two numbers anybody re-tuning a new drop of art will reach for
 * first, and neither of them is a fact about the code.
 */
interface SpriteSpec {
  /**
   * Card height as a multiple of a hex's width (twice the circumradius).
   *
   * The one number that decides whether the art belongs on the board. A standee
   * wants to be *slightly* larger than the sculpt it stands beside
   * (`pieces.heights.foot`, 0.94 world units) — a printed figure is a figure, not a
   * monument — and the source art fills about 92% of its own frame, so the
   * figure ends up a shade over one world unit tall against houses of about a
   * half. Raising this past ~0.8 is what made the first pass tower over the town
   * it was walking through.
   */
  heightInHexWidths: number;
  /** How far above the tile face the billboard's base sits. */
  lift: number;
  /** Whiteness (0..1) at and above which a pixel becomes fully transparent. */
  keyThreshold: number;
  /** Width of the ramp below the threshold, over which alpha falls to 0. */
  keyFeather: number;
  /** Alpha below which a fragment is discarded outright. */
  alphaTest: number;
  /** The blob shadow that glues a billboard to its tile. */
  shadowRadius: number;
  shadowOpacity: number;
  shadowColor: number;
  standee: StandeeSpec;
}

/** The foot the card stands in. All lengths in hex radii. See `standeeBase`. */
interface StandeeBaseSpec {
  radius: number;
  thickness: number;
  /** How much the ellipse is squashed across the card's plane. 1 is a circle. */
  squash: number;
  collarScale: number;
  collarThickness: number;
  tabWidth: number;
  tabHeight: number;
  tabThickness: number;
  /** How far above the tile face the foot sits, clearing the blob shadow. */
  lift: number;
}

/**
 * The die cut: how a keyed illustration is turned into a printed standee.
 *
 * See the `sprites3d.ts` docblock for why the art is reframed as print at all.
 * The pixel widths are authored at `referencePx` and scaled to whatever
 * resolution the image actually arrives at, so re-exporting the art larger keeps
 * the same border rather than halving it.
 */
interface StandeeSpec {
  referencePx: number;
  /** Parchment margin dilated out of the figure's silhouette, in pixels. */
  borderPx: number;
  /** Ink line printed around the outside of that margin, in pixels. */
  rimPx: number;
  /** Ramp fading the ink line's outer edge, so `alphaTest` has a middle to cut. */
  edgeFeatherPx: number;
  /** Keyed alpha (0..255) at and above which a pixel counts as the figure. */
  maskAlpha: number;
  paperColor: number;
  rimColor: number;
  base: StandeeBaseSpec;
}

/**
 * The chart-table: the surface the board is lying on.
 *
 * The board is a diorama and it has to be *somewhere*. A flat colour behind it
 * reads as a void — the pieces float in nothing — so what surrounds the board is
 * a table: aged vellum, lit toward the middle and falling off into the dark at
 * the far edges of the room. It is deliberately a shade deeper than the HUD's
 * parchment, so a panel laid over it still lifts off the page.
 *
 * This surface is where the fog of war will eventually live: unexplored ground
 * is not black, it is *chart the magister has not drawn yet* — blank vellum with
 * faint hex ghost-lines ruled on it. That is not built (see `docs/design-notes`
 * Entry VII), but it is why this is its own block rather than two loose keys
 * under `look`: the ghost-line colour, weight and opacity join it here when the
 * time comes, and the unexplored-tile fill is `color` by definition.
 */
interface TableSpec {
  /** The lit table tone, and the colour the scene clears to. */
  color: number;
  /** What it falls off to at the far edge of the room. */
  edgeColor: number;
  /** World units, past the board's rim, over which it reaches `edgeColor`. */
  edgeFalloff: number;
  /** Hex radii of table left lit past the board's rim before the fall-off. */
  edgePad: number;
  /** How far past the board the surface extends, in world units. */
  reach: number;
}

/**
 * Fog of war, drawn as the chart-table finishing what it started.
 *
 * Entry VII of the design ledger put the board on a magister's chart-table and
 * said the backdrop would *become* the fog: unexplored ground is not black, it
 * is chart nobody has drawn on yet. This block is that promise cashed. There are
 * three states and each is a different kind of drawing decision:
 *
 *   hidden    the diorama is gone — every instance on the hex zero-scaled — and
 *             what is left is a blank vellum patch with a faint hex ruled on it,
 *             plus, very occasionally, a serpent (`serpentChance`).
 *   explored  the diorama is there and *knocked back*: every instance's tint is
 *             multiplied by `exploredTint`. Remembered, not watched.
 *   visible   untouched.
 *
 * The knock-back is deliberately **loud**. A remembered region has to read as a
 * different state of the world at a glance — the currently-watched ground is a
 * lit bubble and everything else is chart — so `exploredDim` starts at a value
 * nobody would call subtle and is meant to be tuned *down* from obvious rather
 * than up from invisible. Half-strength desaturation is the kind of thing that
 * looks careful in a screenshot and is invisible in play.
 *
 * It is a **wash and a knock-back**, in that order, and it took a regression to
 * learn that it has to be both. The wash is the look: every instance's ink is
 * mixed toward `exploredWash` — a flat grey-vellum — so remembered ground loses
 * its *colour* and reads as chart rather than as night. On its own it is also
 * very nearly invisible, because a lerp toward a mid-luminance tan is a hue
 * move and not a light one, and the terrain palette is *deliberately* pitched in
 * that same mid band: mixed halfway to `chartWash`, sage lands 4% **brighter**
 * than it started and lagoon 16% brighter. The board on either side of the
 * frontier came out the same picture, and on the water the remembered half was
 * the lit one.
 *
 * So the mix is followed by `exploredShade`, which takes the light out of the
 * washed result. That is what makes the watched region a lit bubble — a bubble
 * needs something darker around it, and no amount of greying is darker. The two
 * numbers say different things and are tuned separately: `exploredDim` is *how
 * much of the colour is gone*, `exploredShade` is *how much of the light is*.
 * The mechanism that gets both through a multiplier-only tint attribute is
 * `InstanceCollector.setWash`.
 */
interface FogSpec {
  /**
   * How far a remembered tile's ink is mixed toward `exploredWash`: 0 leaves it
   * alone, 1 replaces it entirely. **The fog's one prominent tuning knob.**
   */
  exploredDim: number;
  /**
   * How much light is taken out of the washed result: 0 is the pure wash — which
   * is what shipped with M8 and what nobody could see — and 1 is black.
   *
   * Separate from `exploredDim` because the two are separate perceptual claims
   * and one of them cannot be made by the other (see the block docblock). This
   * is the one that decides whether the frontier is legible from across the
   * room; `exploredDim` decides what the far side of it looks *like*.
   */
  exploredShade: number;
  /** The flat tone remembered ground is washed toward. Grey vellum: chart. */
  exploredWash: number;
  /** The blank chart a hidden tile shows: colour, cover and how far it floats. */
  chartColor: number;
  chartOpacity: number;
  /** Chart patch size as a fraction of the hex radius. */
  chartScale: number;
  chartLift: number;
  /** The hex ruled on the blank chart. */
  ghostColor: number;
  ghostOpacity: number;
  /** Ring outer radius and band width, as fractions of the hex radius. */
  ghostOuter: number;
  ghostWidth: number;
  ghostLift: number;
  /**
   * Chance a hidden tile carries a serpent, hashed per tile — so it is a fixed
   * property of the map rather than something that appears and disappears as the
   * fog moves over it.
   */
  serpentChance: number;
  /**
   * How much unexplored elbow room a serpent needs: it is only drawn on a tile
   * whose whole disc of this radius is also hidden, which is what makes the
   * marginalia mass in the *empty quarters* of the chart instead of speckling
   * the frontier a scout has half-opened.
   */
  serpentRegion: number;
  /** Serpent decal size as a fraction of the hex radius, and its float. */
  serpentSize: number;
  serpentLift: number;
  /**
   * The inscription — *hic svnt dracones* — rolled on its own stream and drawn
   * larger than the serpent, because it is *words*: a two-line plate at the
   * serpent's size would be four pixels of cap height at game zoom and read as a
   * smudge. It spills over its own hex on purpose, the way a legend on a real
   * chart is written across the water rather than inside a square.
   *
   * A hex that rolled a serpent never also rolls the inscription (see
   * `buildChart`), so the two chances are near enough independent and neither
   * has to be tuned against the other.
   */
  draconesChance: number;
  draconesSize: number;
  draconesLift: number;
}

interface LookSpec {
  lightAzimuth: number;
  lightElevation: number;
  /** Inverted-hull thickness in world units. 0 disables the outline pass. */
  outline: number;
  rampSteps: number;
  /** How dark the bottom band of the toon ramp is allowed to get. */
  rampFloor: number;
  shadows: boolean;
  shadowMapSize: number;
  shadowBias: number;
  shadowNormalBias: number;
  lightDistance: number;
  /** Shadow frustum half-extent, as a multiple of the camera's frustum. */
  shadowExtent: number;
}

interface CameraSpec {
  elevation: number;
  /** The steeper overview used while a city screen is open. */
  cityElevation: number;
  azimuth: number;
  frustum: number;
  minFrustum: number;
  maxFrustum: number;
  eyeDistance: number;
  /** Slack left around the board when framing it. */
  fitPadding: number;
  /** Duration of an animated pan to a point, in milliseconds. 0 disables it. */
  panMs: number;
  /**
   * World-unit distance below which an animated pan just jumps. A 600 ms tween
   * across a third of a hex is not a camera move, it is lag.
   */
  panSnapDistance: number;
  /**
   * Screen-pixel rightward bias `DioramaCamera.frameCells` applies to its
   * target, so a framed city's work radius lands in the **clear ground between
   * the city mode's two rails** rather than behind one of them. Half the
   * difference between what the two sides cover — see `frameCells`'s docblock.
   *
   * It therefore moves whenever either rail's width does, and both are CSS
   * numbers in another file. Two eras of this number:
   *
   *   · while the city screen was one fixed panel in the right-hand dock, it
   *     was half that panel's whole footprint — 150 at 286px wide, then 177
   *     when the 2026-08-27 legibility pass widened it to 340.
   *   · since the mode landed (`docs/city-screen.md`, revision 3) the screen
   *     has a rail on *each* side, so what is off-centre is only the
   *     difference: (264 + 14) − (230 + 14) = 34, halved, is **17**. A framed
   *     town sits a touch left of dead centre, which is the middle of the
   *     board the rails leave between them.
   *
   * The rule is written down at both ends (`style.css`'s `.city-rail` carries
   * the other half) and pinned in `test/ui/cityScreen.test.ts`.
   */
  cityFrameBiasPx: number;
  /**
   * How many screen pixels of the canvas's width the city mode's two rails
   * cover between them (their widths plus their gutters, `.city-rail` and
   * `.city-body` in `style.css`), so the work radius is fitted to the clear
   * ground *between* the rails rather than to the whole canvas (the user,
   * 2026-09-07: "some of the tiles sit behind the menu panels"). A fixed pixel
   * figure for `cityFrameBiasPx`'s reason: a rail is a CSS width regardless of
   * zoom. The camera cannot read the stylesheet, so the two are kept in step by
   * `test/ui/cityScreen.test.ts`.
   */
  cityFrameInsetPx: number;
  /**
   * How close a brand-new game's opening camera sits, as a fraction of the
   * way from the ordinary `frustum` down to `minFrustum` (the closest zoom
   * the camera allows) — 0 opens at the ordinary zoom, 1 opens fully zoomed
   * in on the founder. Read once, at boot, by `DioramaCamera.openAt`; a
   * loaded save never reads it (see `main.ts`'s `boot`/`adoptGame` — Entry
   * "boot camera", 2026-08-30).
   */
  startZoom: number;
}

/**
 * The city screen's vignette — see `vignette3d.ts` for what it draws and why it
 * is screen space.
 *
 * The two radii are in units of *one work radius of ground*: 1.0 is exactly the
 * outer edge of the tiles the open city can work, so `innerRadius` says how much
 * air the ring is given before the wash starts and `outerRadius` says where the
 * wash has reached full strength. They are the only numbers here that are not a
 * matter of taste — everything else on this spec is.
 */
interface VignetteSpec {
  /** Fully clear out to this multiple of the work radius. */
  innerRadius: number;
  /** Fully washed beyond this multiple. Must exceed `innerRadius` to be soft. */
  outerRadius: number;
  /** How dark the wash gets at full strength, 0–1. */
  opacity: number;
  /** Palette name of the ink the wash is laid in. */
  color: number;
  /** Fade in and out, in milliseconds. 0 makes it instant for everybody. */
  fadeMs: number;
}

interface LightSpec {
  keyColor: number;
  keyIntensity: number;
  skyColor: number;
  groundColor: number;
  hemiIntensity: number;
  ambientColor: number;
  ambientIntensity: number;
}

interface OverlaySpec {
  /** How far above a tile's top face a decal floats, in world units. */
  lift: number;
  /** Reachable decal size as a fraction of the hex radius. */
  reachableScale: number;
  /** Continuous movement frontier; tile centers remain clear. Widths are world units. */
  rangeColor: number;
  rangeOpacity: number;
  rangeWidth: number;
  rangeBackingColor: number;
  rangeBackingOpacity: number;
  rangeBackingWidth: number;
  pathColor: number;
  pathOpacity: number;
  pathDotRadius: number;
  pathDotHeight: number;
  /** The last waypoint's dot is this much larger than the rest. */
  destinationScale: number;
  hoverColor: number;
  selectionColor: number;
  /** Outer radius of a highlight ring, as a fraction of the hex radius. */
  ringOuter: number;
  /** Ring band width, as a fraction of the hex radius. */
  ringWidth: number;
  ringOpacity: number;
  /**
   * The selected unit's *stored* order, drawn under the hovered preview.
   *
   * Quieter than the preview on every axis — dimmer, smaller, and only every
   * `committedStride`-th waypoint, which is what turns a line of chips into a
   * dashed one. A committed route that looked like a proposal would be read as
   * one.
   */
  committedColor: number;
  committedOpacity: number;
  committedScale: number;
  committedStride: number;
  /**
   * **The turn medallions** — the mark on the hex each turn's march ends on
   * (`docs/flags.md` (bbb)). One drawn object in one style, printed from the
   * tile atlas (`MEDALLION_CELLS` in `badges3d.ts`, where the border's own
   * knobs live under `icons`); these three are what the *board* decides about
   * it.
   *
   * Size as a fraction of the hex radius, and it is the number that matters:
   * a medallion has to be readable at game zoom and must not cover the piece
   * standing on the hex it marks. See the flair gallery's stall, which is a
   * slider on exactly this.
   */
  medallionScale: number;
  /**
   * How much larger the **destination's** medallion is drawn than the rests on
   * the way to it — `destinationScale`'s rule for a mark that carries a number.
   * A multiple of `medallionScale`, so dialling the size moves all of them.
   */
  medallionDestinationScale: number;
  /**
   * How loud a medallion on the **hovered** route is: the proposal the cursor
   * is making, and the loudest of the two.
   */
  medallionOpacity: number;
  /**
   * And on the **committed** route: quieter, for `committedOpacity`'s reason
   * exactly — one is a proposal, the other a decision already taken, and both
   * are on screen together every time somebody hovers a new destination for a
   * marching piece.
   */
  medallionQuietOpacity: number;
  /**
   * Tiles the selected unit could attack this turn.
   *
   * The same decal the reachable set uses and deliberately so — it answers the
   * same shape of question, "where can this piece act" — but in the selection's
   * vermilion rather than bone, because the *kind* of act is the whole of the
   * difference. It sits under the reachable wash at a lower opacity so that a
   * tile which is both (an enemy standing somewhere you could also walk) still
   * reads as a fight rather than as a stroll.
   */
  attackColor: number;
  attackOpacity: number;
  /**
   * The settler lens's hover preview: the ring of ground a city founded on the
   * hovered hex would work.
   *
   * Parchment rather than bone, quiet, and drawn as chips a good deal smaller
   * than the hex — all three because it shares the screen with the reachable
   * wash of the very settler that raised the lens, and a second bone-white
   * full-bleed wash under that one would be unreadable. See `OverlayState.siteRadius`.
   */
  siteRadiusColor: number;
  siteRadiusOpacity: number;
  siteRadiusScale: number;
  /**
   * The rings an action preview draws on its hexes (the unit sheet's "Find
   * Stone Circle sites", a rite's targets): a ring and a light fill of the same
   * colour. The colour is the trade route's amber, not the cream of the
   * movement frontier and the hover ring, because a site ring in cream read as
   * part of the worker's own movement outline and could not be told from the
   * hover ring on the hex under the pointer.
   */
  actionPreviewColor: number;
  actionPreviewOpacity: number;
  actionPreviewFillOpacity: number;
  /**
   * A trade route being aimed: the road a caravan would walk to a candidate
   * town.
   *
   * Gilt, and it is the only route on this board that is. The three marks a
   * player can have on screen at once are a *proposal* (`path`, bone), a
   * *decision already taken* (`committed`, bone and dashed) and this one — and
   * this one is neither: it is a preview of a thing that will run for twenty
   * turns and pay a town every one of them, and it wants to be told apart from
   * an ordinary march at a glance rather than by counting chips. Gold is the
   * word this world already uses for "worth something", which is why it is spent
   * carefully and why nothing else in this layer takes it.
   *
   * Dashed like the committed route (`routeStride`) rather than solid like the
   * preview, because it is a *road* and roads on this board are drawn as runs
   * rather than as walks. See `OverlayState.route`.
   */
  routeColor: number;
  routeOpacity: number;
  routeScale: number;
  routeStride: number;
}

interface HpBarSpec {
  /** Bar width in world units. */
  width: number;
  height: number;
  /**
   * The narrowest the fill is ever *drawn*, in world units. See `hpBarFillWidth`
   * in `pieces.ts`, which is the one place it is applied.
   *
   * The board is orthographic and the camera's default half-frustum is fourteen
   * world units, so on a nine-hundred-pixel viewport a world unit is about
   * thirty-two pixels and the whole bar is twenty-one of them. An *exact* fill
   * for a piece at one hit point of a hundred is therefore two tenths of a
   * pixel wide — a quad no pixel centre lands inside, which the rasteriser
   * drops entirely. The backing is a constant width and survives, so what the
   * player sees is a bar with nothing in it: a living unit drawn as a dead one
   * (user, 2026-08-28, "the health bar was empty"). The arithmetic was right the
   * whole time; being right to four decimal places is what made it invisible.
   *
   * Under seven per cent of the bar, so the pip never materially overstates how
   * hurt a piece is — a unit at one point and a unit at seven read alike, and
   * both read as *nearly dead*, which is the thing the player has to see from
   * across the board.
   */
  minFill: number;
  /**
   * How far the bar's centre floats above whatever is under it.
   *
   * That used to be the top of the piece and is now the top of the *badge* (see
   * `BadgeSpec` and `hpBarY` in `badges3d.ts`), which is why the number shrank
   * when the badges landed: the bar climbed a badge's worth on its own.
   */
  lift: number;
  backColor: number;
  /** Fill colour when the unit is hurt, and when it is nearly whole. */
  fillColor: number;
  goodColor: number;
}

/**
 * The floating unit badges: the parchment roundel over every piece.
 *
 * Fifteen sculpts became eight model classes (`ModelClass` in
 * `src/sim/unitData.ts`) because the differences between a swordsman and a
 * longswordsman were real and invisible. What tells them apart now is this: a
 * small camera-facing disc above the unit, parchment with an ink class icon,
 * rimmed in the owner's colour. It is the Civ convention and it works for the
 * Civ reason — the silhouette says *what kind of thing*, the tag says *which
 * one*, and only the tag has to be legible at a glance.
 *
 * Deliberately a thing in the world and not an interface overlay. Badges are
 * depth-tested like the piece they name, so a unit behind a mountain has a badge
 * behind a mountain; the alternative — the `onTop` treatment the HP bars and the
 * route dots get — would leave a field of tags hovering over a ridge with
 * nothing under them. They are drawn *after* those overlays all the same, so a
 * selection ring cannot paint over the tag it is drawn around; the two are
 * different questions and `RENDER_ORDER` in `instances.ts` answers the second.
 */
interface BadgeSpec {
  /** Roundel diameter in world units. */
  diameter: number;
  /** Clearance between the top of the unit's visual and the disc's underside. */
  lift: number;
  /** Width of the player-coloured rim, in world units. */
  rimWidth: number;
  /** Segments around the rim ring. See `discRing`. */
  rimSegments: number;
  /**
   * How far under the rim the parchment reaches, as a fraction of the rim's
   * width. The rim is geometry and the parchment is texture, so this is what
   * keeps the disc's antialiased edge hidden behind an opaque band instead of
   * fringing against the board.
   */
  paperOverlap: number;
  /** Palette names: the roundel's paper, and the ink the icon is drawn in. */
  paperColor: number;
  inkColor: number;
  /**
   * The wild's own paper, ink and rim — the whole of what makes a barbarian
   * piece read as one.
   *
   * The barbarian seat is a `Player` like any other (`Player.barbarian`, Entry
   * XX) and so it draws a piece in a seat colour like anybody's, which is
   * exactly the complaint: "barbarian icons should have red tint … should look
   * different than a player unit" (user, 2026-08-27). A seat colour is a *name*
   * — Crimson, Teal, Raven — and the wild is not a name a player negotiates
   * with, so it is given a different *paper* rather than a thirteenth tincture.
   *
   * **The red is the paper now** (user, 2026-09-08: *"the barbarian colors and
   * the crimson color are too similar … barbarian units having red as its icon
   * base color instead of its outline"*). The first answer put oxblood on the
   * mark and the rim and left the disc parchment, which spent the whole of the
   * wild's red on two thin strokes — and a thin red stroke beside the crimson
   * seat's own red pieces is exactly the confusion the ruling names. So the
   * roundel is `wildRed`, the seat's own ink (`seatBarbarians` in
   * `src/sim/state.ts` holds the same string), and nothing about a wild badge is
   * a stroke of colour that could be mistaken for a seat's.
   *
   * Three colours and not one because the badge has three surfaces and each one
   * answers a different question. The **ink is inverted to `bone`**: black on
   * `#7a1f2b` is 1.36 to one and unreadable, white on it is 8.15, so the mark
   * that names the unit survives being ten pixels of stroke on its own paper —
   * which is the check the ruling asked for ("double check the icon is still
   * legible, and invert the black to white if needed"). The **rim is
   * `vellumDeep`**, no longer red at all: a ring of the disc's own colour would
   * be invisible, and a pale ring is what the selection lift reads against.
   */
  wildPaperColor: number;
  wildInkColor: number;
  wildRimColor: number;
  /**
   * Badge overrides by unit id — the view layer's own answer to "which mark
   * names this row", read after `greatWork` and `consecrates` and before
   * `modelClass` (see `badgeClassFor` in `board3d.ts`).
   *
   * A *view* table and not a column on `UnitDef`, because which drawing a row
   * wears is a fact about the art and not about the rules: `data/units.json` is
   * the simulation's file and a `badge:` field there would be the renderer
   * reaching across the fence for a decision only it can make. It is keyed by
   * unit id exactly as `pieces.byUnitType` is in `data/view.json` — the frozen
   * pipeline's own precedent for "art, keyed by row".
   *
   * The spear line is why it exists (user, 2026-08-27: "spearman line needs its
   * own icon distinct from warrior line"). A spearman is `modelClass: 'melee'`
   * and should be — it is a foot soldier and shares the sculpt — but the badge
   * is the board's only sentence about what a piece *is*, and a sword over the
   * unit you fielded specifically to stop a horse is the same wrong sentence
   * `greatPerson` and `religious` exist to prevent, one row further down.
   *
   * It began as three rows and is now the **whole roster** (user, 2026-08-28:
   * "for the sake of making unit icons clearer, could we get unique badges for
   * each unit type"), which changes what the table is for without changing what
   * it is. Three rows made it a list of exceptions to `modelClass`; naming every
   * row makes it the *register* — the one place the answer to "which mark names
   * this piece" is written down, with `modelClass` demoted to the answer for a
   * row that has not been drawn yet. Naming a row whose class would have given
   * the same cell (`"swordsman": "melee"`) is therefore deliberate and not
   * redundant: the table is meant to be read as the complete list, and a row
   * missing from it is a row nobody has decided about.
   *
   * Values are validated against `BADGE_CELLS` at load, so a typo is a loud
   * failure rather than a badge that silently falls back to the sword.
   */
  byUnitType: Readonly<Record<string, string>>;
  /** `shade` amount applied to the rim of the selected unit's badge. */
  selectedRimShade: number;
  /**
   * How solid the badge of a unit with nothing left to do this turn is drawn,
   * from 0 to 1 (the user, 2026-11-23: fade the icons of units that have
   * completed their turns). It applies to the viewing seat's own units, on the
   * board and in a town's garrison row.
   */
  spentOpacity: number;
  /** Atlas cell size in pixels, and how many cells per row. */
  atlasCell: number;
  atlasColumns: number;
  /** Icon box side, as a fraction of the cell. */
  iconScale: number;
  /** Alpha below which a badge fragment is discarded outright. */
  alphaTest: number;
  /**
   * How much bigger the *click* target is than the drawn disc.
   *
   * A badge is a small thing floating over a piece — around forty pixels across
   * at game zoom — and it is now a selection target (see `MapView.pickUnitBadge`
   * and the precedence table in `src/ui/controls.ts`). A pointer that has to
   * land inside the ink is a pointer that misses, so the disc a click answers to
   * is a little wider than the disc an eye sees. Never *smaller*: `badgeHitRadius`
   * clamps below 1, because a target narrower than the artwork would be a badge
   * that visibly refuses clicks that landed on it.
   */
  hitboxScale: number;
  /**
   * The worker's charge-count boss: a small numeral quad at the badge's
   * upper-right corner, standing in front of the disc and its rim. See
   * `UnitLayer.addChargeBadge` in `pieces.ts`.
   */
  chargeDiameter: number;
  /** Offset of the boss's centre from the badge's, as a fraction of `diameter`
   * along the camera's right and up axes — together, "toward the corner". */
  chargeOffsetX: number;
  chargeOffsetY: number;
  /** How far in front of the rim the boss sits, so it never z-fights it. */
  chargeNudge: number;
  /**
   * A ranked piece's boss (batch WC3): one or two chevrons on a small parchment
   * disc at the badge's upper-left corner, the opposite corner from the
   * worker's charge count. See `UnitLayer.addRankBadge` in `pieces.ts`.
   */
  rankDiameter: number;
  /**
   * Offset of the rank boss's centre from the badge's, as a fraction of
   * `diameter` along the camera's right and up axes. A negative `rankOffsetX`
   * is to the left.
   */
  rankOffsetX: number;
  rankOffsetY: number;
  /** How far in front of the rim the rank boss sits, so it never z-fights it. */
  rankNudge: number;
}

interface AnimationSpec {
  msPerHex: number;
  maxMs: number;
  /** Peak of the per-hex hop, in world units. 0 disables it. */
  hopHeight: number;
  /** How long a dying piece takes to fall over. See `DeathAnimations3D`. */
  deathMs: number;
  /** Radians it rolls through — a right angle lays a figure flat on the tile. */
  deathTilt: number;
  /** How far it sinks into the tile as it goes, in world units. */
  deathSink: number;
}

/**
 * The tile-icon atlas: how the flat marks printed on a hex are rasterised.
 *
 * The sibling of `BadgeSpec` and deliberately separate from it. Badges float in
 * the world over a piece and are ink on parchment, full stop; tile icons lie on
 * the ground and come in three flavours (resource roundels, yield glyphs on
 * their voice's colour, numerals), so they want their own cell size, their own
 * grid and their own inks. See `TileIcons` in `badges3d.ts`.
 */
interface IconSpec {
  atlasCell: number;
  atlasColumns: number;
  /** The mark's size within its cell, as a fraction. */
  iconScale: number;
  /** A numeral's cap height within its cell, as a fraction. */
  numeralScale: number;
  alphaTest: number;
  /** The roundel a resource mark and a numeral are printed on. */
  paperColor: number;
  inkColor: number;
  /** The ink a yield glyph is printed in, over its voice's own disc. */
  yieldInkColor: number;
  /**
   * The marginalia's size within its cell, and the ink it is drawn in. Larger
   * and paler than a roundel's mark: it has no disc to sit inside (see
   * `MARGINALIA_CELLS`), and it is a whisper on the chart rather than a label.
   */
  marginaliaScale: number;
  marginaliaColor: number;
  /**
   * A survey note's size within its cell (`SURVEY_MARK_CELLS`).
   *
   * The marginalia's argument, one set over: the mark has no disc to sit inside,
   * so it is sized against the cell rather than against a roundel. Its own knob
   * rather than `marginaliaScale` because the two are drawn at different
   * distances — a marginale is read on open water with nothing near it, a survey
   * note is read on a hex that may also carry a ruin's tablet. Its **ink** is
   * not a knob: it is `inscriptionColor`, the one faded hand the chart writes
   * its own remarks in.
   */
  surveyScale: number;
  /**
   * A settle mark's size within its cell (`SETTLE_MARK_CELLS`).
   *
   * Sized against the **disc** rather than against the cell, like the charges
   * and the town marks it is printed beside, which is why it is nearer
   * `chargeScale` than `surveyScale`. Its own knob all the same: a charge is
   * read on a banner at the top of the screen and this is read on open ground
   * with a settler's move highlight under it.
   */
  settleScale: number;
  /**
   * The inscription cell — *hic svnt dracones* — in the same faded marginalia
   * ink, since it is the same hand writing in the same margin.
   *
   * Five knobs because an inscription is *set* rather than drawn and type has
   * more of them than a path does: the cap height as a fraction of the cell
   * (a **maximum** — `drawInscriptionCell`'s fit step may shrink it further so
   * the widest line clears the cell), the letterspacing and the line leading
   * both in ems of that size (so the plate holds together when the size
   * moves), its ink, and the margin the fit step fits *into* (`inscriptionPad`,
   * documented on its own field below).
   *
   * Its **ink** and deliberately not its opacity, which is the trap this cell
   * walked into first. The tile atlas is *alpha-tested* (`icons.alphaTest`), so
   * a `globalAlpha` under 1 does not make a mark paler — every fragment that
   * survives the cutout is fully opaque, and all a reduced alpha actually does
   * is chew the antialiased edge off every letterform until the words look
   * broken rather than quiet. "Faint" in an alpha-tested atlas is a *colour*.
   * See `drawInscriptionCell`.
   */
  inscriptionScale: number;
  inscriptionTracking: number;
  inscriptionLeading: number;
  inscriptionColor: number;
  /**
   * The margin `drawInscriptionCell`'s fit step reserves on *each* side of the
   * cell, as a fraction of the cell — so the usable width it fits the widest
   * line into is `cell × (1 − 2 × inscriptionPad)`. `inscriptionScale` sets the
   * type's ceiling; this is what keeps a fitted plate off the cell's own edge
   * once the fit step has done its job, the way a printed page has a margin
   * distinct from its type size.
   */
  inscriptionPad: number;
  /**
   * A heraldic charge's size within its cell.
   *
   * Its own number rather than `iconScale`, because a charge is printed on a
   * plain roundel with no rim while a resource's sits inside one — so the same
   * fraction would leave the charge looking a size small beside every other mark
   * in the atlas.
   */
  chargeScale: number;
  /**
   * The turn counter's **edge and its one gilt line**, inked into the cell.
   *
   * `medallionRimWidth` and `medallionGiltWidth` are fractions of the atlas
   * cell and `medallionNumeralScale` is the numeral's own size in the same
   * units, so the mark is drawn the same whatever `atlasCell` is dialled to.
   * `medallionGiltRadius` is the odd one out: a fraction of the *paper's own
   * radius*, because the gilt line's job is to sit at a fixed proportion of the
   * counter's face however wide the paper is drawn, and a cell fraction would
   * slide it off the disc the moment `paperOverlap` moved.
   *
   * The numeral keeps a knob of its own because this disc has a border eating
   * into it where a plain numeral cell does not — see `drawMedallionCell`,
   * which has the arithmetic and the reason the gilt is drawn wider than the
   * ink it sits inside.
   */
  medallionRimWidth: number;
  medallionGiltRadius: number;
  medallionGiltWidth: number;
  medallionGiltColor: number;
  medallionNumeralScale: number;
  /** How a resource roundel's paper and rim differ by `ResourceKind`. */
  resourceKinds: Record<ResourceKind, MarkerPaperStyle>;
  /**
   * The paper every **discovery site** marker is printed on — one style for both
   * kinds, where the resources get one per kind.
   *
   * That asymmetry is the design. A resource marker's shape answers "what *sort*
   * of resource is this", because bonus, strategic and luxury are three different
   * decisions a player makes. A site marker's shape answers a question one grade
   * up — "this is not a resource at all, it is something that *happens*" — and
   * which of the two kinds it is is carried by the drawing on it (a fallen
   * column, a pair of huts; see `src/art/siteMarks.ts`). A fourth and fifth
   * resource-like silhouette would have said the opposite: that ruins and
   * villages are two more commodities to compare.
   */
  sitePaper: MarkerPaperStyle;
}

/**
 * The corner ticks, the pips, the explorer lens's soft tint and the light on a
 * ruin (`adviceMarks.ts`). Lengths are in
 * board units, with a hex of circumradius `board.hexRadius`.
 *
 * - `tick…`: six short ticks at a hex's corners. `tickLength` is the share of
 *   an edge each arm takes. A recommended city site, a worker's best hexes and
 *   the explorer lens's finds all wear them. The best one uses `tickWidthBest`.
 * - `pip…`: one to three pips on a dark plate at the foot of a recommended
 *   site. A site within `pipNear` of the best score has three, one within
 *   `pipMid` has two, the others one.
 * - `tintOpacity`, `campTintOpacity`: the explorer lens's tint inside a ruin's
 *   hex and a camp's hex. `campTickColor` is the camp's ticks, a brighter red
 *   than its tint so that they read on dark forest.
 * - `ruin…`: the still light on a ruin, a glow on the ground and an upright
 *   shaft.
 * - `worker…`: how many hexes worker advice names, how far it looks, and how
 *   near the best score a second hex must be (`src/ui/workerAdvice.ts`).
 */
export interface LensAdviceSpec {
  tickColor: number; tickPaleColor: number; tickBackingColor: number; tickBackingOpacity: number;
  tickInset: number; tickLength: number; tickWidth: number; tickWidthBest: number; tickBackingExtra: number;
  pipRadius: number; pipGap: number; pipOffset: number; pipPlateColor: number; pipEmptyColor: number;
  pipPlateWidth: number; pipPlateDepth: number; pipNear: number; pipMid: number;
  tintOpacity: number; campTintOpacity: number; campTickColor: number; tintScale: number;
  ruinGlowColor: number; ruinGlowSize: number; ruinGlowOpacity: number;
  ruinShaftWidth: number; ruinShaftHeight: number; ruinShaftOpacity: number;
  workerCount: number; workerWalk: number; workerNear: number;
}

/**
 * The three `ResourceKind`s — and, since the discovery sites joined them, the
 * site marker — read differently on sight by shape *and* colour, because colour
 * alone fails a colourblind player, and this is the one place both cues are
 * decided.
 *
 * Every field is in the same units `drawDiscCell`'s own numbers are: a
 * fraction of the atlas cell for a width, a palette name resolved to a colour
 * for an ink. The shape is baked into the atlas texture rather than into the
 * marker's geometry, which stays one plain quad per mark — see the module
 * docblock on `TileIcons` and the trap this follows from in `CLAUDE.md`: a
 * printed atlas bucket cannot be tinted or re-shaped per instance at runtime,
 * so the whole of a style's look has to be drawn into its cell at load.
 *
 * It is `MarkerPaperStyle` rather than `ResourceKindStyle` for exactly that
 * widening: what it describes is the *paper a standing marker is printed on*,
 * and a resource kind is now one of two things that picks one.
 */
export interface MarkerPaperStyle {
  /**
   * The paper's silhouette. `'circle'` is bonus's plain roundel, unchanged
   * from before this table existed. `'scallop'` gives luxury a fluted edge —
   * the coin-with-a-lozenge-edge read — `'shield'` gives strategic a
   * squared, pointed-base silhouette, the Civ convention for "this gates a
   * unit", and `'hex'` is the discovery sites' tablet: a pointed-top hexagon,
   * the board's own cell shape, because a site is a *place on the map* where
   * every other member of this vocabulary is a thing you hold.
   *
   * The hexagon is also the roomiest of the four after the circle — it seats a
   * centred mark at about nine tenths of a roundel's width, against a diamond's
   * half — which is why it won over the more obviously-different silhouettes:
   * a paper that cannot hold its own drawing has traded the wrong legibility
   * for the right one.
   */
  shape: 'circle' | 'scallop' | 'shield' | 'hex';
  /** The rim's ink, stroked just inside the paper's own edge. */
  rimColor: number;
  /** Rim stroke width, as a fraction of the atlas cell. */
  rimWidth: number;
  /** `'scallop'` only: how many bumps run around the circumference. */
  scallops?: number;
  /** `'scallop'` only: bump height, as a fraction of the base radius. */
  scallopDepth?: number;
}

/**
 * One resource's diorama prop: what it is painted in, how many of it a tile
 * gets, and how big it is built.
 *
 * `size` is the world-unit argument the shape factory in `geometry.ts` is cut
 * from, and `count` the most instances one hex will scatter — the actual number
 * is hashed per tile, like every other decoration. See `RESOURCE_PROPS` in
 * `board3d.ts` for the registry that joins these numbers to their shapes.
 */
interface ResourcePropSpec {
  color: number;
  shade: number;
  count: number;
  size: number;
}

/**
 * The prop table, keyed by resource id, plus the `default` row every resource
 * nobody has tuned falls back to.
 *
 * Partial and defaulted rather than exhaustive, for the reason written out over
 * `RESOURCE_PROPS` in `board3d.ts`: a new row in `data/resources.json` has to be
 * a *data* edit all the way to the board, and an exhaustive record made it a
 * compile error instead. Read it through `resourcePropSpec`, never directly.
 */
type ResourcePropTable = Partial<Record<ResourceId, ResourcePropSpec>> & {
  default: ResourcePropSpec;
};

interface ResourceLookSpec {
  /** How far from the tile centre a prop may scatter, in hex radii. */
  spread: number;
  props: ResourcePropTable;
}

/**
 * One improvement's prop on the board.
 *
 * The sibling of `ResourcePropSpec`, with `count` traded for `jitter`, and both
 * halves of that trade are the design. There is exactly **one** instance per
 * improved tile — a farm is a field, not three fields — so a count would only
 * ever be 1; and where a resource prop wants a scatter, an improvement wants a
 * *placement*: a pasture's fence has to sit dead centre so it rings the herd
 * (`jitter` 0), while a camp wants to be nudged off the middle so it does not
 * stand on the deer it was built for.
 */
interface ImprovementPropSpec {
  color: number;
  shade: number;
  /** Prop size in hex radii. */
  size: number;
  /** Radius of the hashed offset from the tile centre, in hex radii. */
  jitter: number;
  /**
   * The ink of this improvement's **one gilt element**, when it has one — the
   * five great works and nothing else (`IMPROVEMENT_GILT` in `board3d.ts`).
   *
   * Optional rather than defaulted, because absence is the *meaning*: gold on
   * this board says "a great person did this once", and a default would hand it
   * to every farm the day somebody forgot a row. Shade is deliberately not
   * paired with it — a gilt mark is one flat bright note or it is not the mark.
   */
  gilt?: number;
}

interface ImprovementLookSpec {
  /** Lift above the tile's top face, in world units. */
  lift: number;
  props: Record<ImprovementId, ImprovementPropSpec>;
}

/**
 * The three things that stand on a hex without anybody having built them: an
 * ancient ruin, a tribal village, and a barbarian camp.
 *
 * One block rather than three, and it reuses `ImprovementPropSpec` rather than
 * declaring a near-identical twin, because they are the same *kind* of object on
 * the board: one instance per tile, a size, an ink and a hashed nudge off centre.
 * The camp's jitter is 0 for the pasture's reason — a camp is a position, and a
 * position that wandered would not read as one.
 *
 * They are grouped away from `improvements` because the two answer different
 * questions about a hex ("somebody worked this" against "somebody is *there*"),
 * they are drawn by different layers, and only one of them is a thing a player
 * can build. See `sites3d.ts`.
 */
export type SiteKind = DiscoveryKind | 'camp';

interface SiteLookSpec {
  /** Lift above the tile's top face, in world units. */
  lift: number;
  props: Record<SiteKind, ImprovementPropSpec>;
  /** How a survey note is planted over a hex. See `SurveyNoteSpec`. */
  note: SurveyNoteSpec;
}

/**
 * The painted look's two shadow maps.
 *
 * - **Static map.** The world bakes once into it and is re-baked only when the
 *   board itself changes. Its size is a device tier (`staticShadowSize` in
 *   `paintedShadows.js`): `staticMapSize` is the standard tier,
 *   `staticMapTiers.low` goes to a coarse-pointer device or one reporting
 *   `lowMemoryGiB` or less, and `staticMapTiers.high` only when the page asks
 *   for it with `?shadows=high`. `periodFit` fits the bake to one map period
 *   plus `periodMargin` world units each side.
 * - **Counter map.** The moving counters have their own `counterMapSize` map,
 *   fitted around whatever the camera is looking at (see
 *   `separatePaintedShadows` for why the two are submitted apart).
 *
 * `counterCoverage` is how far the pan target may drift, as a fraction of the
 * counter box's half-extent, before the box is re-fitted and its depth
 * re-rendered. A pan moves nothing on layer 2, so the old depth map stays
 * true until the view walks off the box. The box's half-extent is the larger
 * of 1.8 frustum half-heights and `viewReach / (1 − counterCoverage)`, where
 * `viewReach` is `DioramaCamera.groundReach`, so the box always has the whole
 * `counterCoverage` share to spare at any window shape (`createCounterShadows`).
 * Zero re-fits on every frame the view moves.
 */
interface PaintedShadowSpec {
  staticMapSize: number;
  counterMapSize: number;
  counterCoverage: number;
}

/**
 * The size of the painted game's drawing buffer.
 *
 * `maxPixelRatio` limits the number of samples per CSS pixel on high-density
 * screens. The Reduce board resolution option uses `reducedPixelRatio` to draw fewer pixels.
 * Both settings obey the device ratio and the total pixel limit in
 * `pixelBudget`. See `drawingBufferRatio` in `canvasSetup.ts`.
 *
 * `restUnderCover` (render speed pass five): while a screen that hides every
 * pixel of the board is open, the board's motion frames are not drawn.
 * `restUnderSheets` (its second batch): the same while a parchment sheet or the
 * star chart dims the board, so its motion stands still behind the sheet. See
 * `Renderer3D.setCoverCheck`.
 */
interface PaintedCanvasSpec {
  maxPixelRatio: number;
  reducedPixelRatio: number;
  pixelBudget: number;
  restUnderCover: boolean;
  restUnderSheets: boolean;
}

/**
 * The zoom band at which the painted board swaps its near geometry for the far
 * batches, in device pixels across one hex. Two numbers rather than one so the
 * swap has hysteresis: a camera parked exactly on the threshold would otherwise
 * rebuild the visibility of every batch on alternate frames.
 */
interface PaintedLodSpec {
  nearPixels: number;
  farPixels: number;
  /** Camera radius keeps the close-up trees available at every display resolution. */
  normalTrees: { closeRadius: number; normalRadius: number; cells: { x: number; y: number; z: number } };
  /**
   * The grid a prop family's sculpt is clustered on to make the map-scale
   * stand-in the far batches draw (`farSculpt`, `terrainStudy/vegetation.js`):
   * coarser is cheaper and blunter, and a family with no entry here draws its
   * authored sculpt at every distance. Near geometry, picking and the static
   * shadow bake never read this — they are always the sculpt.
   */
  distantCells: Partial<Record<'groves' | 'escarpments' | 'stones', { x: number; y: number; z: number }>>;
}

/**
 * The GTAO contact pass (`terrainStudy/lighting.js`).
 *
 * `renderScale` is the half-resolution trick that is the study's largest
 * measured GPU win, and `scaledDenoiseRadius` is the denoise radius that goes
 * with it. `fadeStartPixels`/`fadeRangePixels` are where the pass fades out: at
 * map zoom a contact radius of a tenth of a world unit is subpixel, so it is
 * smoothly taken to nothing rather than switched off with a visible step.
 */
interface PaintedContactSpec {
  resolution: number;
  radius: number;
  thickness: number;
  distanceExponent: number;
  samples: number;
  denoiseRadius: number;
  denoiseDepthPhi: number;
  denoiseNormalPhi: number;
  renderScale: number;
  scaledDenoiseRadius: number;
  blendIntensity: number;
  paintedBlendIntensity: number;
  fadeStartPixels: number;
  fadeRangePixels: number;
}

/**
 * The painted renderer's performance knobs, in the sheet rather than in the
 * code they steer — CLAUDE.md's "code holds algorithms, never tuned constants",
 * and the one thing that lets a weak device be dialled down without an edit to
 * `paintedLook.js`. Every field here is read by name; the register test
 * `test/render/paintedKnobs.test.ts` fails on a knob that is in the sheet and
 * not in the source, or the other way about.
 */
/**
 * The painted look's fog of war — the *shadowed* treatment, and the chart table
 * under it. See `paintedFogLook.ts` for the picture these numbers make.
 *
 * `paper` and `ink` are palette names, not inks written out here, for the
 * reason every other table in this file names its colours: the chart may not
 * open a second colour vocabulary beside the palette. The ink is the blue the
 * cast shadows are already in, so the ruling on the table and the shadow across
 * it are one colour.
 *
 * `shadowedSun` is how much of the sun a remembered hex keeps — Civ's
 * convention, full pigment and full geometry with the light turned down — and
 * `shadowedCool`/`shadowedShade` are the slight shift toward the ink and the
 * knock-back that stop "turned down" reading as "at dusk". `sunFalloff` is the
 * width of that light edge **in hexes**: light is continuous, so it fades,
 * while the ink edge at the frontier of the charted world is hard.
 *
 * The chart half: `chartLift` is the paper's height above the world's zero, a
 * hair over the water plane; `chartRule`/`ruleWidth` are the ruled hex drawn on
 * it; `chartSea`/`chartSeaMix` are the wash a hex takes when its whole
 * `chartSeaRegion` neighbourhood is sea (`marginaliaWater`'s rule, and for its
 * reason — a wash that followed every hidden coast would chart the coastline
 * for free); `chartSoak` is the grain the dissolve eats the paper away on.
 */
interface PaintedFogSpec {
  paper: string;
  ink: string;
  sunFalloff: number;
  /** How long a hex takes to change register. Zero arrives whole. */
  revealMs: number;
  shadowedSun: number;
  shadowedCool: number;
  shadowedShade: number;
  chartRule: number;
  ruleWidth: number;
  chartLift: number;
  chartSea: string;
  chartSeaMix: number;
  chartSeaRegion: number;
  chartSoak: number;
}

/**
 * How the painted board is built at load. `workers` is the most board workers
 * that build the land and the far view at once: the board is cut into its far
 * view's regions (18 by 18 hexes, three by three land chunks), each worker
 * builds some of them, and the page puts the pieces back in the order one
 * worker would have made them, so the board is the same. The page uses fewer
 * when the device has fewer cores or the map fewer regions; 1 is the old one
 * worker. See `buildPaintedBoardAsync`.
 *
 * `share` (the fourth render speed pass): the part that sends the prepared
 * terrain also works out the map's shape and its rivers for the other parts
 * and hands them on, so they are worked out once and not once a part. The board
 * is the same either way; false makes every part work them out, as before.
 */
interface PaintedBuildSpec {
  workers: number;
  share: boolean;
  /** Wait this long after a camera input or unit selection before preparing more ground. */
  surfaceWarmQuietMs: number;
  /** Stop starting new terrain chunks after this much time in one idle callback. */
  surfaceWarmBudgetMs: number;
}

/**
 * The ground paint texture (`groundPaint.js`;
 * `docs/plans/ground-paint-texture-2026-11-18.md`, stages 1 and 2).
 *
 * With `enabled` on, the board builds a plain land in place of the present far
 * land: the hex grid and the hill mounds with no brush patch cut into them. It
 * reads its paint from one texture over the map, which the page bakes from the
 * cut land's own colours, a square a frame, after the board's first frame. The
 * plain land is drawn below `nearPixels` pixels a hex and kept up to
 * `farPixels` (the band, as `lod` has one), and the cut land above. Off, the
 * board is the board it was before the texture, far land and all.
 *
 * - `texelsPerUnit` is the texture's density (a hex is 1.73 units wide). It is
 *   lowered to fit the GPU's largest texture and `budgetMiB` (the texture's
 *   bytes with its mipmaps), and the band is lowered with it. If the lowered
 *   band would start below `lod.farPixels`, the board keeps the present far
 *   land instead.
 * - `anisotropy` is the texture's filter setting.
 * - `bakeSquare` is the side of one square of the bake, in texels, and
 *   `bakeSamples` its MSAA samples, so a patch edge is smooth in the texture.
 * - `bakeStepMiB` is the most land one step of the bake puts on the GPU for
 *   the bake (land nobody has drawn yet), so no frame waits on a large upload.
 * - `bakeAfterMs` is how long after the board's first frame the bake starts:
 *   the frames just after a load are busy on the GPU, and a step beside them
 *   waits for it.
 */
interface PaintedGroundTextureSpec {
  enabled: boolean;
  texelsPerUnit: number;
  budgetMiB: number;
  nearPixels: number;
  farPixels: number;
  anisotropy: number;
  bakeSquare: number;
  bakeSamples: number;
  bakeStepMiB: number;
  bakeAfterMs: number;
}

interface PaintedSpec {
  canvas: PaintedCanvasSpec;
  build: PaintedBuildSpec;
  groundTexture: PaintedGroundTextureSpec;
  shadows: PaintedShadowSpec;
  lod: PaintedLodSpec;
  contact: PaintedContactSpec;
  fog: PaintedFogSpec;
}

/**
 * The survey note's standing mark: the pencilled remark an empire holding
 * Geomancy sees over a hill with something sleeping under it.
 *
 * Two knobs, and both exist because the note is deliberately **quieter than a
 * site's tablet** standing on the same board. Its stake is drawn in the chart's
 * faded ink rather than in ink proper — a full-strength pin under a faint mark
 * would be the loudest thing on the hex — and it prints a size smaller, which is
 * what separates "somebody wrote this down" from "there is a thing here".
 *
 * Everything else about it is the resource marker's, read straight out of the
 * lens block: same lift, same pin radius, same fixed facing. See `sites3d.ts` —
 * one board, one way of planting a mark on a hex.
 */
interface SurveyNoteSpec {
  /** The stake's ink. Faded, for the reason above. */
  stemColor: number;
  /** The mark's size in world units, against `lens.resourceIconSize`. */
  markSize: number;
}

/**
 * The Abacus: the victory scoreboard as a counting frame standing on the table.
 *
 * Every proportion the object is cut from lives here rather than in
 * `abacus3d.ts`, for the reason every other block in this file exists: the
 * shape of a game object is a look decision, and a look decision is edited by
 * somebody reading numbers, not by somebody reading TypeScript. The frame's
 * heaviness in particular is the whole difference between a reckoning-frame and
 * a toy xylophone, and it is exactly the sort of thing that wants two minutes of
 * nudging with the page open.
 *
 * The bead sizes are *ratios*, not lengths: the object is built for N players by
 * dividing the clear height by the rod count and cutting the beads to whatever
 * pitch falls out, so two seats get fat beads on a wide pitch and six get
 * smaller ones on a tight one without a second table of numbers.
 *
 * The look is B, "Walnut and gilt", which the user chose on 2026-11-19 from a
 * board of renders (`docs/plans/ui-critique-2026-10-16.md`, the last
 * subsection): dark walnut, gilt fittings, a brass plaque with the age, a stud
 * in each seat's colour, enamel beads with no band, and ivory places not yet
 * earned, on a parchment ground. Every colour is a palette name.
 */
interface AbacusSpec {
  /** The ink line round every part: thinner than the board's, and dark brown. */
  outline: AbacusOutlineSpec;
  /** The three toon ramps a part can take the light with. */
  ramps: Record<AbacusRamp, readonly number[]>;
  frame: AbacusFrameSpec;
  /** The gilt shoes, knobs and feet. */
  fittings: AbacusFittingsSpec;
  /** The gilt line let into the front of each rail. */
  inlay: AbacusInlaySpec;
  /** The brass plate on the top rail that carries the age numeral. */
  plaque: AbacusPlaqueSpec;
  rod: AbacusRodSpec;
  /** The stud in a seat's colour on the left post, at each rod. */
  stud: AbacusStudSpec;
  bead: AbacusBeadSpec;
  slide: AbacusSlideSpec;
  /** The earned beads' small move when a new bead lands against them. */
  knock: AbacusKnockSpec;
  motion: AbacusMotionSpec;
  camera: AbacusCameraSpec;
  /** The abacus's own key, sky and ambient strengths. The colours are the board's. */
  light: AbacusLightSpec;
  /** The parchment the frame stands on, and its soft shadow. */
  ground: AbacusGroundSpec;
  label: AbacusLabelSpec;
  /** The Opus close's two new things: the golden bead and the camera move. */
  close: AbacusCloseSpec;
  /** The scoring families, in the order a cycling control walks them. */
  families: readonly AbacusFamily[];
}

/** How a part of the abacus takes the light: the bands of its toon ramp. */
export type AbacusRamp = 'matte' | 'gloss' | 'metal';

/** The ramp names `abacus.*.ramp` may use. */
const ABACUS_RAMPS: readonly AbacusRamp[] = ['matte', 'gloss', 'metal'];

interface AbacusOutlineSpec {
  /** The outline's width as a share of the board's (`look.outline`). */
  share: number;
  color: number;
}

interface AbacusFittingsSpec {
  color: number;
  ramp: AbacusRamp;
  /** A shoe on each rail end: its length, and how far its middle sits in from the end. */
  shoeWidth: number;
  shoeInset: number;
  /** How much taller and deeper than the rail a shoe is. */
  shoeSwell: number;
  /** A shoe's chamfer, as a multiple of the frame's. */
  shoeChamfer: number;
  /** The knob on top of each post. */
  knobSize: number;
  /** The turned feet under each sledge. */
  footRadius: number;
  /** How far a foot sits in from the sledge's front and back. */
  footInset: number;
  /** How far a foot runs up into the sledge, so no gap shows at the joint. */
  footSink: number;
  /** The share of `frame.footHeight` the feet lift the sledge off the ground. */
  sledgeLift: number;
  /** A sledge's chamfer, as a multiple of the frame's. */
  sledgeChamfer: number;
  /** Lathe segments for the knobs and the feet. */
  segments: number;
}

interface AbacusInlaySpec {
  color: number;
  ramp: AbacusRamp;
  /** How far short of each rail end the line stops. */
  endGap: number;
  height: number;
  depth: number;
  /** How far the line stands proud of the rail's face. */
  proud: number;
}

/**
 * The plaque. Its height is a share of the rail's. Where the frame is drawn
 * small (the Abacus screen), the plaque grows toward `maxHeight` of the rail
 * so the numeral stays at least `minNumeralPx` CSS pixels tall. Where even that
 * would leave the numeral under `blankBelowPx`, the plate is drawn without it.
 */
interface AbacusPlaqueSpec {
  plateColor: number;
  cutColor: number;
  /** The plate's height as a share of `frame.railHeight`. */
  height: number;
  /** Width over height. */
  aspect: number;
  proud: number;
  /** The numeral's font size as a share of the plate's height. */
  numeralShare: number;
  minNumeralPx: number;
  /** The tallest the plate may grow, as a share of `frame.railHeight`. */
  maxHeight: number;
  blankBelowPx: number;
}

interface AbacusStudSpec {
  /** The rim's outer radius. The stone's size follows it. */
  radius: number;
  /** How far the stud is set into the post's face. */
  sink: number;
  segments: number;
  stoneRamp: AbacusRamp;
}

interface AbacusKnockSpec {
  /** How far the earned bead nearest the new one moves, in world units. */
  reach: number;
  seconds: number;
  /** Each bead farther from the new one moves this share of its neighbour's move. */
  falloff: number;
}

interface AbacusLightSpec {
  elevation: number;
  azimuth: number;
  key: number;
  hemi: number;
  ambient: number;
}

interface AbacusGroundSpec {
  /** The pool of light under the frame, and the colour at the edge of the view. */
  centerColor: number;
  edgeColor: number;
  /** Half sizes of the ground plane, in world units. */
  poolX: number;
  poolZ: number;
  shadowColor: number;
  shadowOpacity: number;
  /** The soft shadow's size, as multiples of the frame's width and its foot depth. */
  shadowWidth: number;
  shadowDepth: number;
  /** How far back the shadow sits, as a multiple of the foot depth. */
  shadowOffset: number;
}

/**
 * **The Opus close on the Abacus** (batch SS7, the Moments board). The close
 * uses the frame as it is and adds two things: a golden bead that lights at the
 * start of the winner's unearned beads and slides home, and a camera that moves
 * in on the winner's rod. Then the frame turns on its turntable and back.
 *
 * The beat durations belong to the page that plays them (`opusClose.ts`); what
 * is here is how the object looks while they play.
 */
interface AbacusCloseSpec {
  /** The golden bead's body. Brighter than the commerce bead's amber, so the two never read as one. */
  goldenColor: number;
  goldenRamp: AbacusRamp;
  /** How much larger than its neighbours the golden bead is drawn. */
  goldenScale: number;
  /** The halo behind the golden bead. */
  glowColor: number;
  /** The halo's radius, as a multiple of the bead's radius. */
  glowRadius: number;
  /** The halo's opacity at its centre. */
  glowOpacity: number;
  /**
   * How far the camera moves in on the winner's rod: the frustum is divided by
   * this. The stage moves in less where this would cut the frame at the sides
   * (`AbacusStage.closeZoom`).
   */
  zoom: number;
  /**
   * How far the camera slides toward the winner's rod as it moves in, from 0
   * (it stays on the frame's middle) to 1 (the rod is in the middle of the
   * view). Short of 1, so the other rods stay in sight.
   */
  focusPan: number;
  /** How far the frame turns on its turntable before it turns back, in degrees. */
  turnDegrees: number;
}

/** The frame, in world units — the units the board is in, one hex = 1. */
interface AbacusFrameSpec {
  width: number;
  /** The two end posts. Their inner faces are where the rods begin. */
  stileWidth: number;
  /** Shallower than the rails, so the rails stand proud and the posts read as in. */
  stileDepth: number;
  railHeight: number;
  railDepth: number;
  /** Clear height between the rails: the space the rods are strung across. */
  innerHeight: number;
  footWidth: number;
  footHeight: number;
  footDepth: number;
  /** The 45° cut on every arris. */
  chamfer: number;
  /** The walnut: rails, then the posts a shade darker, then the sledges darker still. */
  railColor: number;
  stileColor: number;
  footColor: number;
  ramp: AbacusRamp;
}

interface AbacusRodSpec {
  radius: number;
  /** How far each rod is buried in its stile, so no daylight shows at the joint. */
  tenon: number;
  finialSize: number;
  finialSegments: number;
  color: number;
  ramp: AbacusRamp;
}

interface AbacusBeadSpec {
  /** Beads per rod: the tally's denominator and the rod's capacity. */
  perRod: number;
  /** Lathe segments. */
  segments: number;
  /** A ceiling on the radius, for a table seating very few. */
  maxRadius: number;
  /** Bead radius as a fraction of the rod pitch. */
  pitchFraction: number;
  /** Half-thickness as a fraction of the radius. */
  thicknessRatio: number;
  /** World units of daylight between neighbours in a packed stack. */
  clearance: number;
  /** How much wider than the rod the bore is drilled. */
  boreClearance: number;
  /** Daylight left between the outermost bead and the finial it stops against. */
  finialClearance: number;
  /** An earned bead is enamel in its family's colour. */
  ramp: AbacusRamp;
  /** A place not earned yet is a smaller ivory bead. */
  waitingColor: number;
  waitingRamp: AbacusRamp;
  /** Its size as a share of an earned bead. */
  waitingScale: number;
  /** A sliding bead reaches full size over this share of the slide's travel. */
  growShare: number;
}

interface AbacusSlideSpec {
  /** How long a bead takes to run down the rod, in seconds. */
  seconds: number;
  /** The fraction of that spent arriving, as against settling. */
  travel: number;
  /** How far past the stack it knocks, as a fixed world distance. */
  overshoot: number;
}

interface AbacusMotionSpec {
  /** Radians per second of turntable. */
  spinRate: number;
  /** The idle turn: how far each way, and how long one turn there and back takes. */
  swayRadians: number;
  swaySeconds: number;
  /** The small forward tilt under the turn: its size as a share of the turn, and its period as a multiple. */
  tiltShare: number;
  tiltPeriod: number;
}

interface AbacusCameraSpec {
  /** Much lower than the board's: this is looked *at*, not looked into. */
  elevation: number;
  azimuth: number;
  eyeDistance: number;
  padding: number;
  /** World units of empty table reserved each side for the DOM labels. */
  labelGutter: number;
}

interface AbacusLabelSpec {
  /** How far past the stile a label's anchor point sits, in world units. */
  reach: number;
  /** Facing cosine at which the labels start to fade as the object turns. */
  fadeFrom: number;
  /** How much more facing it takes to reach full opacity. */
  fadeSpan: number;
}

/**
 * The four scoring families a victory bead can belong to.
 *
 * Since look B (2026-11-19) the beads are enamel: `enamelRed`, `enamelViolet`,
 * `enamelBlue` and `enamelAmber`, a little brighter than the board's inks, so a
 * bead does not read as a seat's colour. All four are palette *names*, so the
 * object cannot open a second colour vocabulary beside the table it stands on.
 */
export interface AbacusFamily {
  id: FamilyId;
  /** What a control naming this family calls it. */
  name: string;
  color: number;
}

/** The scoring families. Beads are earned per family from M11 (Entry VI). */
export type FamilyId = 'conquest' | 'culture' | 'philosophy' | 'commerce';

/** The canonical set, which `data/view3d.json` must cover exactly. */
export const FAMILY_IDS: readonly FamilyId[] = [
  'conquest',
  'culture',
  'philosophy',
  'commerce',
];

interface View3DData {
  palette: Record<string, number>;
  terrainColor: Record<TerrainId, number>;
  featureColor: Record<FeatureId, number>;
  players: { byColor: Record<string, number>; fallbackOrder: number[] };
  sideDarken: number;
  board: BoardSpec;
  decor: DecorSpec;
  pieces: PiecesSpec;
  city: CitySpec;
  table: TableSpec;
  fog: FogSpec;
  rivers: RiverSpec;
  roads: RoadSpec;
  territory: TerritorySpec;
  look: LookSpec;
  camera: CameraSpec;
  lights: LightSpec;
  overlay: OverlaySpec;
  vignette: VignetteSpec;
  hpBar: HpBarSpec;
  badges: BadgeSpec;
  animation: AnimationSpec;
  lens: LensSpec;
  icons: IconSpec;
  resources: ResourceLookSpec;
  improvements: ImprovementLookSpec;
  sites: SiteLookSpec;
  abacus: AbacusSpec;
  units: UnitStyleSpec;
  painted: PaintedSpec;
  visualTest: VisualTestSpec;
}

/**
 * The tunables of the visual test version (batch V1, `docs/flags.md` item
 * (nnnnnnn)). Each block belongs to one switch in `visualTest.ts`, and
 * `visualTestLook.ts` reads them. Colours are written out as hex strings here
 * because this is a test version: when the user picks the looks to keep, the
 * kept colours move into the palette.
 */
export interface VisualTestSpec {
  /** Frames a second the board draws while something on it moves by itself. */
  motionFps: number;
  /**
   * How long the board waits before it stops drawing its own motion frames,
   * while the menu's option to stop the motion when idle is on: seconds after
   * the last input (a pointer move or press, a wheel turn, a key) or the last
   * frame drawn for another reason (a command, a camera move, a walk). The
   * motion starts again at the next of these. 0 never stops it, even with the
   * option on. The option is off by default, so the motion runs for as long as
   * the game is open, which is the picture the user approved. On a still board
   * the option takes the idle cost from `motionFps` full frames a second to
   * none (`docs/plans/render-performance-2026-11-16.md`).
   */
  motionRestSeconds: number;
  sea: {
    /** `bands` is the coast after A Short Hike: sand, a lapping foam line, crisp shallows, then coast and ocean in a crisp step. `soft` is the earlier look. */
    style: string;
    /** With `brushed`, the sea is painted with the land's strokes at the land's size: the tone of a deeper stroke and of a lighter one, against 1 for the plain water. Absent, only strokes across the coast and ocean edge are laid. */
    brushTones?: number[];
    /** The banded coast's numbers, in hex units from the shore: the sand's width and how much it varies; the foam line's width, the share left out, and how far and how fast it laps; where the shallows end, and their drawn line; how far each step wanders; the drawn line at the step from coast to ocean; and where the ocean deepens again. */
    bands: { sand: number; sandVary: number; foam: number; foamGaps: number; /** How strong the second, fainter foam line inside the shallows is. 0 removes it (the user, 2026-11-16). */ trail: number; /** How much the foam's width varies along the shore, 0 to 1, and how far the shallows' outer edge moves in and out. */ foamVary: number; shallowsMove: number; lap: number; lapSpeed: number; shallows: number; shallowsWander: number; line: number; lineStrength: number; wander: number; stepLine: number; stepLineStrength: number; deepAt: number };
    shallow: string; coast: string; ocean: string; deep: string; lake: string;
    shoreReach: number; edgeReach: number; coastRange: number; deepRange: number; edgeSoftness: number;
    shelfLine: string; shelfLineInset: number; shelfLineWidth: number; shelfLineStrength: number;
    foam: string; foamOffset: number; foamWidth: number; foamStrength: number; foamBreak: number;
    patch: number; glint: string; glintStrength: number; glintSpeed: number;
    /** The land painter's brush lattice, reused for the coast against the ocean. */
    brushed: boolean; brushSpacingX: number; brushSpacingZ: number;
    edgeWobble: number; edgeWobbleScale: number; edgeFine: number; edgeBand: number; edgeBandTone: number;
    sand: string; beachFalloff: number; beachStrength: number; waveSlope: number; waveScale: number; waveSpeed: number; glintPower: number; glintTilt: number; sheen: number;
  };
  /** The master tunable of the north-star look: `false` gives back the study's land palette, its cross-hex strokes and its sparse open land. */
  northStar: boolean;
  /** The sizes of the monuments a town raises under the north-star look, and where the capital's armillary stands. */
  monuments: { shrine: number; temple: number; wonder: number; capital: number; capitalAt: number[] };
  /**
   * A town that fills its hex under the north-star look (`paintedCities.ts`).
   * An address is `[x, z, size, yaw]` in hex units: `size` is the longest side
   * of the footprint the piece is scaled to. `big` holds a monument or a large
   * house, `pockets` hold an obelisk or a small house, `lots` hold a house.
   * `flag: false` leaves the pole and flag in the middle of the town undrawn.
   */
  town: {
    /**
     * `true` draws a town from `NORTH_STAR_TOWN_AGES` (`northStarAssets.js`): huts round a larger hut in the first age, small
     * houses round a larger house in the second, richer houses round a hall in the late ages (the user, 2026-11-16).
     * `false` gives back the one hall in every age and the late houses of before.
     */
    byAge: boolean;
    flag: boolean;
    wallRadius: number; wallInset: number; wallSpacing: number; wallHeight: number; stakeSpacing: number;
    gateHalf: number; gateInset: number; gateTower: number; roadGateTower: number; towerSize: number;
    ground: string; groundLift: number; street: string; /** The town's floor: how far an open town's floor reaches toward the hex edge and how ragged that edge is, the loose patches beyond it, the square's size, a lane's half width, and the paving stones (count, size, two tones). Absent, the plain plate. */ floor?: { reach: number; ragged: number; fringe: number; square: number; lane: number; stones: number; stone: number; paveLight: string; paveDark: string }; streetHalf: number;
    minHouses: number; housesOverPopulation: number;
    hall: number[]; capitalHall: number; big: number[][]; pockets: number[][]; lots: number[][];
    yawJitter: number; monumentSize: number; bigHouse: number;
  };
  /** The mine, the quarry and the farm under the north-star look (`northStarWorks.js`). Sizes are in hex units. */
  works: {
    /**
     * `true` draws each work as its owner's age has it (`NORTH_STAR_WORK_AGES` in `northStarAssets.js`): the user,
     * 2026-11-16, "the windmills feel out of place with the huts representing the city". `false` gives every work the
     * one look it had before, at every age.
     */
    byAge: boolean;
    /** `false` draws the study's mine (the user, 2026-11-12: the new one "sticks up like a mound"). */
    newMine: boolean;
    mineSize: number; mineAt: number[]; quarrySize: number; quarryAt: number[];
    barnSize: number; haystackSize: number; haystacks: number;
    /** The fields: how far they reach toward the hex edge, the gap between two, where the strips divide, and their colours. */
    fieldInset: number; fieldGap: number; stripAt: number; angleJitter: number; fields: string[]; yard: string;
    /** A farm takes one of these colour sets, so some farms are mostly green and some gold, orange or red. A set listed twice is twice as likely. */
    fieldSets: string[][];
    /** The share of farms that have a windmill in place of the barn, its footprint, its turn toward the camera, the hub's place in the model, and the sails' speed in radians a second. */
    windmillShare: number; windmillSize: number; windmillYaw: number; windmillHub: number[]; sailSpeed: number;
    /**
     * The great people's works (`northStarWorks.js`). `paving` is the colour of the flat stones on the ground. For each
     * improvement: `size`, the model's longest side in hex units; `at`, its place in the hex (x east, z south); and `court`,
     * true for a work that stands round the middle of the hex with the piece inside it. `smokeFrom` is the top of the
     * manufactory's tall chimney in the model's own units (x east, y up, z south), where its smoke starts.
     */
    greatWorks: { paving: string; smokeFrom: number[]; models: Record<string, { size: number; at: number[]; court: boolean }> };
  };
  /**
   * The idle motion of the north-star animals (`paintedAnimals.ts`), in the model's own units (an animal is about one unit long).
   * `nod`: how far the head dips and lifts, and `nodSpeed` its speed in radians a second. `flick`: how far the tail's tip goes to
   * the side, and `flickSpeed` its speed. `sway`: how far the back leans to the side as the weight shifts. `step`: how far an
   * animal moves forward and back, now and then. 0 stops a motion.
   */
  animals: { nod: number; nodSpeed: number; flick: number; flickSpeed: number; sway: number; step: number };
  /**
   * The idle motion of a north-star unit piece (`northStarUnits.ts`), in world units (a figure is about 0.95 tall).
   * `breath` is how far the head rises and sinks and `sway` how far it leans, with their speeds. `flutter` is how far
   * the free end of a plume or a cape swings, and `flutterSpeed` how fast.
   */
  unitIdle: { breath: number; breathSpeed: number; sway: number; swaySpeed: number; flutter: number; flutterSpeed: number };
  /** Fuller tiles: more and larger trees and stones on open land. Read when the board is built. */
  props: { dense: boolean; slots: number; grassChance: number; plainsChance: number; scaleMin: number; scaleSpan: number; stoneChance: number; stoneScale: number;
    groves: boolean; groveGrass: number; grovePlains: number; groveSize: number; groveSpread: number; forestTrees: number; forestShade: number };
  /** Which land palette the north-star look uses: `soft` or `deep` (darker, more saturated ground). */
  land: string;
  /** Hills as flat terraces with a darker side face. `cap` is how wide the flat top is against the foot, `upper` the size of the second terrace, `side` the tone of the side face. */
  /** How strongly the paper's tooth shows on the ground, against 1 for everything that stands on it (`painterly.js`). */
  /** Mountains in the hills' language: how much broader and lower a mountain's pieces stand. The rock's colour is `NORTH_STAR_MOUNTAIN_ROCK` in `northStarTrees.js`. */
  mountains: { wide: number; tall: number };
  paper: { terrain: number };
  /** The ground's paint: the share of the patches along a terrain edge that take the half tone between the two grounds (`blend`), how far a brush stroke from another terrain is mixed toward the hex's own ground (`strokeBlend`), how many times more fine strokes each brush group has (`strokes`), how many broad half-tone dabs it adds (`dabs`), how much larger the half-tone shape under each broad stroke is (`halo`, 0 for none), how many lengths each edge between two terrains is cut into, one patch a length (`tongues`), and how deep a patch reaches (`reach`), how much larger than the study's every brush group is (`spread`), how many more lattices of the study's own brush groups are laid along the edges between terrains (`layers`), how much of the study's dark crease along a hex edge stays (`crease`), and how strong the long brush streaks are on every fill (`brush`). */
  paint: { blend: number; strokeBlend?: number; strokes: number; dabs: number; halo: number; tongues: number; reach?: number; spread?: number; desert?: { dry: string; rich: string }; grassland?: { dry: string; rich: string }; layers?: number; crease?: number; brush: number };
  /** With `smooth`, a hill is a low rounded mound (`soft`): its height against the old hill's and how much that differs from hill to hill (`heightVary`), the passes that round its outline, how uneven the outline is (`uneven` in slow waves, `jitter` point by point), how far each point of a ring strays from its ring (`rough`), how much each ring rises and falls round the hill (`bump`), how much broader the hill is than the old one (`size`), how far the top leans to one side, the rings of its profile (each a share of the outline's size and of the height, or a number of rings on one smooth curve), the number of even steps its slope shading comes in (`bands`, 0 for none), how much of each point's own height stays in the bumps (`grit`), how dark its steepest facets are, the bare rock of its steep facets (`cliffs`: the slope from which a facet is rock, the rock's colour, how much of the ground's colour it takes, how much one facet differs from the next, the most boulders at a cliff's foot on one hex and their size, and the most shrubs on a hill's top and their size), how far the cliff's facing strays from south (`cliffSpread`, in radians), how much one facet's tone differs from the next (`facetVary`), how much a level facet is lifted (`crown`), and the slope (`steepAt`, one less the facet's upward lean) at which a facet is fully that dark. */
  hills: { terraced: boolean; cap: number; height: number; upper: number; upperFrom: number; side: number; flanks: boolean; fill: number; smooth: boolean; soft: { height: number; heightVary: number; round: number; steepAt: number; facetVary: number; crown: number; uneven: number; jitter: number; rough: number; bump: number; size: number; lean: number; profile: number[][] | number; bands: number; grit: number; side: number; cliffSpread: number; cliffs?: { at: number; rock: string; tint: number; vary: number; boulders: number; boulderSize: number; shrubs: number; shrubSize: number } } };

  /** Switch 11: each hex reads as a tile: only its own terrain's strokes, and a fine groove with a light lip at its edge. */
  tiles: { clean: boolean; width: number; soft: number; dark: number; lipWidth: number; light: number };
  /** Switch 9: the contact shade pass, made stronger and wider, with a cool tint. */
  grounding: { intensity: number; radius: number; tint: string };
  /** A few small flocks of pale birds that cross the board. Sizes and height in hex units, speed in hex units a second, flap in radians a second. */
  birds: { flocks: number; flockSize: number; size: number; height: number; speed: number; flap: number; color: string };
  /** Yields on the board: a hex shows scenery by its strongest yield in three steps (`steps` are the yields each step starts at), and motes of light on the third. */
  /**
   * A rich hex shown by particles and light (`paintedYieldLight.ts`; the user, 2026-11-16: "express this gameplay idea
   * exclusively with particles ... a combination of lighting and particles").
   * - `show`: `d` matte motes over a soft wash, by step (the user's choice, 2026-11-16), `a` motes, `b` light on the ground, `c` shapes that differ by yield, `structures` the sheaves, logs and
   *   stalls of before (`paintedRichness.ts`), `off` nothing.
   * - `body`: how much of the ground behind it a light hides, from 0 (light only, which turns white on bright grass) to 1.
   * - The rule (the user, 2026-11-16): a hex's score is the sum of its yields, each times its `weights` entry (culture and
   *   science 1.5, gold 0.75, the rest 1). The score reaches step 1, 2 or 3 at the three `thresholds` (4, 7, 10); under the
   *   first the hex shows nothing. In system d the motes take the yields' colours in proportion to their parts of the
   *   score, and a yield with at least `minShare` of the score gets one mote before the rest are shared out. Systems a, b
   *   and c show the `kinds` largest yields, and the second gets `secondShare` of the particles of the first.
   * - `colors`: the lit yield inks of `src/style.css` (`--y-food-lit` and the five beside it).
   * - `strength`: the brightness of the ground's light at steps 1, 2 and 3. `inner` and `outer`: the ring of the hex the
   *   particles stand in, clear of the piece in the middle. `lift`: how far a flat quad lies over the ground.
   * - `rise` (hex units) and `speed` (lives a second) move the motes and the shapes.
   * - System a: `motes` a step, `moteSize`, and the ground glow's strength `glow` and radius `glowRadius`.
   * - System b: the pool's strength `pool` and radius `poolRadius`, `glints` a step and `glintSize`.
   * - System c: `shapes` a step and each yield's `shapeSize`; it uses a's ground glow.
   */
  yieldLight: {
    show: string; body: number; kinds: number; secondShare: number;
    /**
     * System d, by step (1, 2, 3): how many matte `motes` a hex's first yield has and their `moteSize` in hex units, and
     * the share of the ground `wash` (0 is none). `moteOpacity` is how solid a mote is. `washRadius` is the wash's reach
     * in hex units (it is gone well inside that), `washStrength` its brightness at full, `washBody` how much of the ground
     * it hides (low, so it reads as light), and `breath` how much it dims as it breathes. `greatLift` is how far above the ground the motes start on a great
     * person's work, whose model fills its hex: they rise from its roofs and are not lost inside it.
     */
    d: { motes: number[]; moteSize: number[]; moteOpacity: number; wash: number[]; washRadius: number; washStrength: number; washBody: number; greatLift: number; breath: number };
    weights: Record<'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith', number>; thresholds: number[]; minShare: number;
    colors: Record<'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith', string>;
    strength: number[]; inner: number; outer: number; lift: number; rise: number; speed: number;
    motes: number; moteSize: number; glow: number; glowRadius: number;
    pool: number; poolRadius: number; glints: number; glintSize: number;
    shapes: number; shapeSize: Record<'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith', number>;
  };
  richness: { on: boolean; steps: { food: number[]; production: number[]; gold: number[] }; size: number; radius: number; motes: number; moteSize: number; moteRise: number; moteSpeed: number; colors: { food: string; production: string; gold: string } };
  /** Edge smoothing on the painted board: the sample count of the scene's render target. 0 is off. */
  smoothing: number;
  /** Switch 12: things that stand up are darker at the foot and lighter at the top. `span` is the height in world units over which the tone changes. */
  gradient: { foot: number; top: number; span: number };
  /** Switch 13: a final colour grade in the output step: contrast, saturation, warm highlights with cool shadows, a haze toward the top of the screen, a vignette. */
  grade: { contrast: number; saturation: number; warm: number; haze: string; hazeStrength: number; vignette: number };
  /** Switch 14: a blur at the top and bottom of the screen. `focus` is the half-height of the sharp band (0 to 1), `blur` the largest radius in pixels. */
  miniature: { focus: number; blur: number };
  /** Switch 10: a rim light on things that stand up, and a deeper, cooler shade. */
  light: { rim: string; rimStrength: number; rimPower: number; rimInShade: number; shadeDeepen: number; shadeTint: number[] };
  rivers: { crestCut: number; toeHalfWidth: number; cornerCut: number; bank: string; bankInner: number; bankOuter: number; /** The edge river's two water colours under the north-star look. */ water: string; light: string };
  /** The rails at the north and south ends of the map (`mapEnds.ts`). */
  mapEnds?: import('./mapEnds').MapEndsStyle;
  borders: {
    level?: boolean; holeMax: number; fillNeighbours: number; fillPasses: number;
    tintWidth: number; tintAlpha: number; tintLift: number; gapWidth: number; gapAlpha: number; gapGlowWidth?: number; gapGlowAlpha?: number;
    /** The `ruled` and `wash` border styles. */
    ruledLift: number; washWidth: number; washAlpha: number; inkWidth: number;
  };
  /** Also: `onTop` draws every pin over the scene; `shield` gives the strategic pin its taller shield; `markScale` sets every resource mark back from its rim, and `shieldMarkScale`, `shieldMarkLift` place the mark on the shield. */
  pins: { nearPixels: number; farPixels: number; farScale: number; improvedScale: number; improvedFade: number; fadeTo: string; onTop: boolean; smooth: boolean; badgeTrim: number; shield: boolean; markScale: number; shieldMarkScale: number; shieldMarkLift: number };
  idle: {
    bobHeight: number; bobSpeed: number; bobRoll: number;
    smokePuffs: number; smokeAt: number[]; smokeRise: number; smokeSize: number; smokeSpeed: number; smokeDrift: number; smokeColor: string;
    flagWave: number; flagSpeed: number;
  };
  /**
   * A free coastline (`freeCoast.js`; `docs/flags.md`, "A free coastline"). With
   * `free`, and the sea switch on, the shore is one smooth line and not the hex
   * outline. `smoothing`, `step` and `relax` shape the line, and a loop shorter than
   * `relaxLength` is relaxed less, so a small island keeps its size; `wander` and
   * `wanderWave` are its slow sideways drift; `shift` sets the whole line out
   * to sea. `beach` is the width of the sand slope and `beachVary`, `beachWave`
   * make it uneven; `under` is how far the slope goes on below the water.
   * At a river mouth the line bends in to the river's end and `mouthInset`
   * past it, over `mouthReach` to each side. `wet` is the width of the
   * darker sand at the water, `sandOver` how far the sand runs past the top of
   * the slope, and `sandLift` its height above the ground. `bands` replaces
   * those of the sea's `bands` that a smooth shore needs smaller.
   */
  coast: {
    free: boolean; smoothing: number; step: number; relax: number; relaxLength: number; wander: number; wanderWave: number; shift: number;
    beach: number; beachVary: number; beachWave: number; under: number; mouthInset: number; mouthReach: number;
    sand: string; wetSand: string; wet: number; sandOver: number; sandLift: number;
    /** The sea's distances as a picture of the map (`seaDistances.js`): grid points to a hex unit, and how far each distance is measured. A river's outflow runs from `mouthBack` up the river to `mouthOut` out to sea, and `mouthTaper` narrows its far end, or widens it when negative. */
    field: { texels: number; shoreReach: number; shelfReach: number; mouthReach: number; mouthBack: number; mouthOut: number; mouthTaper: number };
    /** The smooth line between coast and ocean hexes: its own `relax`, `relaxLength`, `wander`, `wanderWave` and `shift`; and how far the colour step wanders in the paint (`wander` again). */
    shelf: { step: number; relax: number; relaxLength: number; wander: number; wanderWave: number; shift: number };
    /**
     * The open sea after A Short Hike: `shelfFine` is how far the edge between
     * coast and ocean leans on the open water's shapes; `scallop` and `scallopScale` make
     * the band at the shore uneven; `scale` and `drift` are the size and speed
     * of the loose shapes; `levels` are the three noise values their outlines
     * run on; `light` and `dark` are the two tones inside them, `line` and
     * `lineWidth` their outline; `ripples` is how much of the old pale dashes stays.
     * `pattern` picks the open water's pattern: 1 the contour shapes, 2 a net
     * of cells (`cell…`: size, warp, speed, tone), 3 soft patches with no
     * outline (`patch…`), 4 long swell lines (`swell…`: rows to a hex unit,
     * bend, how often a line breaks, speed).
     */
    open: { shelfFine: number; scallop: number; scallopScale: number; scale: number; drift: number; levels: number[]; light: number; dark: number; line: number; lineWidth: number; ripples: number; strokes: number;
      /**
       * Pattern 5, calm water under the sun. `calmColor` and `deepen` make the
       * open water a deeper, quieter blue. `sky`, `skyColor` and
       * `skyFrom` pale the water toward the top of the screen; `near` and
       * `nearTo` deepen it toward the bottom. The sun's road is placed on the
       * screen (`x`, `y` from the bottom left; `width`, `height` as shares of
       * the screen): a glow that lifts the water's own colour by `strength` and adds `warm` of `color`, wider toward the bottom of the screen by `spread`, and short level strokes
       * of light (`stroke…`: how many, their length and rows to a hex unit at the zoom where a hex unit is `strokePixels` pixels,
       * their thickness, drift, flicker, strength and colour). `river` is how
       * much of the road a river takes. `glint…` are the few points that
       * flare: how many, how many cells to a hex unit they are picked from,
       * their size, how fast they swell and fade, the halo's strength, and how
       * strong the upright rays are beside the level ones.
       */
      sun: {
        calmColor: string; deepen: number;
        skyColor: string; sky: number; skyFrom: number; near: number; nearTo: number;
        x: number; y: number; width: number; height: number; strength: number; warm: number; color: string; spread: number;
        strokes: number; strokeLength: number; strokeRows: number; strokePixels: number; strokeFill: number; strokeDrift: number; strokeFlicker: number; strokeStrength: number; strokeColor: string; river: number;
        glints: number; glintCells: number; glintSize: number; glintSpeed: number; glintHalo: number; glintUp: number;
      };
      /** The sea as a mirror (`seaMirror.ts`): whether it is drawn, what reflects (`pieces`: ships, pieces and towns; `all`: the whole scene), the picture's size as a share of the screen, how much of it shows on the water and how dark, and its ripple and upward smear as shares of the picture. */
      mirror: { on: boolean; what: string; scale: number; strength: number; tone: number; ripple: number; smear: number;
        /**
         * Two choices that trade a little of the picture for speed while the
         * player pans (the third render speed pass). Both `true` is the picture
         * as it was. `whileMoving: false` leaves the mirror out of every frame on
         * which the camera moved, so the sea shows no reflections during a pan,
         * and draws it again on the first frame after the camera comes to rest.
         * `settleMs` is how long the camera must be still before the mirror
         * comes back, so a slow drag does not flash it on between two pointer
         * moves. `works: false` leaves the farms, mines, herds and fishing boats
         * out of the mirror at all times; the towns, pieces and stones still
         * reflect.
         */
        whileMoving: boolean; settleMs: number; works: boolean };
      pattern: number; cellScale: number; cellWarp: number; cellSpeed: number; cellTone: number; patchLight: number; patchDark: number;
      swellRows: number; swellBend: number; swellBreak: number; swellSpeed: number };
    /** Rocks off the coast: the share of shore water hexes that have any, the most on one hex, how near and far from the waterline they stand, their size, and the foam ring round each. */
    rocks: { share: number; most: number; near: number; far: number; size: number; sizeVary: number; ring: number; ringWidth: number };
    /** A river mouth: the half width of the channel that runs out along the outflow, how round the corner is where it joins the open water (`round`), how much its edge wanders, and how far the foam line and the sand stay back. */
    mouth: { plume: number; wander: number; round: number; gap: number };
    bands: { sand?: number; sandVary?: number; foam?: number; foamGaps?: number; trail?: number; foamVary?: number; shallowsMove?: number; lap?: number; lapSpeed?: number; shallows?: number; shallowsWander?: number; line?: number; lineStrength?: number; wander?: number };
  };
  /** Switch 4: the painted river ribbon (`organicRivers.js`). */
  organicRivers: {
    smoothing: number; step: number; wander: number; wanderWave: number; wanderFade: number;
    width: number; widthGrow: number; growLength: number; sourceWidth: number; sourceTaper: number;
    mouthFlare: number; mouthLength: number; bank: string; bankWidth: number; water: string; shine: string;
    shineFrom: number; shineTo: number; lift: number; propClearance: number;
    /** Modelled banks: the ground rises `bankHeight` over `bankSlope` to a rim and drops to the water over `bankWidth`. `bankFade` is the length at a run's end where the rise fades out; `bankGround` deepens the slope's ground colour. */
    /** Where the paler band along each bank starts, as a share of the half width. 0 keeps the old stripe down the middle. */
    shallows: number;
    /** Small things along the river: patches of the paler tone on the water, and every `detailEvery` units a reed tuft, a bank stone or a few lily pads. */
    detail: boolean; patchShare: number; detailEvery: number; lily: string; lilySize: number; reedHeight: number;
    /** `uneven` makes some stretches wind hard and others run straight (0 to 1); `widthVary` makes the river swell and narrow; `sandVary` makes the sand beside the water wide in places and thin in others. */
    uneven: number; widthVary: number; sandVary: number;
    /** `straighten` is how many passes relax the hex edges' zigzag out of the line; `bendSwell` is how much wider the river is on a bend. */
    straighten: number; bendSwell: number;
    /** Bends in proportion to the water: a bend is `meander` widths long and swings `meanderReach` widths to each side, up to `wander`. 0 keeps the fixed `wanderWave`. */
    meander: number; meanderReach: number;
    /** Two banks that differ: `bankVary` is each bank's own wave; `barPinch` narrows the inside of a bend and `barWidth` widens its sand into a bar; `deep` is the darker middle, `deepShare` of the width. */
    bankVary: number; barPinch: number; barWidth: number; deep: string; deepShare: number;
    /** `barGreen` is the share of wide sand that grows green patches; a stream joins a river `joinDown` units downstream of the hex corner, bent over its last `joinReach` units; a river that starts on land rises from a pool `springSize` across. */
    barGreen: number; joinDown: number; joinReach: number; springSize: number;
    /** Near a meeting of runs each run lays plain water only, for `junctionClear` units; the ground there is cut as a round pool `junctionPool` times the river's half width. */
    junctionClear: number; junctionPool: number;
    /** A thin white line at the waterline, `foamWidth` wide, with the share `foamGaps` of it left out. */
    foam: string; foamWidth: number; foamGaps: number;
    /** Trees keep to the river: a group every `treeEvery` units with chance `treeShare`. */
    treeEvery: number; treeShare: number; /** The length of the slow wave that makes groves and open bank. */ treeWave: number;
    /** `poolSwell` opens an occasional wide pool; below the width share `rapidsBelow` the water shows white streaks; a rock stands in the stream every `rockEvery` units with chance `rockShare`. */
    poolSwell: number; rapidsBelow: number; rockEvery: number; rockShare: number;
    /** Moving water: pale glints that travel downstream. Sizes in hex units, `width` as a share of the river's half width, `speed` in trips a second. */
    flow: { length: number; width: number; travel: number; speed: number; lift: number; color: string };
    /** The true cut: the ground drops `cutDepth` under the water and rises in a straight slope over `cutBank` beside it. 0 depth is no cut. */
    cutDepth: number; cutBank: number;
    modelled: boolean; bankHeight: number; bankSlope: number; bankFade: number; bankGround: number;
  };
  /** Switch 5: the curved roads (`planPaintedRoads` in `paintedGround.ts`). */
  organicRoads: {
    step: number; pull: number; wander: number; edgeShift: number; forkAt: number; forkPull: number;
    bedWidth: number; coreWidth: number; bed: string; core: string; capSides: number;
    shoulderWidth: number; shoulder: string; rutOffset: number; rutWidth: number; rut: string; crownWidth: number; crown: string; edgeWander: number;
    bridgeLength: number; bridgeWidth: number; bridge: string; rail: string; railWidth: number;
    raised: boolean; raisedHeight: number; raisedShoulder: number; bridgeHeight: number; railHeight: number;
    slabSteps: number; slabShade: number; kerbSteps: number; kerbGaps: number; kerbSize: number; kerbHeight: number; kerb: string;
    /** The hand-drawn line: see `OrganicRoadStyle` in `paintedGround.ts`. */
    flow: number; flowLimit: number; wobble: number; wobbleLength: number; widthVary: number; taperTip: number; taperLength: number;
  };
}

// --- parsing ---------------------------------------------------------------

/** `#rrggbb` (or `rrggbb`) → 0xRRGGBB. Throws loudly rather than rendering black. */
/** The colours of `lens.advice`, written as #rrggbb in the sheet. */
const ADVICE_COLOR_KEYS = ['tickColor', 'tickPaleColor', 'tickBackingColor', 'pipPlateColor', 'pipEmptyColor', 'campTickColor', 'ruinGlowColor'] as const;

function parseColor(value: string, where: string): number {
  const hex = value.startsWith('#') ? value.slice(1) : value;
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`view3d.json: ${where} is not a #rrggbb colour: ${value}`);
  }
  return Number.parseInt(hex, 16);
}

const rawPalette = viewJson.palette as Record<string, string>;

/**
 * The improvement prop rows as authored, before their palette names are
 * resolved.
 *
 * Cast to one declared row shape rather than read straight off the JSON import,
 * because `gilt` is on five rows of twelve: TypeScript infers the literal's
 * per-key types, so `Object.entries` would hand back a union in which the key
 * exists on some members and not others, and reading it at all would be an
 * error. The cast says what the *table* is, which is a table of optional gilt.
 */
const rawImprovementProps = viewJson.improvements.props as Record<
  string,
  { color: string; shade: number; size: number; jitter: number; gilt?: string }
>;

/**
 * One improvement's prop knobs, with its palette names resolved — **read off the
 * row it stands in for** (`ImprovementDef.countsAs`, batch L8).
 *
 * A variant row wears the tuning of the row it is a variant of, so the Terraces
 * are the farm's furrows at the farm's size in the farm's timber and nobody has
 * to retune two rows to retune a farm. A row with neither knobs of its own nor a
 * row to borrow them from is a boot error rather than a hex with an undefined
 * size on it.
 */
function improvementPropSpec(id: ImprovementId): ImprovementPropSpec {
  const drawn = improvementBaseRow(id);
  const own = rawImprovementProps[id] ?? rawImprovementProps[drawn];
  const spec = own ?? (isApprovedWork(id) ? rawImprovementProps[APPROVED_WORKS[id].fallback] : undefined);
  if (spec === undefined) {
    throw new Error(`view3d.json: improvements.props has no row for "${drawn}"`);
  }
  const { gilt, ...rest } = spec;
  return {
    ...rest,
    color: named(spec.color, `improvements.props.${drawn}.color`),
    // Added back only when the row has one, so a row without the key stays
    // without it: `gilt: undefined` would serialise as a present-but-empty ink
    // and make "has a gilt element" a truthiness test rather than a fact.
    ...(gilt === undefined || !own ? {} : { gilt: named(gilt, `improvements.props.${drawn}.gilt`) }),
  };
}

const palette: Record<string, number> = {};
for (const [name, value] of Object.entries(rawPalette)) {
  palette[name] = parseColor(value, `palette.${name}`);
}

const CITIZEN_COLOR_KEYS = ['ink', 'paper', 'outlineBacking', 'outlineColor'] as const;
type CitizenColorKey = (typeof CITIZEN_COLOR_KEYS)[number];

/** Resolves a palette *name* to its colour, so the tables cannot invent inks. */
function named(name: string, where: string): number {
  const color = palette[name];
  if (color === undefined) {
    throw new Error(`view3d.json: ${where} names an unknown palette colour: ${name}`);
  }
  return color;
}

function namedTable<K extends string>(
  table: Record<string, string>,
  where: string,
): Record<K, number> {
  const out: Record<string, number> = {};
  for (const [key, name] of Object.entries(table)) {
    out[key] = named(name, `${where}.${key}`);
  }
  return out as Record<K, number>;
}

/**
 * The unit art switch, checked rather than cast: it is the one value in this
 * file a person is expected to flip by hand while looking at the board, and a
 * typo that silently fell back to procedural pieces would look exactly like a
 * renderer that had not implemented sprites.
 */
function parseUnitStyle(value: string): 'pieces' | 'sprites' {
  if (value === 'pieces' || value === 'sprites') return value;
  throw new Error(`view3d.json: units.style must be "pieces" or "sprites", got ${value}`);
}

const rawPlayers = viewJson.players as {
  byColor: Record<string, string>;
  fallbackOrder: string[];
};

/**
 * The scoring families, checked against `FAMILY_IDS` rather than trusted.
 *
 * The ids are a union in the type system and a list in a JSON file, and the two
 * have to be the same set or a bead would be earned in a family nothing can
 * paint. Both directions are checked — an id the code does not know, and an id
 * the code knows that the data forgot — because either one is a silent black
 * bead at the moment somebody scores.
 */
function parseFamilies(
  raw: readonly { id: string; name: string; color: string }[],
): readonly AbacusFamily[] {
  const known = new Set<string>(FAMILY_IDS);
  const seen = new Set<string>();
  const families = raw.map((entry, index) => {
    if (!known.has(entry.id)) {
      throw new Error(`view3d.json: abacus.families[${index}] is not a scoring family: ${entry.id}`);
    }
    if (seen.has(entry.id)) {
      throw new Error(`view3d.json: abacus.families lists ${entry.id} twice`);
    }
    seen.add(entry.id);
    return {
      id: entry.id as FamilyId,
      name: entry.name,
      color: named(entry.color, `abacus.families.${entry.id}.color`),
    };
  });
  for (const id of FAMILY_IDS) {
    if (!seen.has(id)) throw new Error(`view3d.json: abacus.families is missing ${id}`);
  }
  return families;
}

/**
 * An abacus ramp name, checked. A typo would otherwise give a part no toon
 * ramp, and it would draw as a smooth plastic shape among faceted ones.
 */
function abacusRamp(value: string, where: string): AbacusRamp {
  if ((ABACUS_RAMPS as readonly string[]).includes(value)) return value as AbacusRamp;
  throw new Error(`view3d.json: ${where} must be one of ${ABACUS_RAMPS.join(', ')}, got ${value}`);
}

/**
 * The abacus's three toon ramps, checked: every ramp named, and each band a
 * brightness from 0 to 1, so a typo cannot paint a part black or blown out.
 */
function parseAbacusRamps(raw: Record<string, readonly number[]>): Record<AbacusRamp, readonly number[]> {
  const out = {} as Record<AbacusRamp, readonly number[]>;
  for (const name of ABACUS_RAMPS) {
    const bands = raw[name];
    if (!bands || bands.length === 0) throw new Error(`view3d.json: abacus.ramps is missing ${name}`);
    for (const band of bands) {
      if (!(band >= 0 && band <= 1)) throw new Error(`view3d.json: abacus.ramps.${name} has a band outside 0 to 1: ${band}`);
    }
    out[name] = bands;
  }
  return out;
}

/**
 * The three kinds a resource can be. Written out here rather than derived,
 * because `ResourceKind` is a closed union in `resourceData.ts` and this is
 * the loop that has to visit every member of it — the same trade `parseFamilies`
 * makes against `FAMILY_IDS`.
 */
const RESOURCE_KIND_IDS: readonly ResourceKind[] = ['bonus', 'strategic', 'luxury'];

/** Every silhouette `traceMarkerPaper` knows how to draw. */
const MARKER_PAPER_SHAPES: readonly MarkerPaperStyle['shape'][] = [
  'circle',
  'scallop',
  'shield',
  'hex',
];

/** One paper style, read and checked. The shared half of the two readers below. */
function parseMarkerPaperStyle(
  spec: {
    shape: string;
    rimColor: string;
    rimWidth: number;
    scallops?: number;
    scallopDepth?: number;
  },
  where: string,
): MarkerPaperStyle {
  if (!MARKER_PAPER_SHAPES.includes(spec.shape as MarkerPaperStyle['shape'])) {
    throw new Error(`view3d.json: ${where}.shape is not a known shape: ${spec.shape}`);
  }
  return {
    shape: spec.shape as MarkerPaperStyle['shape'],
    rimColor: named(spec.rimColor, `${where}.rimColor`),
    rimWidth: spec.rimWidth,
    scallops: spec.scallops,
    scallopDepth: spec.scallopDepth,
  };
}

/**
 * Reads `icons.resourceKinds`, checked the same way the abacus families are:
 * every kind named, none twice, and a shape the rasteriser actually knows how
 * to draw. A silently-missing kind would fall back to `undefined` at
 * `TileIcons.load` time and throw from inside a canvas rasterisation instead
 * of from load, which is a far worse place to learn about a typo.
 */
function parseMarkerPaperStyles(
  raw: Record<
    string,
    {
      shape: string;
      rimColor: string;
      rimWidth: number;
      scallops?: number;
      scallopDepth?: number;
    }
  >,
): Record<ResourceKind, MarkerPaperStyle> {
  const out: Partial<Record<ResourceKind, MarkerPaperStyle>> = {};
  for (const kind of RESOURCE_KIND_IDS) {
    const spec = raw[kind];
    if (!spec) throw new Error(`view3d.json: icons.resourceKinds is missing "${kind}"`);
    out[kind] = parseMarkerPaperStyle(spec, `icons.resourceKinds.${kind}`);
  }
  return out as Record<ResourceKind, MarkerPaperStyle>;
}

export const VIEW3D: View3DData = {
  palette,
  terrainColor: namedTable<TerrainId>(viewJson.terrainColor, 'terrainColor'),
  featureColor: namedTable<FeatureId>(viewJson.featureColor, 'featureColor'),
  players: {
    byColor: namedTable<string>(rawPlayers.byColor, 'players.byColor'),
    fallbackOrder: rawPlayers.fallbackOrder.map((name, i) =>
      named(name, `players.fallbackOrder[${i}]`),
    ),
  },
  sideDarken: viewJson.sideDarken,
  board: viewJson.board,
  decor: {
    pine: viewJson.decor.pine,
    pineAlt: viewJson.decor.pineAlt,
    jungle: viewJson.decor.jungle,
    jungleAlt: viewJson.decor.jungleAlt,
    rock: viewJson.decor.rock,
    spread: viewJson.decor.spread,
    sizeJitter: viewJson.decor.sizeJitter,
    altChance: viewJson.decor.altChance,
    variation: viewJson.decor.variation,
    ground: viewJson.decor.ground,
    snowCap: {
      fraction: viewJson.decor.snowCap.fraction,
      color: named(viewJson.decor.snowCap.color, 'decor.snowCap.color'),
    },
    oasis: {
      palm: viewJson.decor.oasis.palm,
      palmColor: named(viewJson.decor.oasis.palmColor, 'decor.oasis.palmColor'),
      palmShade: viewJson.decor.oasis.palmShade,
      palms: viewJson.decor.oasis.palms,
      palmSpread: viewJson.decor.oasis.palmSpread,
      poolColor: named(viewJson.decor.oasis.poolColor, 'decor.oasis.poolColor'),
      poolRadius: viewJson.decor.oasis.poolRadius,
      poolOpacity: viewJson.decor.oasis.poolOpacity,
      poolLift: viewJson.decor.oasis.poolLift,
    },
    floodplain: {
      color: named(viewJson.decor.floodplain.color, 'decor.floodplain.color'),
      opacity: viewJson.decor.floodplain.opacity,
      scale: viewJson.decor.floodplain.scale,
      lift: viewJson.decor.floodplain.lift,
    },
    shore: {
      color: named(viewJson.decor.shore.color, 'decor.shore.color'),
      opacity: viewJson.decor.shore.opacity,
      outer: viewJson.decor.shore.outer,
      width: viewJson.decor.shore.width,
      lift: viewJson.decor.shore.lift,
    },
    clutter: {
      tuft: {
        ...viewJson.decor.clutter.tuft,
        color: named(viewJson.decor.clutter.tuft.color, 'decor.clutter.tuft.color'),
      },
      flower: {
        ...viewJson.decor.clutter.flower,
        colors: viewJson.decor.clutter.flower.colors.map((name, i) =>
          named(name, `decor.clutter.flower.colors[${i}]`),
        ),
      },
      cactus: {
        ...viewJson.decor.clutter.cactus,
        color: named(viewJson.decor.clutter.cactus.color, 'decor.clutter.cactus.color'),
      },
      pebble: {
        ...viewJson.decor.clutter.pebble,
        color: named(viewJson.decor.clutter.pebble.color, 'decor.clutter.pebble.color'),
      },
    },
    reeds: {
      ...viewJson.decor.reeds,
      color: named(viewJson.decor.reeds.color, 'decor.reeds.color'),
    },
  },
  pieces: {
    stackSpread: viewJson.pieces.stackSpread,
    paintedStackSpread: viewJson.pieces.paintedStackSpread,
    paintedContactLift: viewJson.pieces.paintedContactLift,
    paintedMovingContacts: viewJson.pieces.paintedMovingContacts,
    // Clamped for `fog.exploredDim`'s reason: outside [0, 1] is a typo, and
    // both failure modes — no fade at all, or a caravan bleached past legible
    // — read as the renderer being broken rather than as a bad number.
    routedWash: Math.max(0, Math.min(1, viewJson.pieces.routedWash)),
    // Floored just above zero rather than clamped to a range: a badge scaled to
    // nothing is a board with no tags on it and a ring of no width is a piece
    // with no owner, and both read as the renderer being broken. There is no
    // ceiling — a gallery slider is meant to be able to go too far.
    badgeScale: Math.max(0.05, viewJson.pieces.badgeScale),
    badgeRing: Math.max(0.05, viewJson.pieces.badgeRing),
    base: viewJson.pieces.base,
    tokenRadius: viewJson.pieces.tokenRadius,
    heights: viewJson.pieces.heights,
    colors: namedTable<MiniAccent>(viewJson.pieces.colors, 'pieces.colors'),
    byUnitType: viewJson.pieces.byUnitType,
  },
  city: viewJson.city,
  table: {
    color: named(viewJson.table.color, 'table.color'),
    edgeColor: named(viewJson.table.edgeColor, 'table.edgeColor'),
    edgeFalloff: viewJson.table.edgeFalloff,
    edgePad: viewJson.table.edgePad,
    reach: viewJson.table.reach,
  },
  fog: {
    // Clamped: a mix outside [0, 1] is a typo, and both failure modes — no fog
    // at all, or remembered ground painted flat grey with the terrain gone —
    // read as the renderer being broken rather than as a bad number.
    exploredDim: Math.max(0, Math.min(1, viewJson.fog.exploredDim)),
    // Clamped for the same reason and with the same two failure modes: 0 is the
    // wash nobody could see, 1 is a black board.
    exploredShade: Math.max(0, Math.min(1, viewJson.fog.exploredShade)),
    exploredWash: named(viewJson.fog.exploredWash, 'fog.exploredWash'),
    chartColor: named(viewJson.fog.chartColor, 'fog.chartColor'),
    chartOpacity: viewJson.fog.chartOpacity,
    chartScale: viewJson.fog.chartScale,
    chartLift: viewJson.fog.chartLift,
    ghostColor: named(viewJson.fog.ghostColor, 'fog.ghostColor'),
    ghostOpacity: viewJson.fog.ghostOpacity,
    ghostOuter: viewJson.fog.ghostOuter,
    ghostWidth: viewJson.fog.ghostWidth,
    ghostLift: viewJson.fog.ghostLift,
    // Clamped: a chance outside [0, 1] is a typo, and the two failure modes are
    // "no marginalia at all" and "a carpet of snakes" — both read as a bug in
    // the fog rather than as a bad number.
    serpentChance: Math.max(0, Math.min(1, viewJson.fog.serpentChance)),
    serpentRegion: Math.max(0, Math.round(viewJson.fog.serpentRegion)),
    serpentSize: viewJson.fog.serpentSize,
    serpentLift: viewJson.fog.serpentLift,
    draconesChance: Math.max(0, Math.min(1, viewJson.fog.draconesChance)),
    draconesSize: viewJson.fog.draconesSize,
    draconesLift: viewJson.fog.draconesLift,
  },
  rivers: {
    color: named(viewJson.rivers.color, 'rivers.color'),
    width: viewJson.rivers.width,
    overhang: viewJson.rivers.overhang,
    drop: viewJson.rivers.drop,
  },
  roads: {
    lift: viewJson.roads.lift,
    color: named(viewJson.roads.color, 'roads.color'),
    shade: viewJson.roads.shade,
    width: viewJson.roads.width,
    overhang: viewJson.roads.overhang,
    hubScale: viewJson.roads.hubScale,
  },
  territory: {
    tintScale: viewJson.territory.tintScale,
    tintOpacity: viewJson.territory.tintOpacity,
    borderOpacity: viewJson.territory.borderOpacity,
    borderWidth: viewJson.territory.borderWidth,
    // Floored at zero and nowhere else: a negative width turns a quad inside
    // out (`bandEnd`'s note), and "no stitch" is a real thing to ask for.
    stitchWidth: Math.max(0, viewJson.territory.stitchWidth),
    citizens: {
      ...viewJson.territory.citizens,
      ...namedTable<CitizenColorKey>(
        Object.fromEntries(CITIZEN_COLOR_KEYS.map((key) => [key, viewJson.territory.citizens[key]])),
        'territory.citizens',
      ),
      ground: {
        ...viewJson.territory.citizens.ground,
        ink: named(viewJson.territory.citizens.ground.ink, 'territory.citizens.ground.ink'),
        rim: named(viewJson.territory.citizens.ground.rim, 'territory.citizens.ground.rim'),
      },
    },
  },
  look: viewJson.look,
  camera: viewJson.camera,
  lights: {
    keyColor: parseColor(viewJson.lights.keyColor, 'lights.keyColor'),
    keyIntensity: viewJson.lights.keyIntensity,
    skyColor: parseColor(viewJson.lights.skyColor, 'lights.skyColor'),
    groundColor: parseColor(viewJson.lights.groundColor, 'lights.groundColor'),
    hemiIntensity: viewJson.lights.hemiIntensity,
    ambientColor: parseColor(viewJson.lights.ambientColor, 'lights.ambientColor'),
    ambientIntensity: viewJson.lights.ambientIntensity,
  },
  overlay: {
    lift: viewJson.overlay.lift,
    reachableScale: viewJson.overlay.reachableScale,
    rangeColor: parseColor(viewJson.overlay.rangeColor, 'overlay.rangeColor'),
    rangeOpacity: viewJson.overlay.rangeOpacity,
    rangeWidth: viewJson.overlay.rangeWidth,
    rangeBackingColor: parseColor(viewJson.overlay.rangeBackingColor, 'overlay.rangeBackingColor'),
    rangeBackingOpacity: viewJson.overlay.rangeBackingOpacity,
    rangeBackingWidth: viewJson.overlay.rangeBackingWidth,
    pathColor: parseColor(viewJson.overlay.pathColor, 'overlay.pathColor'),
    pathOpacity: viewJson.overlay.pathOpacity,
    pathDotRadius: viewJson.overlay.pathDotRadius,
    pathDotHeight: viewJson.overlay.pathDotHeight,
    destinationScale: viewJson.overlay.destinationScale,
    hoverColor: parseColor(viewJson.overlay.hoverColor, 'overlay.hoverColor'),
    selectionColor: parseColor(viewJson.overlay.selectionColor, 'overlay.selectionColor'),
    ringOuter: viewJson.overlay.ringOuter,
    ringWidth: viewJson.overlay.ringWidth,
    ringOpacity: viewJson.overlay.ringOpacity,
    committedColor: parseColor(viewJson.overlay.committedColor, 'overlay.committedColor'),
    committedOpacity: viewJson.overlay.committedOpacity,
    committedScale: viewJson.overlay.committedScale,
    // At least 1, or the modulo that dashes the run divides by zero and every
    // waypoint disappears.
    committedStride: Math.max(1, Math.round(viewJson.overlay.committedStride)),
    attackColor: parseColor(viewJson.overlay.attackColor, 'overlay.attackColor'),
    attackOpacity: viewJson.overlay.attackOpacity,
    siteRadiusColor: parseColor(viewJson.overlay.siteRadiusColor, 'overlay.siteRadiusColor'),
    siteRadiusOpacity: viewJson.overlay.siteRadiusOpacity,
    siteRadiusScale: viewJson.overlay.siteRadiusScale,
    actionPreviewColor: parseColor(viewJson.overlay.actionPreviewColor, 'overlay.actionPreviewColor'),
    actionPreviewOpacity: viewJson.overlay.actionPreviewOpacity,
    actionPreviewFillOpacity: viewJson.overlay.actionPreviewFillOpacity,
    routeColor: parseColor(viewJson.overlay.routeColor, 'overlay.routeColor'),
    routeOpacity: viewJson.overlay.routeOpacity,
    routeScale: viewJson.overlay.routeScale,
    // At least 1, for `committedStride`'s reason exactly.
    routeStride: Math.max(1, Math.round(viewJson.overlay.routeStride)),
    medallionScale: viewJson.overlay.medallionScale,
    medallionDestinationScale: viewJson.overlay.medallionDestinationScale,
    medallionOpacity: viewJson.overlay.medallionOpacity,
    medallionQuietOpacity: viewJson.overlay.medallionQuietOpacity,
  },
  vignette: {
    innerRadius: viewJson.vignette.innerRadius,
    outerRadius: viewJson.vignette.outerRadius,
    opacity: viewJson.vignette.opacity,
    // Named from the palette for the badges' reason: the wash is ink, and an
    // ink written out here would be the one colour on the board outside the
    // twelve-colour discipline.
    color: named(viewJson.vignette.color, 'vignette.color'),
    fadeMs: viewJson.vignette.fadeMs,
  },
  hpBar: {
    width: viewJson.hpBar.width,
    height: viewJson.hpBar.height,
    minFill: viewJson.hpBar.minFill,
    lift: viewJson.hpBar.lift,
    backColor: parseColor(viewJson.hpBar.backColor, 'hpBar.backColor'),
    fillColor: parseColor(viewJson.hpBar.fillColor, 'hpBar.fillColor'),
    goodColor: parseColor(viewJson.hpBar.goodColor, 'hpBar.goodColor'),
  },
  badges: {
    diameter: viewJson.badges.diameter,
    lift: viewJson.badges.lift,
    rimWidth: viewJson.badges.rimWidth,
    rimSegments: viewJson.badges.rimSegments,
    paperOverlap: viewJson.badges.paperOverlap,
    // Named from the palette, not written out: the roundel is parchment and ink
    // like every other piece of paper in this game, and a badge that drifted off
    // the twelve-colour discipline would be the one thing on the board that did.
    paperColor: named(viewJson.badges.paperColor, 'badges.paperColor'),
    inkColor: named(viewJson.badges.inkColor, 'badges.inkColor'),
    wildPaperColor: named(viewJson.badges.wildPaperColor, 'badges.wildPaperColor'),
    wildInkColor: named(viewJson.badges.wildInkColor, 'badges.wildInkColor'),
    wildRimColor: named(viewJson.badges.wildRimColor, 'badges.wildRimColor'),
    byUnitType: viewJson.badges.byUnitType,
    selectedRimShade: viewJson.badges.selectedRimShade,
    spentOpacity: viewJson.badges.spentOpacity,
    atlasCell: viewJson.badges.atlasCell,
    atlasColumns: viewJson.badges.atlasColumns,
    iconScale: viewJson.badges.iconScale,
    alphaTest: viewJson.badges.alphaTest,
    hitboxScale: viewJson.badges.hitboxScale,
    chargeDiameter: viewJson.badges.chargeDiameter,
    chargeOffsetX: viewJson.badges.chargeOffsetX,
    chargeOffsetY: viewJson.badges.chargeOffsetY,
    chargeNudge: viewJson.badges.chargeNudge,
    rankDiameter: viewJson.badges.rankDiameter,
    rankOffsetX: viewJson.badges.rankOffsetX,
    rankOffsetY: viewJson.badges.rankOffsetY,
    rankNudge: viewJson.badges.rankNudge,
  },
  animation: viewJson.animation,
  lens: {
    glyphSize: viewJson.lens.glyphSize,
    yieldStackStep: viewJson.lens.yieldStackStep,
    rowSpacing: viewJson.lens.rowSpacing,
    // At least one, or a row of glyphs is a row of nothing.
    yieldStackMax: Math.max(1, Math.round(viewJson.lens.yieldStackMax)),
    yieldDiscRadius: viewJson.lens.yieldDiscRadius,
    yieldShadowOffset: viewJson.lens.yieldShadowOffset,
    yieldShadowShade: viewJson.lens.yieldShadowShade,
    numeralSize: viewJson.lens.numeralSize,
    numeralGap: viewJson.lens.numeralGap,
    glyphLift: viewJson.lens.glyphLift,
    resourceIconSize: viewJson.lens.resourceIconSize,
    resourceMarkerLift: viewJson.lens.resourceMarkerLift,
    resourceMarkerOffset: viewJson.lens.resourceMarkerOffset,
    resourceMarkerOffsetX: viewJson.lens.resourceMarkerOffsetX,
    resourceStemRadius: viewJson.lens.resourceStemRadius,
    resourceStemTaper: viewJson.lens.resourceStemTaper,
    resourceStemColor: named(viewJson.lens.resourceStemColor, 'lens.resourceStemColor'),
    settleMarkSize: viewJson.lens.settleMarkSize,
    settleMarkLift: viewJson.lens.settleMarkLift,
    settleMarkOffset: viewJson.lens.settleMarkOffset,
    settleMarkOffsetX: viewJson.lens.settleMarkOffsetX,
    settleStemColor: named(viewJson.lens.settleStemColor, 'lens.settleStemColor'),
    foodColor: parseColor(viewJson.lens.foodColor, 'lens.foodColor'),
    productionColor: parseColor(viewJson.lens.productionColor, 'lens.productionColor'),
    goldColor: parseColor(viewJson.lens.goldColor, 'lens.goldColor'),
    scienceColor: parseColor(viewJson.lens.scienceColor, 'lens.scienceColor'),
    cultureColor: parseColor(viewJson.lens.cultureColor, 'lens.cultureColor'),
    faithColor: parseColor(viewJson.lens.faithColor, 'lens.faithColor'),
    siteRefusedColor: parseColor(viewJson.lens.siteRefusedColor, 'lens.siteRefusedColor'),
    siteRefusedOpacity: viewJson.lens.siteRefusedOpacity,
    siteLuxuryColor: parseColor(viewJson.lens.siteLuxuryColor, 'lens.siteLuxuryColor'),
    siteLuxuryRingOpacity: viewJson.lens.siteLuxuryRingOpacity,
    siteLuxuryRingScale: viewJson.lens.siteLuxuryRingScale,
    siteCoastColor: parseColor(viewJson.lens.siteCoastColor, 'lens.siteCoastColor'),
    siteFreshColor: parseColor(viewJson.lens.siteFreshColor, 'lens.siteFreshColor'),
    siteOpacity: viewJson.lens.siteOpacity,
    siteEstuaryMix: viewJson.lens.siteEstuaryMix,
    siteEstuaryOpacity: viewJson.lens.siteEstuaryOpacity,
    siteEstuaryRingOpacity: viewJson.lens.siteEstuaryRingOpacity,
    discoveryColor: parseColor(viewJson.lens.discoveryColor, 'lens.discoveryColor'),
    discoveryOpacity: viewJson.lens.discoveryOpacity,
    discoveryRingOpacity: viewJson.lens.discoveryRingOpacity,
    campColor: parseColor(viewJson.lens.campColor, 'lens.campColor'),
    campOpacity: viewJson.lens.campOpacity,
    campRingOpacity: viewJson.lens.campRingOpacity,
    siteDryColor: parseColor(viewJson.lens.siteDryColor, 'lens.siteDryColor'),
    siteDryOpacity: viewJson.lens.siteDryOpacity,
    advice: {
      ...viewJson.lens.advice,
      ...Object.fromEntries(ADVICE_COLOR_KEYS.map((key) => [key, parseColor(viewJson.lens.advice[key], `lens.advice.${key}`)])),
    } as unknown as LensAdviceSpec,
    faithOpacity: viewJson.lens.faithOpacity,
    faithMinOpacity: viewJson.lens.faithMinOpacity,
    faithFullPressure: viewJson.lens.faithFullPressure,
    faithSiteRingOpacity: viewJson.lens.faithSiteRingOpacity,
    faithSiteRingScale: viewJson.lens.faithSiteRingScale,
    faithFollowRingOpacity: viewJson.lens.faithFollowRingOpacity,
    faithFollowRingScale: viewJson.lens.faithFollowRingScale,
    faithPressedRingOpacity: viewJson.lens.faithPressedRingOpacity,
    faithPressedRingScale: viewJson.lens.faithPressedRingScale,
  },
  icons: {
    atlasCell: viewJson.icons.atlasCell,
    atlasColumns: viewJson.icons.atlasColumns,
    iconScale: viewJson.icons.iconScale,
    numeralScale: viewJson.icons.numeralScale,
    alphaTest: viewJson.icons.alphaTest,
    paperColor: named(viewJson.icons.paperColor, 'icons.paperColor'),
    inkColor: named(viewJson.icons.inkColor, 'icons.inkColor'),
    yieldInkColor: named(viewJson.icons.yieldInkColor, 'icons.yieldInkColor'),
    marginaliaScale: viewJson.icons.marginaliaScale,
    marginaliaColor: named(viewJson.icons.marginaliaColor, 'icons.marginaliaColor'),
    surveyScale: viewJson.icons.surveyScale,
    settleScale: viewJson.icons.settleScale,
    inscriptionScale: viewJson.icons.inscriptionScale,
    inscriptionTracking: viewJson.icons.inscriptionTracking,
    inscriptionLeading: viewJson.icons.inscriptionLeading,
    inscriptionColor: named(viewJson.icons.inscriptionColor, 'icons.inscriptionColor'),
    inscriptionPad: viewJson.icons.inscriptionPad,
    chargeScale: viewJson.icons.chargeScale,
    medallionRimWidth: viewJson.icons.medallionRimWidth,
    // Clamped to the paper: a gilt line dialled past the disc's own edge would
    // be a ring of nothing, and one dialled negative would be a ring drawn
    // inside out.
    medallionGiltRadius: Math.max(0, Math.min(1, viewJson.icons.medallionGiltRadius)),
    medallionGiltWidth: viewJson.icons.medallionGiltWidth,
    medallionGiltColor: named(viewJson.icons.medallionGiltColor, 'icons.medallionGiltColor'),
    medallionNumeralScale: viewJson.icons.medallionNumeralScale,
    resourceKinds: parseMarkerPaperStyles(viewJson.icons.resourceKinds),
    sitePaper: parseMarkerPaperStyle(viewJson.icons.sitePaper, 'icons.sitePaper'),
  },
  resources: {
    spread: viewJson.resources.spread,
    props: Object.fromEntries(
      Object.entries(viewJson.resources.props).map(([id, spec]) => [
        id,
        { ...spec, color: named(spec.color, `resources.props.${id}.color`) },
      ]),
    ) as ResourcePropTable,
  },
  improvements: {
    lift: viewJson.improvements.lift,
    // **Walked over the improvement table rather than over the JSON's own
    // keys** (batch L8), so a row that stands in for another
    // (`ImprovementDef.countsAs`) wears that row's tuning: the Terraces are the
    // farm's furrows at the farm's size in the farm's timber, and the day
    // somebody retunes a farm the terrace follows instead of drifting. A row
    // with neither knobs of its own nor a row to borrow them from is a boot
    // error, which is what the cast below used to promise as a compile one.
    props: Object.fromEntries(
      IMPROVEMENT_IDS.map((id) => [id, improvementPropSpec(id)]),
    ) as Record<ImprovementId, ImprovementPropSpec>,
  },
  sites: {
    lift: viewJson.sites.lift,
    props: Object.fromEntries(
      Object.entries(viewJson.sites.props).map(([id, spec]) => [
        id,
        { ...spec, color: named(spec.color, `sites.props.${id}.color`) },
      ]),
    ) as Record<SiteKind, ImprovementPropSpec>,
    note: {
      stemColor: named(viewJson.sites.note.stemColor, 'sites.note.stemColor'),
      markSize: viewJson.sites.note.markSize,
    },
  },
  abacus: {
    outline: {
      share: viewJson.abacus.outline.share,
      color: named(viewJson.abacus.outline.color, 'abacus.outline.color'),
    },
    ramps: parseAbacusRamps(viewJson.abacus.ramps),
    frame: {
      ...viewJson.abacus.frame,
      railColor: named(viewJson.abacus.frame.railColor, 'abacus.frame.railColor'),
      stileColor: named(viewJson.abacus.frame.stileColor, 'abacus.frame.stileColor'),
      footColor: named(viewJson.abacus.frame.footColor, 'abacus.frame.footColor'),
      ramp: abacusRamp(viewJson.abacus.frame.ramp, 'abacus.frame.ramp'),
    },
    fittings: {
      ...viewJson.abacus.fittings,
      color: named(viewJson.abacus.fittings.color, 'abacus.fittings.color'),
      ramp: abacusRamp(viewJson.abacus.fittings.ramp, 'abacus.fittings.ramp'),
    },
    inlay: {
      ...viewJson.abacus.inlay,
      color: named(viewJson.abacus.inlay.color, 'abacus.inlay.color'),
      ramp: abacusRamp(viewJson.abacus.inlay.ramp, 'abacus.inlay.ramp'),
    },
    plaque: {
      ...viewJson.abacus.plaque,
      plateColor: named(viewJson.abacus.plaque.plateColor, 'abacus.plaque.plateColor'),
      cutColor: named(viewJson.abacus.plaque.cutColor, 'abacus.plaque.cutColor'),
    },
    rod: {
      ...viewJson.abacus.rod,
      color: named(viewJson.abacus.rod.color, 'abacus.rod.color'),
      ramp: abacusRamp(viewJson.abacus.rod.ramp, 'abacus.rod.ramp'),
    },
    stud: {
      ...viewJson.abacus.stud,
      stoneRamp: abacusRamp(viewJson.abacus.stud.stoneRamp, 'abacus.stud.stoneRamp'),
    },
    bead: {
      ...viewJson.abacus.bead,
      ramp: abacusRamp(viewJson.abacus.bead.ramp, 'abacus.bead.ramp'),
      waitingColor: named(viewJson.abacus.bead.waitingColor, 'abacus.bead.waitingColor'),
      waitingRamp: abacusRamp(viewJson.abacus.bead.waitingRamp, 'abacus.bead.waitingRamp'),
    },
    slide: viewJson.abacus.slide,
    knock: viewJson.abacus.knock,
    motion: viewJson.abacus.motion,
    camera: viewJson.abacus.camera,
    light: viewJson.abacus.light,
    ground: {
      ...viewJson.abacus.ground,
      centerColor: named(viewJson.abacus.ground.centerColor, 'abacus.ground.centerColor'),
      edgeColor: named(viewJson.abacus.ground.edgeColor, 'abacus.ground.edgeColor'),
      shadowColor: named(viewJson.abacus.ground.shadowColor, 'abacus.ground.shadowColor'),
    },
    label: viewJson.abacus.label,
    close: {
      ...viewJson.abacus.close,
      goldenColor: named(viewJson.abacus.close.goldenColor, 'abacus.close.goldenColor'),
      goldenRamp: abacusRamp(viewJson.abacus.close.goldenRamp, 'abacus.close.goldenRamp'),
      glowColor: named(viewJson.abacus.close.glowColor, 'abacus.close.glowColor'),
    },
    families: parseFamilies(viewJson.abacus.families),
  },
  units: {
    outlineWidth: Math.max(0, viewJson.units.outlineWidth),
    hoverOutlineWidth: Math.max(0, viewJson.units.hoverOutlineWidth),
    style: parseUnitStyle(viewJson.units.style),
    // Clamped: an alpha outside [0, 1] is a typo, and both failure modes — no
    // ghost at all, or a solid player-coloured shape printed over the mountain
    // in front of it — read as the renderer being broken rather than as a bad
    // number.
    silhouetteAlpha: Math.max(0, Math.min(1, viewJson.units.silhouetteAlpha)),
    hostileGlow: named(viewJson.units.hostileGlow, 'units.hostileGlow'),
    // Clamped for `pieces.routedWash`' reason exactly: outside [0, 1] is a typo
    // and both failure modes read as the renderer being broken.
    hostileGlowMix: Math.max(0, Math.min(1, viewJson.units.hostileGlowMix)),
    // Clamped like the washes beside it: a peak or a rise outside its range is
    // a typo, and the glow would then overshoot gilt or never rise at all.
    traitGlow: {
      color: parseColor(viewJson.units.traitGlow.color, 'units.traitGlow.color'),
      durationMs: Math.max(0, viewJson.units.traitGlow.durationMs),
      peak: Math.max(0, Math.min(1, viewJson.units.traitGlow.peak)),
      rise: Math.max(0.01, Math.min(0.99, viewJson.units.traitGlow.rise)),
      widenAt: Math.max(0, Math.min(1, viewJson.units.traitGlow.widenAt)),
    },
    sprite: {
      heightInHexWidths: viewJson.units.sprite.heightInHexWidths,
      lift: viewJson.units.sprite.lift,
      keyThreshold: viewJson.units.sprite.keyThreshold,
      keyFeather: viewJson.units.sprite.keyFeather,
      alphaTest: viewJson.units.sprite.alphaTest,
      shadowRadius: viewJson.units.sprite.shadowRadius,
      shadowOpacity: viewJson.units.sprite.shadowOpacity,
      shadowColor: parseColor(viewJson.units.sprite.shadowColor, 'units.sprite.shadowColor'),
      standee: {
        referencePx: viewJson.units.sprite.standee.referencePx,
        borderPx: viewJson.units.sprite.standee.borderPx,
        rimPx: viewJson.units.sprite.standee.rimPx,
        edgeFeatherPx: viewJson.units.sprite.standee.edgeFeatherPx,
        maskAlpha: viewJson.units.sprite.standee.maskAlpha,
        paperColor: parseColor(
          viewJson.units.sprite.standee.paperColor,
          'units.sprite.standee.paperColor',
        ),
        rimColor: parseColor(
          viewJson.units.sprite.standee.rimColor,
          'units.sprite.standee.rimColor',
        ),
        base: viewJson.units.sprite.standee.base,
      },
    },
  },
  // Passed through whole: every one of these is a plain number read by name in
  // `paintedLook.js`, `paintedBoard.js` and `terrainStudy/lighting.js`, and a
  // clamp here would quietly disagree with the sheet a device profile edits.
  painted: viewJson.painted,
  // The visual test version's tunables, passed through whole. See `VisualTestSpec`.
  visualTest: viewJson.visualTest,
};

// --- colour maths ----------------------------------------------------------

/**
 * Mixes a colour toward black (`amount` < 0) or white (`amount` > 0) in plain
 * sRGB. Crude on purpose: a perceptual space would preserve saturation through
 * the mix, and losing a little saturation in the highlights is exactly the
 * chalky, gouache-ish quality this look wants.
 */
export function shade(color: number, amount: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const target = amount >= 0 ? 255 : 0;
  const t = Math.abs(amount);
  const mix = (c: number): number => Math.round(c + (target - c) * t) & 0xff;
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

/**
 * Blends two colours in plain sRGB. `t` 0 is `a`, 1 is `b`.
 *
 * The same crude, deliberately non-perceptual mix `shade` makes, for the same
 * reason: the slight desaturation through the middle of a ramp is the chalky
 * quality this palette wants, not an artefact to correct.
 */
export function mixColor(a: number, b: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const channel = (shift: number): number => {
    const from = (a >> shift) & 0xff;
    const to = (b >> shift) & 0xff;
    return Math.round(from + (to - from) * clamped) & 0xff;
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/**
 * How far apart two inks are to the eye: the WCAG contrast ratio, 1 to 21.
 *
 * Here because a *legibility* question keeps being asked of this palette by
 * hand and then written down as a sentence in a docblock — is a black mark
 * readable on the wild's red disc, does a rim show against the paper it is
 * printed on — and a sentence cannot fail a test. 4.5 is the ordinary threshold
 * for a small mark; the badge's ink clears it against the badge's paper, and
 * `test/render/pieces3d.test.ts` is where that is held rather than trusted.
 *
 * It is not a *distance*: two colours of the same lightness (a red and a green
 * of equal weight) contrast at 1 and are still plainly two colours. Telling two
 * seats apart is a question about hue as much as about weight, so a ratio is
 * the wrong instrument for it and is not spent that way anywhere here.
 */
export function contrastRatio(a: number, b: number): number {
  const luminance = (color: number): number => {
    const channel = (shift: number): number => {
      const value = ((color >> shift) & 0xff) / 255;
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
  };
  const la = luminance(a);
  const lb = luminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Pulls a colour toward its own grey. `amount` 0 = unchanged, 1 = grey. */
function desaturate(color: number, amount: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const grey = 0.299 * r + 0.587 * g + 0.114 * b;
  const mix = (c: number): number => Math.round(c + (grey - c) * amount) & 0xff;
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

/** `desaturate` with the sign flipped, so the UI slider reads "saturation". */
export function saturate(color: number, factor: number): number {
  return desaturate(color, 1 - factor);
}

/**
 * The diorama ink for a player.
 *
 * The simulation's `Player.color` is a CSS string chosen for the *panel* — a
 * bright screen red that would tear a hole in this palette if it were painted
 * onto a game piece. The explicit table maps each known player colour onto the
 * muted body colour that belongs to it; anything unrecognised falls back by
 * index, so a third player is never colourless.
 *
 * The fallback order is **`RULES.game.maxPlayers` long and holds no ground ink**,
 * and both halves are load-bearing rather than tidy. Short, it repeats: past its
 * end two capitals fly the same flag. Sharing an ink with the board, it
 * disappears: the order used to seat the third and fourth players on `pine` and
 * `wheat`, which are literally `featureColor.forest` and `terrainColor.plains` —
 * so on the mapgen page's four-seat map two of the four capitals flew a flag
 * painted the exact colour of the grass under it and read as an empty pole.
 * Nobody had failed to found anything; the flags were camouflage.
 * `test/lookData.test.ts` holds both halves.
 *
 * **A literal `#rrggbb` is taken at its word**, between the two (batch H7,
 * `docs/flags.md` (oooo)). A figure's colours are chosen *for the diorama* —
 * maroon, jade, Tyrian purple, all of them muted the way this palette is muted —
 * and there is no name in `byColor` to map them onto, so without this clause a
 * seat playing Pachacuti would fly the palette ink its *chair* happens to hold
 * and the board would be the one surface in the game disagreeing about what
 * colour that empire is. It changes nothing that shipped before it: the twelve
 * seat inks in `SEATS` either sit in `byColor` (the first two) or *are* the
 * palette hex their fallback slot names, so every one of them resolves to the
 * number it always resolved to — pinned, `test/render/seatInks.test.ts`.
 *
 * The fallback stays last and stays load-bearing: a seat with no honest colour
 * at all still gets one, and it still gets a different one from its neighbour.
 */
export function playerPieceColor(playerColor: string, playerIndex: number): number {
  const lower = playerColor.toLowerCase();
  const explicit = VIEW3D.players.byColor[lower];
  if (explicit !== undefined) return explicit;
  if (/^#[0-9a-f]{6}$/.test(lower)) return Number.parseInt(lower.slice(1), 16);
  const order = VIEW3D.players.fallbackOrder;
  return order[((playerIndex % order.length) + order.length) % order.length]!;
}

/**
 * The prop tuning for a resource, falling back to the `default` row.
 *
 * The one door into `VIEW3D.resources.props`, so that a resource added to
 * `data/resources.json` and nowhere else still gets a size, an ink and a count
 * rather than an `undefined` that reaches three.js as `NaN`. See
 * `ResourcePropTable`.
 */
export function resourcePropSpec(id: ResourceId): ResourcePropSpec {
  return VIEW3D.resources.props[id] ?? VIEW3D.resources.props.default;
}
