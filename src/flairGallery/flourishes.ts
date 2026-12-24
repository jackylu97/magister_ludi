/**
 * Sections 3, 4 and 5: the flourishes alone on a surface, the title page, and
 * the pantheon wheel.
 *
 * Entry VII capped and ratified a list of ornaments — corner star, card-back
 * weave, gilt double-frames, letterspaced inscriptions, the ledger's double
 * rule — and every one of them is a thing you normally see *behind something
 * else*: a star in the gutter of a card full of numbers, a frame round a
 * proclamation you are reading. That is exactly why they need a page. A stall
 * here is one flourish on one otherwise-empty surface, which is the only
 * condition under which "is this too loud" can be answered.
 *
 * The knobs, and what they are allowed to be
 * ------------------------------------------
 * Three flourishes get a slider (the star's size and strength, the inscription
 * tracking, the deal). Each slider writes a **CSS custom property**, and every
 * one of them defaults to the number the game ships — so a page nobody touched
 * is a picture of the product, and a knob is a proposal rather than a preview
 * of something that already changed. `--inscription-tracking` is the game's own
 * lever and is written on this section's root; the star's two are gallery-local
 * (`style.css` beside this file), because the shipping star's size and opacity
 * are constants in `.hud-card::after` and putting a variable there would be
 * changing the game to photograph it.
 */

import { EPIGRAPHS } from '../ui/frontispiece';
import { leaderBannerInk } from '../art/leaderBanners';
import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { leaderFaces } from '../ui/leaderSelect';
import { VIEW3D } from '../render3d/lookData';
import {
  type HealthParts,
  buildGarrisonRow,
  buildHealthBar,
  buildSiegeMark,
  buildUnrestMark,
  cityHealthBar,
  createCityBanners,
  garrisonRow,
  paintGarrisonRow,
  paintHealthBar,
  paintSiegeMark,
  paintUnrestMark,
} from '../ui/cityBanners';
import { CARD_LINE_ACCENT, cardLineMarkUrl } from '../ui/cardLine';
import { printerDeviceMarkUrl } from '../ui/deviceMarks';
import { AXIS_MARK } from '../ui/religionScreen';
import { drawPantheonWheel, pantheonWheelLayout } from '../ui/pantheonWheel';
import { priceNeedText } from '../ui/priceCell';
import { YIELD_GLYPH, setYieldText } from '../ui/yieldMark';
import { Renderer3D } from '../render3d/renderer3d';
import { foundCityAt } from '../sim/cities';
import { cityMaxHp } from '../sim/combat';
import { createGame } from '../sim/game';
import { createMap, getTileAt } from '../sim/map';
import { createUnit, newGame } from '../sim/state';
import { RULES } from '../sim/rulesData';
import { resetVisibility } from '../sim/visibility';
import { type BeliefId, BELIEF_IDS, beliefDef } from '../sim/religionData';
import { type UnitTypeId, unitMaxHp } from '../sim/unitData';
import { block, button, checkbox, controls, element, slider } from './sheet';

/** One stall: a caption, and a surface with a single flourish on it. */
function stall(into: HTMLElement, title: string, extraClass?: string): HTMLElement {
  const cell = element('div', extraClass ? `stall ${extraClass}` : 'stall');
  cell.append(element('p', 'stall-title', title));
  into.append(cell);
  return cell;
}

function stallGrid(into: HTMLElement): HTMLElement {
  const grid = element('div', 'stall-grid');
  into.append(grid);
  return grid;
}

// --- section 3: the flourishes ---------------------------------------------

export function drawFlourishes(into: HTMLElement): void {
  cornerStarStall(into);
  cardBackStall(into);
  giltFrameStall(into);
  pricePlateStall(into);
  cityBannerStall(into);
  siegeMarkStall(into);
  unrestMarkStall(into);
  garrisonRowStall(into);
  bannerAnchorStall(into);
  seatInksStall(into);
  inscriptionStall(into);
  ledgerStall(into);
}

/**
 * **The seats' two inks**: every figure's pair on the three surfaces that carry
 * it (batch H7, `docs/flags.md` (oooo); the palette is `docs/leaders.md`).
 *
 * It earns a stall for a reason none of the others has. A pair is a *relation* —
 * whether a device reads on its field, whether a stitch is visible against its
 * own line, whether a ring of maroon says "mine" at forty pixels — and a running
 * game shows you exactly one seat's pair at a time, on a board, at whatever zoom
 * you happen to be at. Six of them in a row on one ground is the only condition
 * under which "does Al-Ma'mun's black disappear into the ink" can be answered,
 * and it is the question the user's ruling actually asks.
 *
 * Three surfaces a figure, and each is the shipping reading rather than a
 * drawing of one: the **canton** is the landing's own class with the landing's
 * own two properties, the **border** is the line and the stitch at the ratio
 * `data/view3d.json` ships them at, and the **badge** is a disc rimmed in the
 * primary and outlined in the secondary — the piece's own two halves, flattened
 * onto one mark because a piece's sculpt and its outline cannot be two elements.
 *
 * The knobs are the three the ruling asks for, and every one of them opens at
 * the number the game ships (`pieces.badgeScale`, `pieces.badgeRing`,
 * `territory.stitchWidth`) — so an untouched page is a picture of the product
 * and a slider is a proposal, which is this section's bargain throughout.
 */
function seatInksStall(into: HTMLElement): void {
  const root = block(
    into,
    'The seats’ two inks',
    'A figure wears two colours: the **primary** is the field — the territory line, the sculpt of a piece, a banner’s rim, a canton’s ground — and the **secondary** is the device and the trim — the charge on the canton, a piece’s outline, the border’s inner stitch. A plain seat keeps the palette’s ink and takes the board’s own for a trim, which is the outline and the charge the board has always drawn. Nothing here chooses: every pair comes off `data/leaders.json` through `seatInks`, the one door that decides what a seat with no second ink of its own wears.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'six figures, three surfaces each', 'stall-inks');
  const row = element('div', 'seat-inks-grid');

  // The gallery's own display sizes. The *ratios* below are the data's; these
  // two say how big a page an inch of it is drawn at, which is a thing only a
  // specimen page has an opinion about.
  const BADGE_PX = 54;
  const LINE_PX = 92;

  const badgeRatio = VIEW3D.badges.rimWidth / VIEW3D.badges.diameter;
  const lineRatio = VIEW3D.territory.borderWidth;

  const painters: ((scale: number, ring: number, stitch: number) => void)[] = [];

  for (const face of leaderFaces()) {
    const cellRoot = element('div', 'seat-inks-cell');
    const marks = element('div', 'seat-inks-row');

    const canton = element('span', 'leader-canton');
    canton.setAttribute('aria-hidden', 'true');
    canton.style.setProperty(
      '--canton-mark',
      `url("${heraldryMarkDataUri(heraldryFor(0, undefined, face.id), face.colors.secondary)}")`,
    );
    canton.style.setProperty('--canton-field', face.colors.primary);
    canton.style.setProperty('--canton-device', leaderBannerInk(face.id, face.colors.primary, face.colors.secondary));

    const badge = element('span', 'seat-inks-badge');
    const border = element('span', 'seat-inks-border');
    const line = element('span', 'seat-inks-line');
    const stitchBar = element('span', 'seat-inks-stitch');
    border.append(line, stitchBar);

    marks.append(canton, badge, border);
    cellRoot.append(marks);
    cellRoot.append(element('span', 'seat-inks-name', face.name));
    cellRoot.append(
      element('span', 'seat-inks-words', `${face.colorWords[0]} · ${face.colorWords[1]}`),
    );
    row.append(cellRoot);

    painters.push((scale, ring, stitch) => {
      const size = BADGE_PX * scale;
      badge.style.width = `${size}px`;
      badge.style.height = `${size}px`;
      // The rim is `rimWidth` of a `diameter`-wide disc, thickened by the ring
      // dial and grown with the disc — `badgeRimWidth`'s arithmetic, in pixels.
      badge.style.borderWidth = `${size * badgeRatio * ring}px`;
      badge.style.borderColor = face.colors.primary;
      // The outline round the piece the badge names, standing in for a sculpt
      // this page has no room to draw: the seat's trim, a hairline out.
      badge.style.boxShadow = `0 0 0 2px ${face.colors.secondary}`;
      line.style.height = `${LINE_PX * lineRatio}px`;
      line.style.background = face.colors.primary;
      stitchBar.style.height = `${LINE_PX * stitch}px`;
      stitchBar.style.background = face.colors.secondary;
    });
  }

  cell.append(row);

  let scale = VIEW3D.pieces.badgeScale;
  let ring = VIEW3D.pieces.badgeRing;
  let stitch = VIEW3D.territory.stitchWidth;
  const repaint = (): void => {
    for (const paint of painters) paint(scale, ring, stitch);
  };
  repaint();

  const knobs = controls(root);
  slider(knobs, 'badge size', { min: 0.5, max: 3, step: 0.05, value: scale }, (v) => `×${v.toFixed(2)}`, (v) => {
    scale = v;
    repaint();
  });
  slider(knobs, 'badge ring', { min: 0.5, max: 4, step: 0.05, value: ring }, (v) => `×${v.toFixed(2)}`, (v) => {
    ring = v;
    repaint();
  });
  slider(knobs, 'border stitch', { min: 0, max: 0.14, step: 0.005, value: stitch }, (v) => v.toFixed(3), (v) => {
    stitch = v;
    repaint();
  });
}

/**
 * The price plate, in its three states, over a scrap of board.
 *
 * It earns a stall for the reason the corner star does: in the game it is only
 * ever seen *on top of a diorama*, three or four at a time, at 11px, while the
 * player is looking at the ground rather than at the plate. That is precisely
 * the condition under which "is the rim too heavy, is the greyed one still
 * readable, does the coin out-shout its own figure" cannot be answered — so it
 * is here, alone, on a ground the same value the board is.
 *
 * The three plates are the real class wearing the real states. The hovered one
 * carries `.is-hovered`, which exists in `style.css` for exactly this: a copy of
 * the hover rule here would be the one thing this page must never do.
 *
 * The knobs write the plate's own custom properties, so each is a proposal
 * against the shipping number rather than a preview of a change already made —
 * the corner star's bargain, one device over.
 */
function pricePlateStall(into: HTMLElement): void {
  const root = block(
    into,
    'The price plate',
    'What a hex costs, while Buy Tiles mode is up. The city panel’s buy tag laid on the ground: parchment under a hairline ink rim, the coin drawn from `src/art/yieldMarks.ts` rather than typed, the figure in tabular mono. A hex the treasury cannot cover keeps its figure and loses its ink — greyed, never struck, because a line through a price says *withdrawn* when it means *not today* — with what it lacks under it, as the price column says it. A hex refused for anything else shows a dash, its reason said once in the board caption.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'four plates, over ground', 'stall-price');
  const ground = element('div', 'price-ground');

  const states: {
    caption: string;
    price: number;
    barred: boolean;
    hovered: boolean;
    /** The short look's "need N" (batch UX7b). */
    need?: number;
    /** The not-here look: a dash instead of the figure. */
    dash?: boolean;
  }[] = [
    { caption: 'affordable', price: 50, barred: false, hovered: false },
    { caption: 'hovered', price: 75, barred: false, hovered: true },
    { caption: 'short', price: 110, barred: true, hovered: false, need: 31 },
    { caption: 'not here', price: 90, barred: true, hovered: false, dash: true },
  ];
  const plates: HTMLElement[] = [];
  for (const state of states) {
    const slot = element('div', 'price-slot');
    const plate = element('button', 'tile-price');
    plate.type = 'button';
    if (state.barred) {
      plate.classList.add('is-barred');
      plate.disabled = true;
    }
    if (state.hovered) plate.classList.add('is-hovered');
    // The game's own printer, so the coin on this page is the coin on the board.
    setYieldText(plate, state.dash === true ? '—' : `${YIELD_GLYPH.gold} ${state.price}`);
    // And its own words for what is missing, as `tilePriceTags.ts` writes them.
    if (state.need !== undefined) {
      plate.classList.add('is-short');
      plate.append(element('span', 'tile-price-need wanting', priceNeedText(state.need)));
    }
    slot.append(plate, element('span', 'price-caption', state.caption));
    ground.append(slot);
    plates.push(plate);
  }
  cell.append(ground);

  // Written on each plate rather than on the ground under them: the defaults are
  // declared on `.tile-price` itself, so a value inherited from an ancestor
  // would lose to the class every time.
  const dial = (name: string, value: string): void => {
    for (const plate of plates) plate.style.setProperty(name, value);
  };
  const knobs = controls(root);
  slider(knobs, 'size', { min: 8, max: 20, step: 0.5, value: 11 }, (v) => `${v}px`, (v) => {
    dial('--price-size', `${v}px`);
  });
  slider(knobs, 'throw', { min: 0, max: 6, step: 1, value: 2 }, (v) => `${v}px`, (v) => {
    dial('--price-throw', `${v}px`);
  });
}

/**
 * The city banner carrying its hit-point bar, over a scrap of board.
 *
 * It earns a stall for the price plate's reason and one of its own. The plate's:
 * the banner is only ever seen floating over a diorama, several at a time, with
 * the player looking at the ground rather than at the label. Its own: **the bar
 * is absent at full health** (`healthBar`), so the one thing a running game
 * cannot show you is the two states side by side — a town has to be hit for the
 * mark to exist at all, and the state it is most worth judging (a town on the
 * floor, walls down) takes a siege to reach.
 *
 * The town is a real `GameState` — `newGame`, a flat map, `foundCityAt` — for
 * `cityStage.ts`'s reason: `cityMaxHp` is the base plus every wall the town has
 * built, so the palisade knob has to move a real `city.buildings` or the bar
 * here would be measured against a number no town in a game has. The pills wear
 * the shipping classes and the bar is built and painted by the shipping
 * functions; nothing on this page knows what a width means.
 */
function cityBannerStall(into: HTMLElement): void {
  const root = block(
    into,
    'The city banner’s wound',
    'A thin channel on the foot of the banner pill, inside the plate: parchment at a whisper for the channel — the growth ring’s own track, because the pill’s ground is ink — and what is left of the town’s hit points in the alarm ink. Absent at full health, which is the whole design: a full bar on every town is furniture, and the reading wanted is which town is hurt. Walls are not a second segment — a town has one pool and its walls are in it, so a palisade lengthens the bar and “walls down” is the bar on its floor, said in words on the hover.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'whole, and hurt');
  const ground = element('div', 'banner-ground');

  const state = newGame({
    seed: 7,
    sizeName: 'duel',
    players: [{ name: 'Seat 1', color: '#b3402f', isHuman: true }],
  });
  state.map = createMap({ width: 8, height: 6, terrain: 'grassland' });
  state.units.length = 0;
  state.cities.length = 0;
  state.camps.length = 0;
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  // The grids are sized to the map they were made for, and the table above is
  // not that map — `cityStage.ts` does the same, for the same reason.
  resetVisibility(state);
  // Two real towns rather than one: the reference pill has to be a town nobody
  // has touched for the whole length of the page, and the knob below damages
  // the other one.
  const whole = foundCityAt(state, 0, getTileAt(state.map, 1, 1)!);
  const town = foundCityAt(state, 0, getTileAt(state.map, 5, 3)!);

  const pill = (name: string, pop: string, queue: string, caption: string): HealthParts => {
    const slot = element('div', 'banner-slot');
    const banner = element('div', 'city-banner is-mine');
    banner.style.setProperty('--banner-color', '#b3402f');
    const size = element('span', 'city-banner-size');
    size.append(element('span', 'city-banner-pop', pop));
    const bar = buildHealthBar();
    banner.append(
      size,
      element('span', 'city-banner-name', name),
      element('span', 'city-banner-production', queue),
      bar.root,
    );
    slot.append(banner, element('span', 'banner-caption', caption));
    ground.append(slot);
    return bar;
  };

  // The reference: a town nobody has touched, which is the banner that shipped
  // before this pass. Painted through the same function, from the same rule, so
  // "no bar" on this page is the *absence* the game draws and not a pill this
  // stall left a bar off.
  paintHealthBar(pill('Eridu', '4', 'Warrior · 5t', 'whole'), cityHealthBar(whole));
  const hurt = pill('Uruk', '6', 'Palisade · 3t', 'hit points');
  cell.append(ground);

  const repaint = (): void => {
    // Clamped rather than trusted: a hand-set `hp` above the maximum is a state
    // the simulation never reaches (`clampCityHp`), and the knob must not be
    // able to invent one.
    town.hp = Math.min(town.hp, cityMaxHp(town));
    paintHealthBar(hurt, cityHealthBar(town));
  };

  const knobs = controls(root);
  slider(knobs, 'hit points', { min: 1, max: 140, step: 1, value: 62 }, (v) => `${v} hp`, (v) => {
    town.hp = v;
    repaint();
  });
  // The walls knob is the stall's argument about segments: the same hit points
  // read as less of a wound because the town's maximum grew.
  checkbox(knobs, 'palisade', false, (on) => {
    town.buildings = on ? ['palisade'] : [];
    repaint();
  });
}

/**
 * The siege mark on the plate, beside a quiet one.
 *
 * X14's stall (the user, 2026-09-10, `docs/flags.md` (gggg): *"we need an icon
 * for when a city is under siege"*). It earns a stall for the wound's reason and
 * one of its own. The wound's: the plate is only ever seen floating over a
 * diorama at eleven pixels, so "is a thirteen-pixel portcullis legible, or is it
 * a smudge" is a question no full-size drawing of the mark can answer — which is
 * why the knob is its **size** and not its colour.
 *
 * Its own: **the mark is absent unless a ring has closed**, and closing one
 * takes a war. The third pill is the state worth judging hardest — a town both
 * besieged and hurt, where the mark and the bar are the *same ink on one plate*
 * and the question is whether two vermilions shout over each other. If they do,
 * this is where it shows.
 *
 * The town is a real `GameState` for `cityBannerStall`'s reason (`cityMaxHp` is
 * the base plus every wall), and the mark is built and painted by the shipping
 * functions — nothing on this page knows what the portcullis means or when it
 * is drawn.
 */
function siegeMarkStall(into: HTMLElement): void {
  const root = block(
    into,
    'The siege mark',
    'A portcullis beside the town’s name while its ring is closed. The yoke’s means — one drawing masked in one colour, so the mark on the plate and the mark traced into the board’s atlas are the same drawing — in the alarm ink rather than the plate’s own, because a siege is the one emergency this label reports. Two uprights and one crossbar, not the herald’s five: at this size a true lattice closes into a smudge, and the serrated foot is what makes a gate a portcullis. It carries its word on the hover, and the city panel keeps its sentence.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'quiet, cut off, and cut off while hurt');
  const ground = element('div', 'banner-ground');

  const state = newGame({
    seed: 9,
    sizeName: 'duel',
    players: [{ name: 'Seat 1', color: '#b3402f', isHuman: true }],
  });
  state.map = createMap({ width: 8, height: 6, terrain: 'grassland' });
  state.units.length = 0;
  state.cities.length = 0;
  state.camps.length = 0;
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  // The grids are sized to the map they were made for, and the table above is
  // not that map — `cityStage.ts` does the same, for the same reason.
  resetVisibility(state);
  const beaten = foundCityAt(state, 0, getTileAt(state.map, 5, 3)!);
  beaten.hp = Math.max(1, Math.round(cityMaxHp(beaten) / 5));

  const marks: HTMLElement[] = [];
  const pill = (name: string, caption: string, besieged: boolean, hurt: boolean): void => {
    const slot = element('div', 'banner-slot');
    const banner = element('div', 'city-banner is-mine');
    banner.style.setProperty('--banner-color', '#b3402f');
    const size = element('span', 'city-banner-size');
    size.append(element('span', 'city-banner-pop', '5'));
    const mark = buildSiegeMark();
    const bar = buildHealthBar();
    banner.append(
      size,
      element('span', 'city-banner-name', name),
      mark,
      element('span', 'city-banner-production', 'Palisade · 3t'),
      bar.root,
    );
    // The game's own two painters, from the game's own rules: the mark is the
    // presence the banner draws, and the bar is `healthBar`'s absence at full
    // health rather than a bar this stall left off.
    paintSiegeMark(mark, besieged);
    paintHealthBar(bar, hurt ? cityHealthBar(beaten) : null);
    slot.append(banner, element('span', 'banner-caption', caption));
    ground.append(slot);
    marks.push(mark);
  };

  pill('Eridu', 'quiet', false, false);
  pill('Uruk', 'under siege', true, false);
  pill('Lagash', 'besieged · walls down', true, true);
  cell.append(ground);

  const knobs = controls(root);
  // Written on each mark rather than on the ground under them: the default is
  // declared on `.city-banner-siege` itself, so a value inherited from an
  // ancestor would lose to the class every time — the price plate's rule.
  slider(knobs, 'size', { min: 8, max: 22, step: 0.5, value: 13 }, (v) => `${v}px`, (v) => {
    for (const mark of marks) mark.style.setProperty('--siege-size', `${v}px`);
  });
}

/**
 * The unrest mark on the plate (batch WC1, `docs/flags.md` (rrrrrr) part 1:
 * *"an unrest mark on the town's banner"*), beside a quiet one and beside the
 * siege mark.
 *
 * The siege stall's question, one mark over: whether a thirteen-pixel torch is
 * still a torch, or only a smudge, on a plate seen from across the board. The
 * third pill is the one to judge hardest — a town taken by force and then
 * surrounded wears both marks at once, and the two must read as two.
 *
 * Built and painted by the shipping functions, so nothing on this page knows
 * when a town is in unrest.
 */
function unrestMarkStall(into: HTMLElement): void {
  const root = block(
    into,
    'The unrest mark',
    'A torch beside the town’s name while it is in unrest — taken by force and not yet pacified. The yoke’s means again: one drawing masked in one colour, so the mark on the plate and the torch under the board’s banner are the same drawing. It wears the plate’s own ink rather than the siege’s alarm, because unrest is a standing condition, but at full strength rather than the yoke’s whisper, because it is one its owner can do something about.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'quiet, in unrest, and in unrest under siege');
  const ground = element('div', 'banner-ground');
  const marks: HTMLElement[] = [];
  const pill = (name: string, caption: string, unrest: boolean, besieged: boolean): void => {
    const slot = element('div', 'banner-slot');
    const banner = element('div', 'city-banner is-mine');
    banner.style.setProperty('--banner-color', '#b3402f');
    const size = element('span', 'city-banner-size');
    size.append(element('span', 'city-banner-pop', '4'));
    const torch = buildUnrestMark();
    const siege = buildSiegeMark();
    banner.append(
      size,
      element('span', 'city-banner-name', name),
      torch,
      siege,
      element('span', 'city-banner-production', unrest ? 'idle' : 'Granary · 6t'),
    );
    paintUnrestMark(torch, unrest);
    paintSiegeMark(siege, besieged);
    slot.append(banner, element('span', 'banner-caption', caption));
    ground.append(slot);
    marks.push(torch);
  };
  pill('Eridu', 'quiet', false, false);
  pill('Uruk', 'in unrest', true, false);
  pill('Lagash', 'in unrest · under siege', true, true);
  cell.append(ground);

  const knobs = controls(root);
  slider(knobs, 'size', { min: 8, max: 22, step: 0.5, value: 13 }, (v) => `${v}px`, (v) => {
    for (const mark of marks) {
      mark.style.width = `${v}px`;
      mark.style.height = `${v}px`;
    }
  });
}

/**
 * The garrison row over the plate, at four lengths.
 *
 * U8's stall (the user, 2026-09-09, `docs/flags.md` (ooo)): the pieces standing
 * in a town, listed above its banner. It earns a stall for the wound's reason
 * and one of its own. The wound's: the row is only ever seen floating over a
 * diorama with the player looking at the ground, which is exactly the condition
 * under which "is the gap big enough that this reads as standing *at* the town,
 * are six roundels still countable, does the fan crowd the plate" cannot be
 * answered. Its own: **a running game will not hold still at four lengths** —
 * getting ten pieces onto one hex takes a war, and comparing four, six and ten
 * side by side is the only way to judge where the fan should start and where the
 * numeral should take over.
 *
 * The town and the pieces are a real `GameState` — `newGame`, a flat map,
 * `foundCityAt`, `createUnit` — for `cityStage.ts`'s reason: a roundel's mark is
 * `badgeClassFor`'s answer for a real roster row, its rim is that piece's
 * owner's ink, and its bar is measured against `unitMaxHp`. The row is built and
 * painted by the shipping functions; nothing on this page knows what a fan, a
 * ring or a `+N` means.
 */
function garrisonRowStall(into: HTMLElement): void {
  const root = block(
    into,
    'The garrison row',
    'The pieces standing on a town’s hex, listed above its banner: one roundel each, the board’s own mark in the owner’s own ink, resting on the top edge of the plate â a few pixels of overlap â so it reads as standing *in* the town rather than floating over its label. A hurt piece carries the board’s hit bar under its roundel and a whole one carries none. Past four the roundels fan — they overlap rather than widening a row that would outgrow the plate — and past eight the remainder is a numeral. The piece in hand is ringed exactly as the board rings it. A ranked piece wears its rank’s chevrons at the roundel’s corner, as its badge on the board does.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'one, three, six and ten');
  const ground = element('div', 'banner-ground');

  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Seat 1', color: '#b3402f', isHuman: true },
      { name: 'Seat 2', color: '#2f6fb3', isHuman: true },
    ],
  });
  state.map = createMap({ width: 24, height: 10, terrain: 'grassland' });
  state.units.length = 0;
  state.cities.length = 0;
  state.camps.length = 0;
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  // The grids are sized to the map they were made for, and the table above is
  // not that map — `cityStage.ts` does the same, for the same reason.
  resetVisibility(state);

  /** The stack fills in roster order, so ten pieces are ten different marks. */
  const ROSTER: UnitTypeId[] = [
    'warrior',
    'worker',
    'archer',
    'spearman',
    'settler',
    'horseman',
    'scout',
    'catapult',
    'swordsman',
    'chariot',
  ];

  /**
   * One town with `standing` pieces in it, and its row over a pill.
   *
   * `wounded` and `held` name *positions in the stack* rather than states this
   * page paints: the wound is real hit points through `unitMaxHp`, and the
   * selection is the unit id the shipping derivation compares against — so both
   * marks are the game's own, drawn on the page's ground.
   */
  const row = (
    at: number,
    standing: number,
    caption: string,
    wounded: number | null,
    held: number | null,
    /**
     * Experience for the pieces at these places in the stack (batch WC3): the
     * rank chip at the roundel's corner is the shipping row's own, read off the
     * piece's real experience through `rankOf`, so the page only says how much
     * each piece has earned.
     */
    earned: ReadonlyMap<number, number> = new Map(),
  ): void => {
    const town = foundCityAt(state, 0, getTileAt(state.map, at, 4)!);
    let selected: number | null = null;
    for (let i = 0; i < standing; i += 1) {
      const unit = createUnit(state, 0, ROSTER[i % ROSTER.length]!, town.col, town.row);
      if (i === wounded) unit.hp = Math.max(1, Math.round(unitMaxHp(unit) / 3));
      if (i === held) selected = unit.id;
      const experience = earned.get(i);
      if (experience !== undefined) unit.experience = experience;
    }
    const slot = element('div', 'banner-slot garrison-slot');
    const banner = element('div', 'city-banner is-mine');
    banner.style.setProperty('--banner-color', '#b3402f');
    const size = element('span', 'city-banner-size');
    size.append(element('span', 'city-banner-pop', '4'));
    const garrison = buildGarrisonRow();
    banner.append(
      size,
      element('span', 'city-banner-name', town.name),
      element('span', 'city-banner-production', 'Warrior · 5t'),
      garrison,
    );
    paintGarrisonRow(
      garrison,
      garrisonRow(
        state,
        state.units.filter((unit) => unit.col === town.col && unit.row === town.row),
        0,
        selected,
      ),
    );
    slot.append(banner, element('span', 'banner-caption', caption));
    ground.append(slot);
  };

  row(2, 1, 'one', null, null);
  // The warrior a Veteran and the archer Elite: the rank chip at each roundel's
  // corner, at the size the row prints it.
  row(
    7,
    3,
    'three · a Veteran and an Elite',
    null,
    null,
    new Map([
      [0, RULES.combat.ranks.ladder.veteran.experience],
      [2, RULES.combat.ranks.ladder.elite.experience],
    ]),
  );
  row(12, 6, 'six · one hurt', 2, null);
  row(18, 10, 'ten · one in hand', 4, 1);
  cell.append(ground);
}

/**
 * The banner over a real board, with real pieces standing under it.
 *
 * The stall U7 needed and the four passes before it did not have, kept for U8
 * and re-aimed: the ruling is about **what a player sees over the town they are
 * looking at**, and that is a question no pill laid out on a swatch of green can
 * answer. So this one drives the shipping renderer: a real `Game` on a flat
 * table, `Renderer3D` on a canvas of its own, and `createCityBanners` over it
 * through the very `projectCell` the game positions banners with. What is on
 * this canvas is the board.
 *
 * What it is here to show, and what the knobs are for:
 *
 *   the rise      the plate hangs from a world point at the top of the flagpole
 *                 (`BANNER_RISE`). Zoom the board and the arrangement holds,
 *                 which is the property a margin in pixels could never have —
 *                 and is why the one this replaced was wrong.
 *   the row       the pieces standing in the town are listed *above* the plate,
 *                 and the sculpts alone stand on the tile: one icon in one
 *                 place. Take the stack knob up and the row fans, then counts.
 *   the wound     a hurt piece carries its bar under its roundel in the row, and
 *                 a whole one carries none — the board's own rule (`hpBarFill`),
 *                 not this page's. The knob thirds the stack's hit points.
 *   the selection the piece in hand is ringed in the row the way the board rings
 *                 it. The knob takes the first piece of the stack.
 */
function bannerAnchorStall(into: HTMLElement): void {
  const root = block(
    into,
    'The banner over its town',
    'The plate is anchored at a world point at the top of the town’s flagpole and hung from it, and the pieces standing on the hex are listed above it — a roundel each, in the owner’s ink, with the hit bar of a hurt one under its own. The sculpts stay on the tile and their tags do not: one icon in one place. Take the zoom knob to the ends and the arrangement holds, because the plate is a world point through the camera and never a margin in pixels.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'the plate, and what is under it');
  const stage = element('div', 'banner-stage');
  const canvas = element('canvas', 'banner-canvas');
  // The banners are DOM over the canvas, exactly as they are in the game: a
  // layer covering the viewport, pointer-transparent except on the pills.
  const overlay = element('div', 'banner-overlay');
  stage.append(canvas, overlay);
  cell.append(stage);

  const game = createGame({
    seed: 5,
    sizeName: 'duel',
    players: [
      { name: 'Seat 1', color: '#b3402f', isHuman: true },
      { name: 'Seat 2', color: '#2f6fb3', isHuman: true },
    ],
  });
  const state = game.state;
  state.map = createMap({ width: 9, height: 7, terrain: 'grassland' });
  state.units.length = 0;
  state.cities.length = 0;
  state.camps.length = 0;
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  // The grids are sized to the map they were made for, and the table above is
  // not that map — `cityStage.ts` does the same, for the same reason.
  resetVisibility(state);
  const town = foundCityAt(state, 0, getTileAt(state.map, 4, 3)!);

  /** The knobs' whole state: how many pieces are in, hurt, and picked up. */
  let standing = 2;
  let wounded = false;
  let held = false;
  /** The piece the row rings, or nothing — an id, because that is what it names. */
  let selectedId: number | null = null;
  /**
   * The stack, in the order it fills: a soldier, a civilian, a caravan, and then
   * seven more marks, because the row's fan and its numeral are what a stack of
   * ten is here to show.
   */
  const ROSTER: UnitTypeId[] = [
    'warrior',
    'worker',
    'trader',
    'archer',
    'spearman',
    'settler',
    'horseman',
    'scout',
    'catapult',
    'swordsman',
  ];

  const renderer = new Renderer3D(canvas);
  // The local seat's own eyes, which is the gate the banner's `watched` rule
  // reads and the gate this layer draws pieces through.
  renderer.setFogSeat(0);

  const banners = createCityBanners({
    container: overlay,
    renderer,
    getGame: () => game,
    localPlayerId: () => 0,
    // A stall has no city screen to open and no board hover to light, so both
    // seams are stubs — the pill is here to be looked at, not pressed.
    onOpenCity: () => {},
    onOpenTown: () => {},
    openCity: () => null,
    // The ring on the row is the shipping derivation's, so the knob hands it an
    // id and lets it decide what a selected roundel looks like.
    selectedUnitId: () => selectedId,
  });

  const restock = (): void => {
    state.units.length = 0;
    selectedId = null;
    for (let i = 0; i < standing; i += 1) {
      const unit = createUnit(state, 0, ROSTER[i % ROSTER.length]!, town.col, town.row);
      // Thirded through the sim's own maximum: a bar is drawn iff a piece is hurt
      // (`hpBarFill`), and this page must not invent a fraction of its own.
      if (wounded) unit.hp = Math.max(1, Math.round(unitMaxHp(unit) / 3));
      if (held && i === 0) selectedId = unit.id;
    }
    renderer.setGameState(state);
    banners.refresh();
  };

  // One frame-listener slot, and on this page one thing wants the beat.
  renderer.setFrameListener(() => banners.reposition());
  restock();
  // The board's own opening camera, pointed at the town — the same framing a new
  // game boots at, so what this stall shows is the zoom the plate is judged at.
  renderer.focusOpening({ col: town.col, row: town.row });
  // The canvas is sized by CSS inside a grid, so its box can settle *after* the
  // renderer was built — a window listener alone would leave the board at one
  // pixel until somebody dragged the window. An observer on the element itself
  // catches both, and the banners follow because a resize draws a frame.
  new ResizeObserver(() => renderer.resize()).observe(canvas);

  const knobs = controls(root);
  slider(
    knobs,
    'standing here',
    { min: 0, max: 10, step: 1, value: standing },
    (v) => (v === 0 ? 'empty' : `${v} in`),
    (v) => {
      standing = v;
      restock();
    },
  );
  checkbox(knobs, 'hurt', false, (on) => {
    wounded = on;
    restock();
  });
  // The ring in the row, on the first piece of the stack: what a selection looks
  // like over a town is the half of U8 the board itself no longer draws.
  checkbox(knobs, 'first piece in hand', false, (on) => {
    held = on;
    restock();
  });
  // The knob the whole stall is for. `zoomBy` is relative and the board's own,
  // so the slider carries the factor it last applied rather than a frustum of
  // its own — the camera stays the only thing that knows how close it is.
  let zoom = 1;
  slider(
    knobs,
    'zoom',
    { min: 0.5, max: 2.2, step: 0.05, value: zoom },
    (v) => `${v.toFixed(2)}×`,
    (v) => {
      renderer.zoomBy(v / zoom, canvas.clientWidth / 2, canvas.clientHeight / 2);
      zoom = v;
    },
  );
}

/**
 * The corner star, on an otherwise empty panel, with its two constants exposed.
 *
 * The star is the flourish most likely to be wrong, because it is worn by
 * *every* panel-class surface at once: a value that reads as a printer's
 * ornament on one card reads as ten pieces of grit when ten cards are up. The
 * two numbers that decide that are its box and its opacity, so both are knobs
 * and both start where `.hud-card::after` has them.
 */
function cornerStarStall(into: HTMLElement): void {
  const root = block(
    into,
    'The corner star',
    'One 10px star in the padding gutter of every `.hud-card`, at 0.32 opacity, masked in the panel’s own ink. Top-left everywhere: the right-hand corners are where close buttons live, and a printer’s ornament sits at the head of the block it opens.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'a panel, empty', 'stall-star');
  const card = element('div', 'hud-card');
  card.style.minHeight = '96px';
  card.append(element('p', 'eyebrow', 'nothing here'));
  cell.append(card);

  const knobs = controls(root);
  slider(knobs, 'size', { min: 4, max: 28, step: 1, value: 10 }, (v) => `${v}px`, (v) => {
    cell.style.setProperty('--star-size', `${v}px`);
  });
  slider(knobs, 'strength', { min: 0, max: 1, step: 0.01, value: 0.32 }, (v) => v.toFixed(2), (v) => {
    cell.style.setProperty('--star-opacity', String(v));
  });
}

/**
 * A card face-down, and a button that turns it over again.
 *
 * The deal is an *animation*, so the only way to inspect it is to be able to
 * replay it — which is what the button does, by removing and re-adding the
 * class the way `offerCard.ts` does between two offers. Reduced motion is
 * honoured the same way the game honours it: the game does not deal a back at
 * all, so neither does this, and the button says so rather than pretending.
 */
function cardBackStall(into: HTMLElement): void {
  const root = block(
    into,
    'The card back, and the deal',
    'A tarot-faced card comes over on its own beat — a real rotation about the card’s vertical axis, the weave visible until it comes round. Every back is identical: the emblem is the neutral lozenge seal, because a back that told you what it was hiding is not a back.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'one card, dealt', 'stall-deal');

  const options = element('div', 'offer-options');
  options.dataset.face = 'tarot';
  const card = element('button', 'offer-option');
  card.type = 'button';
  card.dataset.line = 'star';
  card.style.setProperty('--line-ink', CARD_LINE_ACCENT.star);
  card.append(element('span', 'offer-ordinal', '1'));
  card.append(element('span', 'offer-payoff', 'permanent · 1 economic'));
  const emblem = element('span', 'offer-emblem');
  emblem.setAttribute('aria-hidden', 'true');
  emblem.style.setProperty('--line-mark', cardLineMarkUrl('star'));
  card.append(emblem);
  card.append(element('span', 'offer-option-title', 'Star Tablets'));
  card.append(element('span', 'offer-note', 'completes Writing'));
  card.append(element('span', 'offer-flavor', 'What the sky was doing the year the river rose.'));
  options.append(card);
  cell.append(options);

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const knobs = controls(root);
  // The stagger is the *hand's* beat — `offerCard.ts` writes `index × 90ms` per
  // card — so a single card shows it as the pause before it turns. Held here
  // rather than read off the element, because the replay clears the property
  // the way the game's own teardown does and would otherwise forget it.
  let stagger = 0;
  const replay = (): void => {
    // Exactly `offerCard.ts`'s own teardown: drop the class, drop the stagger,
    // remove the back — then lay it again. A card re-dealt without the teardown
    // keeps the finished animation and never moves.
    card.classList.remove('is-dealing');
    card.style.removeProperty('--deal-delay');
    for (const old of card.querySelectorAll('.card-back')) old.remove();
    if (reduced) return;
    const back = element('span', 'card-back');
    back.setAttribute('aria-hidden', 'true');
    back.style.setProperty('--card-back-emblem', cardLineMarkUrl('none'));
    card.append(back);
    // A reflow between the removal and the re-add, or the browser coalesces the
    // two class writes and the animation never restarts.
    void card.offsetWidth;
    card.style.setProperty('--deal-delay', `${stagger}ms`);
    card.classList.add('is-dealing');
  };
  button(knobs, 'Deal again', replay);
  slider(knobs, 'stagger', { min: 0, max: 600, step: 10, value: 0 }, (v) => `${v}ms`, (v) => {
    stagger = v;
  });
  if (reduced) {
    knobs.append(
      element('span', 'sheet-figure', 'reduced motion: no back is dealt'),
    );
  }
  replay();
}

/** The gilt double frame, on the three surfaces that are allowed to wear one. */
function giltFrameStall(into: HTMLElement): void {
  const root = block(
    into,
    'The gilt double frame',
    'Two hairline gold rules inside the surface’s own ink border, the gap being the surface showing through. Announcement surfaces only — a game where everything is framed in gold has framed nothing.',
  );
  const grid = stallGrid(root);

  const plain = stall(grid, '.gilt-frame — the class an age plate joins by wearing');
  const plate = element('div', 'hud-card gilt-frame');
  plate.style.minHeight = '104px';
  plate.style.display = 'grid';
  plate.style.placeItems = 'center';
  plate.append(element('p', 'inscription', 'The Age of Omens closes'));
  plain.append(plate);

  const victory = stall(grid, '.turn-splash.is-victory — one step further in');
  const victoryCard = element('div', 'turn-splash is-victory');
  victoryCard.append(document.createTextNode('Uruk '), element('em', undefined, 'ascendant'));
  victory.append(victoryCard);

  const seat = stall(grid, '.turn-splash.is-seat — housekeeping, so one rule, not two');
  const seatCard = element('div', 'turn-splash is-seat');
  seatCard.append(element('span', 'turn-splash-name', 'Akkad'));
  seat.append(seatCard);
}

/**
 * The inscription voice at the three sizes it is set at, with the one lever.
 *
 * `--inscription-tracking` is a real custom property on `:root` in the game, so
 * the slider writes it on this section and everything under it moves together —
 * which is the point of the lever existing at all. The eyebrow family multiplies
 * it by 1.7 on its own, so the third sample moves further than the first two and
 * that relationship is the thing worth watching.
 */
function inscriptionStall(into: HTMLElement): void {
  const root = block(
    into,
    'The inscription',
    'Letterspaced small caps in whatever serif the surface already sets. Nothing is upper-cased in the markup, so a screen reader still reads the words — the capitals are a font feature, which is why the letterforms have to be tracked.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'three sizes, one lever');
  const card = element('div', 'hud-card');
  const stack = element('div', 'stall-inscription');
  stack.append(element('div', 'inscription inscription-screen', 'Orders & Doctrines'));
  stack.append(element('p', 'eyebrow', 'faith gathered'));
  stack.append(element('div', 'inscription inscription-aera', 'Æra II'));
  card.append(stack);
  cell.append(card);

  const rule = stall(grid, '.double-rule — the frontispiece’s closing mark');
  const ruleCard = element('div', 'hud-card');
  ruleCard.append(element('p', 'inscription', 'Magister Ludi'));
  ruleCard.append(element('div', 'double-rule marquee-rule'));
  rule.append(ruleCard);

  const knobs = controls(root);
  slider(
    knobs,
    'tracking',
    { min: 0, max: 0.3, step: 0.005, value: 0.09 },
    (v) => `${v.toFixed(3)}em`,
    (v) => root.style.setProperty('--inscription-tracking', `${v}em`),
  );
}

/**
 * A ledger: signed lines, a rule above the total, and the accountant's double
 * rule under it.
 *
 * The figures are invented, and that is the one place on this page where a
 * specimen is not asked of the game — a real breakdown needs a game, and rule
 * 5's *visual* half is about the ruling and the column rather than about the
 * arithmetic. What is real is every class: `.ledger`, `.ledger-total`, and the
 * mono tabular figures, which is what makes the columns line up at all.
 */
function ledgerStall(into: HTMLElement): void {
  const root = block(
    into,
    'The ledger',
    'Every rule-5 breakdown, set the way an account is set: entries ruled off from one another, figures in a tabular column, and two hairlines under the total — the mark that says “this is a sum, and it is closed”.',
  );
  const grid = stallGrid(root);
  const cell = stall(grid, 'a tile yield, closed');
  const card = element('div', 'hud-card');
  card.append(element('p', 'eyebrow', 'grassland · hills · iron'));
  const list = element('ul', 'ledger');
  for (const [label, figure] of [
    ['Grassland', '+2'],
    ['Hills', '+1'],
    ['Mine', '+2'],
    ['Iron · mine', '+1'],
    ['Pillaged', '−2'],
  ] as const) {
    list.append(ledgerLine(label, figure));
  }
  list.append(ledgerLine('Total', '+4', true));
  card.append(list);
  cell.append(card);
}

function ledgerLine(label: string, figure: string, total = false): HTMLElement {
  const row = element('li', total ? 'ledger-total' : undefined);
  row.style.display = 'flex';
  row.style.justifyContent = 'space-between';
  row.style.gap = '12px';
  if (total) row.style.fontWeight = '700';
  const figureNode = element('span', undefined, figure);
  figureNode.style.fontFamily = 'var(--face-num)';
  figureNode.style.fontVariantNumeric = 'tabular-nums';
  row.append(element('span', undefined, label), figureNode);
  return row;
}

// --- section 4: the frontispiece --------------------------------------------

/**
 * The landing marquee, reproduced from `index.html`'s own markup, with a button
 * that walks the epigraph pool.
 *
 * The game shows one epigraph per visit and there are six, so five of them are
 * effectively invisible: you would have to restart five times to read the pool.
 * That is precisely the sort of thing a gallery is for, and it is why the
 * control here is a *cycle* rather than another random roll — a second roll
 * would show you the same line half the time.
 */
export function drawFrontispiece(into: HTMLElement): void {
  const root = block(
    into,
    'The title page',
    'Engraved caps, a hairline double rule, the printer’s device — an astrolabe, hung by its throne — and an epigraph in the margin. Every word is the one the landing already had; the device and the epigraph are the whole of what was added.',
  );
  const stage = element('div', 'landing-stage frontispiece-stage');
  const marquee = element('div', 'marquee');
  const title = element('h1', 'marquee-title');
  title.append(document.createTextNode('Magister '), element('em', undefined, 'Ludi'));
  marquee.append(title);
  marquee.append(element('p', 'marquee-sub', 'a game of everything mankind has thought'));
  const rule = element('div', 'double-rule marquee-rule');
  rule.setAttribute('aria-hidden', 'true');
  marquee.append(rule);
  const device = element('span', 'marquee-device');
  device.setAttribute('aria-hidden', 'true');
  device.style.setProperty('--device-mark', printerDeviceMarkUrl());
  marquee.append(device);
  const epigraph = element('p', 'marquee-epigraph');
  marquee.append(epigraph);
  marquee.append(element('span', 'marquee-stamp', 'a game for the ages'));
  stage.append(marquee);
  root.append(stage);

  let index = 0;
  const counter = element('span', 'sheet-figure');
  const show = (): void => {
    epigraph.textContent = EPIGRAPHS[index] ?? '';
    counter.textContent = `${index + 1}/${EPIGRAPHS.length}`;
  };
  const knobs = controls(root);
  button(knobs, 'Next epigraph', () => {
    index = (index + 1) % EPIGRAPHS.length;
    show();
  });
  knobs.append(counter);
  show();
}

// --- section 5: the pantheon wheel ------------------------------------------

/**
 * The wheel, with a checkbox per god and a slider for the seat's places.
 *
 * The drawing is `drawPantheonWheel` — the religion screen's own, extracted so
 * that both callers are the same function (see `src/ui/pantheonWheel.ts`). A
 * reproduction would have been the fastest thing to write here and the least
 * useful: the whole question this stall answers is "do the lit and unlit states
 * read against each other", and the answer only counts if the arcs are the arcs
 * the screen draws.
 *
 * The hub's figure is `held/slots`, so the slider is not decoration either: a
 * seat with more places than gods and a seat with none are two different
 * pictures of the same wheel.
 */
export function drawWheel(into: HTMLElement): void {
  const root = block(
    into,
    'The wheel',
    'One house per god, runs of an axis adjacent — the axes have no printed name, and this is where they come back as geometry. Lit means this seat holds that god; the hub counts the places.',
  );
  const layout = element('div', 'wheel-layout');
  const stage = element('div', 'hud-card');
  const toggles = element('div');
  layout.append(stage, toggles);
  root.append(layout);

  const held = new Set<BeliefId>(BELIEF_IDS.slice(0, 3));
  let slots = 4;

  const redraw = (): void => {
    stage.replaceChildren(
      drawPantheonWheel({
        layout: pantheonWheelLayout(BELIEF_IDS),
        held,
        slots,
        glyph: (axis) => AXIS_MARK[axis].glyph,
        tooltip: (id) => beliefDef(id).name,
      }),
    );
  };

  const knobs = controls(toggles);
  slider(knobs, 'places', { min: 0, max: 8, step: 1, value: slots }, (v) => String(v), (v) => {
    slots = v;
    redraw();
  });
  button(knobs, 'None held', () => {
    held.clear();
    for (const box of boxes) box.checked = false;
    redraw();
  });
  button(knobs, 'All held', () => {
    for (const id of BELIEF_IDS) held.add(id);
    for (const box of boxes) box.checked = true;
    redraw();
  });

  const list = element('div', 'wheel-toggles');
  const boxes: HTMLInputElement[] = [];
  for (const id of BELIEF_IDS) {
    boxes.push(
      checkbox(list, `${AXIS_MARK[beliefDef(id).axis].glyph} ${beliefDef(id).name}`, held.has(id), (on) => {
        if (on) held.add(id);
        else held.delete(id);
        redraw();
      }),
    );
  }
  toggles.append(list);
  redraw();
}
