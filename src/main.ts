/**
 * Entry point: shows the landing screen, and on Start creates the game, builds a
 * renderer for it, wires the DOM panel, and hands every pointer and key event to
 * `src/ui/controls.ts`.
 *
 * Deliberately thin — no game logic here, and no input logic either. This file
 * owns the page: which elements exist, which player colours a new game gets,
 * and what the info panel says. Everything else is a call into the simulation or
 * into a renderer.
 *
 * Boot order
 * ----------
 * Nothing exists until the player presses Start. The landing screen is plain
 * markup in `index.html`, so it is on screen with the first paint and costs no
 * script at all; `boot()` — which creates the first `Game`, builds the renderer
 * and wires the whole HUD — runs on that first press and nowhere else. Two
 * things fall out of that order and both are worth the shape:
 *
 *   · there is no game to flash behind the landing, because there is no game.
 *     Nothing has to be hidden, dimmed or timed.
 *   · the sprite pipeline's image load and the 3D board build happen *inside*
 *     the Start press, where a disabled button already explains the wait.
 *
 * Every later Start — the landing comes back when Restart is confirmed — takes
 * the ordinary new-game path instead, the same one the old "New Game" button
 * used, so a restart resets exactly what a new game always did.
 *
 * Which renderer
 * --------------
 * The 3D toon renderer is the game. `?art=sprites` and `?art=flat` still bring
 * up the two 2D pipelines exactly as they behaved before, because being able to
 * put the old view beside the new one is worth keeping and because a frozen
 * pipeline that nobody can run is a pipeline nobody will notice breaking. They
 * are frozen, though: new visual work happens in `src/render3d/` only.
 *
 * The three renderers differ in what they need before they can draw — the sprite
 * artist has to await an image set, the other two need nothing — so the choice
 * is made once, up front, and everything after it talks to a `MapView`.
 */

import './style.css';
import './ui/draftTable.css';
import './field.css';
import './ui/boardControls.css';
import './ui/objectHover.css';
import './ui/ivoryControls.css';
import { campAt, seatSeesEveryCamp } from './sim/camps';
import { getMapSize } from './sim/mapgen';
import { NEW_WORLD } from './sim/mapgenData';
import { type Game, dispatch } from './sim/game';
import type { Command, CommandResult } from './sim/commands';
import { answerAudience, answerPactAudience, botSeatsToDrive, driveBots } from './ai/driver';
import { valueContext } from './ai/bot';
import { counterRefusal, counterTerms } from './ai/diplomacy';
import type { BotDecision } from './ai/decision';
import { PERSONA_IDS, personaLabel } from './ai/stepper';
import {
  type CensusRecord,
  type GameConfig,
  type GameState,
  type Player,
  type Unit,
  foundedReligion,
  hasEndedTurn,
  playerById,
  realPlayers,
} from './sim/state';
import type { Tile } from './sim/map';
import { isExploredBy, isVisibleTo } from './sim/visibility';
import { unitHp, unitMaxHp } from './sim/unitData';
import { unitTitle } from './ui/unitTraits';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from './sim/resourceEffects';
import { heraldryFor, heraldryMarkDataUri } from './art/heraldryMarks';
import { playerPieceColor } from './render3d/lookData';
import type { Renderer3D } from './render3d/renderer3d';
import type { PaintedBuildReport } from './render3d/paintedBoardAsync.js';
import { probeGraphics } from './render3d/canvasSetup';
import {
  type TileOwnerLine,
  describeImprovement,
  describeOccupant,
  describeOwner,
  describeTile,
  describeWater,
  foundingCostRow,
  siteReasons,
  resourceRequirementNode,
  resourceRowNode,
  tileYieldContributions,
  tileYieldLineNodes,
  tileYieldNodes,
  tileYieldPreview,
} from './ui/tileReadout';
import { type Advice, adviceForWork, mountAdvicePanel, mountLensLegend } from './ui/advicePanel';
import { explainDiscoveryOffer } from './sim/discoveries';
import { unitAwaitsOrders, unitsOnTile } from './sim/units';
import {
  type LoadResult,
  AUTOSAVE_SLOT,
  QUICKSAVE_SLOT,
  createAutosaver,
  exportFilename,
  makeSavePayload,
  namedSlotId,
  otherBuildSaves,
  otherBuildSavesNotice,
  readSlot,
  resumeSeat,
  writeSave,
} from './ui/saves';
// `newGame` and a save's log walk, off the main thread. See its docblock for
// why a deterministic simulation is allowed to cross a worker seam at all.
import { createGameAsync, loadSlotAsync, warmGameWorker } from './ui/gameLoader';
import { createBotPreparationScheduler } from './ui/botPreparationScheduler';
import { createBotTwin } from './ui/botTwin';
import { createLoadingSheet } from './ui/loadingSheet';
import { openingFocus } from './ui/openingFocus';
import {
  createSavesPanel,
  downloadJson,
  openSaveStorage,
  titleWorlds,
  relativeWhen,
} from './ui/savesPanel';
/* The landing's three steps (batch L7, docs/flags.md (yyyy)). The step logic
   and every word it prints are `landingFlow.ts`; what is here is the wiring. */

import {
  type LandingFlow,
  createLandingFlow,
  dealsNewSeed,
  fillCrumb,
  worldLine,
} from './ui/landingFlow';
import {
  type SeedStamp,
  createSeedStamp,
  createSizeSheets,
  drawPennants,
  parseSeed,
  seatsLine,
  sizeWord,
  worldWindowNode,
} from './ui/worldStep';
import { type AbacusRow, type AbacusScreen, createAbacusScreen } from './ui/abacusScreen';
import { defaultWagerSetup } from './sim/wagerMilestoneData';
import { createWorkBulletin } from './ui/workBulletin';
import { renderGreatWorkPanel } from './ui/greatWorkPanel';
import { isGoldenBead } from './ui/beadMarks';
import { type VictoryScreen, createVictoryScreen, wonByOpus } from './ui/victoryScreen';
import { type ChronicleScreen, createChronicleScreen } from './ui/chronicleScreen';
import { type AgePlate, agePlateReading, createAgePlate } from './ui/agePlate';
import { type WonderPlate, type WonderPlateReading, createWonderPlate, wonderPlateReading } from './ui/wonderPlate';
import { type OpusClose, createOpusClose, opusCloseReading } from './ui/opusClose';
import {
  type BeadModal,
  type BeadNews,
  beadRodsFor,
  createBeadModal,
} from './ui/beadModal';
import type { TechAge } from './sim/techData';
import { makeCitizenLabels } from './ui/citizenYields';
import { type CityBanners, createCityBanners } from './ui/cityBanners';
import { type CityPanel, createCityPanel } from './ui/cityPanel';
import {
  COMPARISON_LINE,
  cityPhaseLine,
  createGameControls,
  showsSeatStrip,
  statecraftPause,
  type GameControls,
  type NoticeKind,
  type StatecraftPause,
  wantsNativeContextMenu,
} from './ui/controls';
import { type DamageNumbers, createDamageNumbers } from './ui/damageNumbers';
import { installFlourishMarks } from './ui/deviceMarks';
import { dressFrontispiece } from './ui/frontispiece';
import { dressTitlePainting } from './ui/titlePainting';
import {
  type NotificationAction,
  type NotificationLog,
  type NotificationEntry,
  createNotificationLog,
} from './ui/notifications';
import { type NotificationsPanel, createNotificationsPanel } from './ui/notificationsPanel';
import { createPopover } from './ui/popover';
import { type Surface, type SurfaceKind, createScreenRegistry } from './ui/screenRegistry';
import { type EmpireDrawer, type GatedDoor, createEmpireDrawer, doorGate } from './ui/empireDrawer';
import { type CommissionRail, createCommissionRail } from './ui/commissionRail';
import { commissionCounters } from './ui/commissionGoal';
import { mountPayoutDemo } from './ui/payoutDemo';
import { type PayoutNews, createPayoutNews } from './ui/payoutNews';
import { type ToastStack, createToastStack } from './ui/toasts';
import { type StatecraftScreen, createStatecraftScreen } from './ui/statecraftScreen';
import { type InPlayScreen, createInPlayScreen, inPlayDoorCount } from './ui/inPlayScreen';
import { type InPlayEntry, createInPlayArrivals, inPlayCount, inPlayLayout } from './ui/inPlayPieces';
import { ARRIVAL_FLIGHT_MS, flyToDoor, topFormNode } from './ui/inPlayForms';
import { wantsMotion } from './ui/motion';
import { type DiplomacyScreen, type EnvoyAnswer, createDiplomacyScreen } from './ui/diplomacyScreen';
import { type WarDispatch, createWarDispatch } from './ui/warDispatch';
import { createDiplomacyOffers } from './ui/diplomacyOffers';
import { type ReligionScreen, createReligionScreen } from './ui/religionScreen';
import { type TechTree, createTechTree } from './ui/techTree';
import { readSuggestionsOn, techSuggestions, townSuggestions, writeSuggestionsOn } from './ui/suggestions';
import { type SuggestionRanker, createSuggestionRanker } from './ui/suggestionRanker';
import type { ActionPreviewCell } from './ui/actionPreview';
import { type MapPlates, type TilePriceTags, createMapPlates, createTilePriceTags } from './ui/tilePriceTags';
import { faithPlates } from './ui/faithPlates';
import { type CivYieldStrip, createCivYieldStrip, shownAge } from './ui/topBar';
import { type CardImpactSubject, type CardImpactSheet, cardImpactSheet, explainCardImpact } from './sim/cardImpact';
import { stampIsEmpty, stampReading } from './ui/cardStamp';
import { type Offer, type OfferCard, type OfferOption, createOfferCard } from './ui/offerCard';
import { type TriumphModal, createTriumphModal } from './ui/triumphModal';
import { type Rect as TutorialRect } from './ui/tutorial';
import { createFirstGameGuide, showRuinsIntro } from './ui/firstGame';
import { lesson } from './ui/encounterLessons';
import { createPamphletOverlay, shouldShowPamphlet } from './ui/pamphlet';
import { readMeter } from './sim/readings';
import { type ConfirmCard, type ConfirmRequest, createConfirmCard } from './ui/confirmCard';
import { type MissionChooser, createMissionChooser } from './ui/missionChooser';
import { type PactCard, createPactCard } from './ui/pactCard';
import { type TownSheet, createTownSheet, declareTownConfirm } from './ui/townSheet';
import { triumphDef } from './sim/triumphData';
import type { TriumphAward } from './sim/triumphs';
import { beliefCardType, beliefOfferEyebrow } from './ui/religionScreen';
import { beliefDef } from './sim/religionData';
import {
  type RerollKind,
  type RerollCurrency,
  goldMayRedraw,
  explainRerollCost,
  rerollDoorOpen,
  rerollError,
  rerollKindFor,
} from './sim/religion';
import { personOf } from './sim/greatPeople';
import { greatPersonDef } from './sim/greatPeopleData';
import { FAMILY_EMBLEM, TIER_ACCENT, TIER_NAME } from './ui/greatPersonFace';
import { type ReliquaryScreen, createReliquaryScreen } from './ui/reliquaryScreen';
import { type LedgerScreen, createLedgerScreen } from './ui/ledgerScreen';
import {
  type GreatPersonCeremony,
  createGreatPersonCeremony,
} from './ui/greatPersonCeremony';
import { type CaptureSheet, createCaptureSheet } from './ui/captureSheet';
import { CARD_LINE_NAME, cardLineMarkUrl, lineOf } from './ui/cardLine';
import {
  type OfferKind,
  chairLayoutUnder,
  describeCard,
  deckUpgradeOf,
  cardPicksPerHand,
  deckUpgradePrice,
  draftCostAfterReform,
  explainOfferSize,
  nextDraftCost,
  nextTierOf,
  reformError,
  slotTypesOf,
  stripRefs,
} from './sim/statecraft';
import { adoptionWords, councilChange } from './ui/chairs';
import {
  type Band,
  doctrineDef,
  governmentDef,
  governmentsAtTier,
  orderDef,
} from './sim/statecraftData';
import { BAND_NUMERAL, doctrineFaceOf, orderPayoff, reformNote } from './ui/deckBadges';
import { offerBackNode } from './ui/cardDeal';
import {
  draftFace, orderPrint, governmentHand, governmentPrint, doctrinePrint, recruitmentPrint, discoveryPrint, beliefPrint,
} from './ui/draftFaces';
import { discoveryKindDef } from './sim/discoveryData';
import { scalerFace } from './ui/scalerValue';
import { createTurnSplash, techSplashReading } from './ui/turnSplash';
import { charterOfferParts } from './ui/charterTech';
// A type only: the Compendium's code is imported on first open (see below).
import type { Compendium } from './ui/compendium';
import { type LazyOverlay, lazyOverlay, whenIdle } from './ui/lazyScreen';
import { setKeywordOpener } from './ui/keywords';
import { mountKeywordCards } from './ui/keywordCards';
import { createStaleDeployNotice } from './ui/staleDeploy';
import { type TradeScreen, createTradeScreen } from './ui/tradeScreen';
import { type WagerOffer, createWagerOffer } from './ui/wagerOffer';
import { type LeaderSheet, createLeaderSheet } from './ui/leaderSheet';
import { seatLeaders } from './ui/leaderSelect';
import { type LeaderStep, createLeaderStep } from './ui/leaderStep';
import { type CensusSheet, createCensusSheet } from './ui/censusSheet';
import { censusBlocker } from './sim/census';
import { milestonePickNeeded } from './sim/wagerMilestones';
import { type UnitPanel, createUnitPanel, disbandPrompt } from './ui/unitPanel';
import { YIELD_GLYPH, figure as countFigure } from './ui/figures';
import type { HoverInfo, LensMode, MapView } from './ui/mapView';
import { createInfoCard } from './ui/infoCard';
import {
  DEFAULT_SEATS,
  LEADER_PERSONA,
  DEFAULT_SIZE,
  MAX_SEATS,
  MIN_SEATS,
  clampSeats,
  rosterFor,
  seatsAskPersona,
} from './ui/gameSetup';
import { isLeaderId, leaderDef, seatName, seatPeople } from './sim/leaderData';
import { faithHoverCard, faithHoverReading } from './ui/faithHover';
import { type WonderCompletion, cityAt } from './sim/cities';
import type { TurnBlocker } from './ui/turnBlockers';
import {
  type EndTurnList,
  type WaitingItem,
  type WaitingRow,
  END_TURN_LABELS,
  PAUSE_LABELS,
  createEndTurnList,
  waitingRows,
} from './ui/endTurnList';
import { bindScreenHotkeys } from './ui/screenHotkeys';
import { requireElement } from './ui/dom';
import { BUILD_STAMP, saveVersionLine } from './ui/buildStamp';
import {
  type TierChooser,
  createTierChooser,
  drawTierRules,
  tierConfig,
  tierLine,
  tierName,
  tierOf,
} from './ui/difficultyTier';
import { createErrorLog } from './ui/errorLog';
import { type ProblemReportSheet, createProblemReportSheet, reportMoment } from './ui/problemReport';

/**
 * The page's last uncaught errors, for a problem report. Armed here, with the
 * stale-deploy watch below, so an error thrown during the boot is kept too. It
 * listens to two window events and never wraps `console` (`createErrorLog`).
 */
const errorLog = createErrorLog(window);

/**
 * The stale-deploy watch, armed **before anything else in this module runs**.
 *
 * A deploy that lands while a tab is open leaves every hashed chunk under
 * `/assets/` replaced, and the first dynamic `import()` the old page reaches for
 * rejects into silence (see `staleDeploy.ts`). Armed here, at the top of the
 * entry module, so it covers the boot as well as the game: a chunk that fails
 * while the landing screen is still up is exactly the case a listener installed
 * inside `beginGame` would miss.
 */
createStaleDeployNotice();

const seedInput = requireElement<HTMLInputElement>('seed');
/* The Seats stepper. The `<output>` is the value *and* the figure on the screen
   — one element, so `currentConfig` and the tests read one place (batch L4). */
const seatsValue = requireElement<HTMLOutputElement>('seats');
const seatsFewerButton = requireElement<HTMLButtonElement>('seats-fewer');
const seatsMoreButton = requireElement<HTMLButtonElement>('seats-more');
const personaSelect = requireElement<HTMLSelectElement>('bot-persona');
const personaRow = requireElement<HTMLElement>('persona-row');
const hotSeatToggle = requireElement<HTMLInputElement>('hot-seat');
// The small playtest set of cards (`GameConfig.smallDecks`). On by default while the set is being playtested.
const smallDecksToggle = requireElement<HTMLInputElement>('small-decks-toggle');
const endTurnButton = requireElement<HTMLButtonElement>('end-turn');
const endTurnLabelEl = requireElement<HTMLElement>('end-turn-label');

/** The landing screen. See the boot-order note in the module docblock. */
const landingEl = requireElement<HTMLElement>('landing');
const landingForm = requireElement<HTMLFormElement>('landing-setup');
const landingErrorEl = requireElement<HTMLElement>('landing-error');
/** The title page's two dressed elements — the device and the epigraph. */
const frontispieceEls = {
  device: document.getElementById('landing-device'),
  epigraph: document.getElementById('landing-epigraph'),
};
/* The title screen's painting and its seam (frame a8 of the Quiet Table
   boards). Once, at boot: the picture does not change between showings. */
dressTitlePainting({
  root: landingEl,
  head: requireElement('title-head'),
  seam: requireElement('title-seam'),
});

/**
 * The corner star, handed to the stylesheet.
 *
 * Once, at boot, and before anything is painted. Every panel-class surface in
 * the game wears the star through a pseudo-element (art pass A1), and a
 * pseudo-element cannot be reached by script — so the picture goes onto the
 * root as a custom property and the stylesheet masks with it. See
 * `installFlourishMarks`.
 */
installFlourishMarks(document.documentElement);

/**
 * The right button belongs to the game, and this is the one place that is said.
 *
 * Installed **at the document** rather than on the viewport, which is what
 * shipped and what leaked: right-drag pans with the pointer captured by the
 * viewport, but `contextmenu` is a mouse event and is hit-tested normally, so
 * every pan that ended with the cursor over a banner, a price tag, a toast, a
 * popover or the unit sheet fired the browser's menu on a surface that had
 * never heard of the rule. The condition is a fact about the *page* — is a
 * board on screen at all — so it is enforced where the page is known, and
 * `landingEl.hidden` is already the single answer to that (see `showLanding`).
 *
 * Two exemptions, and only two. The **landing** keeps the whole native menu: it
 * is a form, not a board, and a player pasting a seed should be able to paste a
 * seed. Over a live game, `wantsNativeContextMenu` keeps it for a text field
 * and nothing else — the save-name box is the one that matters today.
 *
 * Capture phase, so a surface that stops propagation on its own listeners
 * cannot accidentally opt itself back into a browser menu.
 */
document.addEventListener(
  'contextmenu',
  (event) => {
    if (!landingEl.hidden) return;
    if (wantsNativeContextMenu(event.target as HTMLElement | null)) return;
    event.preventDefault();
  },
  true,
);
const startButton = requireElement<HTMLButtonElement>('start-game');
/**
 * **The leader step** (R3 of the new game mock-ups, 2026-12-02), built once at
 * module scope beside the form, because it holds the same kind of thing: an
 * answer the player gives before a game exists.
 *
 * Random deals off the seed on the world step, read when it deals, so it deals
 * this world's leader. Begin's own label follows the pick, so the button says
 * who it begins as. Enter in the list begins the game, through Begin itself.
 */
const leaderSelect: LeaderStep = createLeaderStep({
  list: requireElement<HTMLElement>('landing-leaders'),
  detail: requireElement<HTMLElement>('landing-detail'),
  seed: () => parseSeed(seedInput.value),
  onPick: (chosen) => setStartLabel(chosen),
  onBegin: () => startButton.click(),
});

/** Begin's label: "Begin", or who it begins as. */
function setStartLabel(chosen: string): void {
  startButton.textContent = isLeaderId(chosen)
    ? `Begin as ${leaderDef(chosen).name}`
    : 'Begin';
}
const restartButton = requireElement<HTMLButtonElement>('restart');
const restartConfirmEl = requireElement<HTMLElement>('restart-confirm');
const restartYesButton = requireElement<HTMLButtonElement>('restart-yes');
const restartNoButton = requireElement<HTMLButtonElement>('restart-no');
const statusEl = requireElement<HTMLElement>('status');
/* The HUD's seat chips. Distinct from `seatsValue` above, which is the
   landing's seat-count stepper — they shared an id until 2026-08-24, and
   `getElementById` gave both of these the landing's control. */
const seatsEl = requireElement<HTMLElement>('seat-strip');
const civYieldsEl = requireElement<HTMLElement>('civ-yields');
/* Renown and beads, at the end of the bar's left group. `topBar.ts` builds
   them into this container (batch SS2b; they were on the Standings tab). */
const topbarBanksEl = requireElement<HTMLElement>('topbar-banks');
/* The two meter cards, hung under the left end of the bar. The meters chip that
   opens them is built by `topBar.ts` inside #civ-yields, so the triggers are its
   to make and the panels are the page's. */
const happinessPopoverEl = requireElement<HTMLElement>('happiness-popover');
const happinessBodyEl = requireElement<HTMLElement>('happiness-body');
const authorityPopoverEl = requireElement<HTMLElement>('authority-popover');
const authorityBodyEl = requireElement<HTMLElement>('authority-body');
const viewportEl = requireElement<HTMLDivElement>('viewport');
const bootEl = requireElement<HTMLElement>('boot');
const bannersEl = requireElement<HTMLElement>('banners');
const cityPanelEl = requireElement<HTMLElement>('city-panel');
const unitPanelEl = requireElement<HTMLElement>('unit-panel');
const turnSplashEl = requireElement<HTMLElement>('turn-splash');
/* The offer card's shell. Its contents are built by `ui/offerCard.ts` on each
   show — see that file for why this is the one blocking surface here. */
const offerOverlayEl = requireElement<HTMLElement>('offer-overlay');
/* The Triumph sheet's shell — `ui/triumphModal.ts` builds its contents on each
   show. Milder than the offer above it: news with one affirmative button. */
const triumphOverlayEl = requireElement<HTMLElement>('triumph-overlay');
/* The bead sheet's shell — `ui/beadModal.ts` builds its contents on each show.
   The Triumph sheet's twin one system over, and it wears that sheet's own
   overlay class for exactly that reason. */
const beadOverlayEl = requireElement<HTMLElement>('bead-overlay');
/* The confirm card's shell — `ui/confirmCard.ts` builds its contents on each
   ask. The smallest of the three modal shapes: one question, two answers. */
const confirmOverlayEl = requireElement<HTMLElement>('confirm-overlay');
/* The list of towns for a mission (`ui/missionChooser.ts`), on the same frame. */
const missionOverlayEl = requireElement<HTMLElement>('mission-overlay');
/* The sheet of an independent town (`ui/townSheet.ts`). */
const pactOverlayEl = requireElement<HTMLElement>('pact-overlay');
const townOverlayEl = requireElement<HTMLElement>('town-overlay');
/* The way back to an offer put away behind View map. Pinned in the End Turn
   corner because that button stops on the very same offer — see `index.html`. */
const offerReturnEl = requireElement<HTMLButtonElement>('offer-return');

/** The HUD's surfaces; see the layout comment in `index.html`. */
const menuButton = requireElement<HTMLButtonElement>('menu-button');
const menuPopoverEl = requireElement<HTMLElement>('menu-popover');
const menuExtrasEl = requireElement<HTMLElement>('menu-extras');
const helpButton = requireElement<HTMLButtonElement>('help-button');
const helpOverlayEl = requireElement<HTMLElement>('help-overlay');
const lensButton = requireElement<HTMLButtonElement>('lens-button');
const lensPopoverEl = requireElement<HTMLElement>('lens-popover');
const lensOptionsEl = requireElement<HTMLElement>('lens-options');
const lensTogglesEl = requireElement<HTMLElement>('lens-toggles');
const lensCurrentEl = requireElement<HTMLElement>('lens-current');
const lensYieldsFlagEl = requireElement<HTMLElement>('lens-yields-flag');
/* The corner panel, top-left (batch SS2b; see `src/ui/empireDrawer.ts`): one
   card with a banner and two line buttons, four marks, and the open part's
   rows. Static markup that module fills. */
const empireCornerEl = requireElement<HTMLElement>('empire-corner');
const empirePanelEl = requireElement<HTMLButtonElement>('empire-panel');
const empireDrawerEl = requireElement<HTMLElement>('empire-drawer');
/* The four marks: each is its sheet's one door, so each sheet takes it as its
   trigger (`modalShell.ts`). The bar's tabs left in batch SS2b. */
const quickDiplomacyButton = requireElement<HTMLButtonElement>('quick-diplomacy');
const quickRoutesButton = requireElement<HTMLButtonElement>('quick-routes');
const quickFaithButton = requireElement<HTMLButtonElement>('quick-faith');
const quickStandingsButton = requireElement<HTMLButtonElement>('quick-standings');
/* The panel's research line: one button that opens the star chart. It keeps
   the old research card's id, so it is handed to `createTechTree`, whose
   `renderStatus` writes the technology's name and the figures on it. */
const researchSection = requireElement<HTMLButtonElement>('hud-research');
/* The panel's "Next draft" line: Statecraft's one door, and its trigger. */
const draftLineButton = requireElement<HTMLButtonElement>('drawer-culture');
const techCurrentEl = requireElement<HTMLElement>('tech-current');
const researchFiguresEl = requireElement<HTMLElement>('research-figures');
const techOverlayEl = requireElement<HTMLElement>('tech-overlay');
const techChartEl = requireElement<HTMLElement>('tech-chart');
/* The Abacus's door: a button in the standings sheet's header, which is the
   Abacus screen's trigger now that the bar has no Abacus button (batch UX1).
   The canvas is not here — `abacusScreen.ts` builds one into the stage on the
   first open. */
const victoryAbacusButton = requireElement<HTMLButtonElement>('victory-abacus');
/* Statecraft's overlay and the body its contents are built into on each open.
   There is no bar button: the screen is opened from the empire drawer's culture
   section, the ☰ menu, the End Turn blocker, and `C`. */
const statecraftOverlayEl = requireElement<HTMLElement>('statecraft-overlay');
const statecraftBodyEl = requireElement<HTMLElement>('statecraft-body');
const inPlayOverlayEl = requireElement<HTMLElement>('inplay-overlay');
const inPlayBodyEl = requireElement<HTMLElement>('inplay-body');
/* Religion's overlay and body — Statecraft's sibling sheet, opened from the
   empire drawer's Faith row, by the End Turn blocker, and by `H`. */
const religionOverlayEl = requireElement<HTMLElement>('religion-overlay');
const religionBodyEl = requireElement<HTMLElement>('religion-body');
/* Trade's overlay and body — Religion's sibling sheet, opened from the corner
   panel's Routes mark, from `E`, from a routed caravan's sheet, and from a city
   panel's Routes row. */
const tradeOverlayEl = requireElement<HTMLElement>('trade-overlay');
const tradeBodyEl = requireElement<HTMLElement>('trade-body');
/* The wager offer: raised when an age deals its wagers, by the End Turn
   blocker, and from the Abacus page until the seat has claimed. */
const wagerOverlayEl = requireElement<HTMLElement>('wager-overlay');
const wagerBodyEl = requireElement<HTMLElement>('wager-body');
/* The census scroll: raised by the End Turn blocker on the turn after a
   census is taken, and by nothing else (`docs/wager.md` §10). The sheet builds
   the scroll inside the overlay. */
const censusOverlayEl = requireElement<HTMLElement>('census-overlay');
/* The leader's sheet (batch L2b, re-aimed in L6b): the record of what your civ
   does, behind the empire drawer's Leader row and `L`. Its draft retired with
   the deck. */
const leaderOverlayEl = requireElement<HTMLElement>('leader-overlay');
const leaderBodyEl = requireElement<HTMLElement>('leader-body');
const diplomacyOverlayEl = requireElement<HTMLElement>('diplomacy-overlay');
const diplomacyBodyEl = requireElement<HTMLElement>('diplomacy-body');
/* The Compendium: its row in the ☰ menu (the bar's ▤ button went in batch
   UX1), the overlay, and the body the same module the standalone
   `compendium.html` page mounts is rendered into. It is the one screen with no
   game behind it — see `src/ui/compendium.ts` — so it belongs to the page
   rather than to a game and reads nothing about a seat. */
const menuCompendiumButton = requireElement<HTMLButtonElement>('menu-compendium');
const compendiumOverlayEl = requireElement<HTMLElement>('compendium-overlay');
const compendiumBodyEl = requireElement<HTMLElement>('compendium-body');
const abacusOverlayEl = requireElement<HTMLElement>('abacus-overlay');
const abacusStageEl = requireElement<HTMLElement>('abacus-stage');
const abacusBodyEl = requireElement<HTMLElement>('abacus-body');
const abacusVeilEl = requireElement<HTMLElement>('abacus-veil');
/* The Reliquary sheet and the ceremony's own bare overlay — the second is built
   whole by its module (`greatPersonCeremony.ts`), the triumph sheet's shape. */
const reliquaryOverlayEl = requireElement<HTMLElement>('reliquary-overlay');
const reliquaryBodyEl = requireElement<HTMLElement>('reliquary-body');
/* The Ledger sheet — the eighth of the family (`ledgerScreen.ts`). */
const ledgerOverlayEl = requireElement<HTMLElement>('ledger-overlay');
const ledgerBodyEl = requireElement<HTMLElement>('ledger-body');
/* The capture sheet — the ninth of the family (`captureSheet.ts`), and the one
   nothing on the bar opens: a conquest raises it. */
const captureOverlayEl = requireElement<HTMLElement>('capture-overlay');
const captureBodyEl = requireElement<HTMLElement>('capture-body');
const captureCloseEl = requireElement<HTMLElement>('capture-close');
const ceremonyOverlayEl = requireElement<HTMLElement>('ceremony-overlay');
/* The age plate (batch SS7): news raised when the world's age turns over. */
const agePlateOverlayEl = requireElement<HTMLElement>('age-plate-overlay');
const wonderPlateOverlayEl = requireElement<HTMLElement>('wonder-plate-overlay');
/* The Opus close (batch SS7): news raised when the Magnum Opus is finished. */
const opusCloseOverlayEl = requireElement<HTMLElement>('opus-close-overlay');
/* The standings — the victory sheet and the score (`victoryScreen.ts`, item
   (uuuuu)), the fifteenth of the family. Raised by a decided game and opened
   from the corner panel's Standings mark or `S` on any other turn. */
const victoryOverlayEl = requireElement<HTMLElement>('victory-overlay');
const victoryBodyEl = requireElement<HTMLElement>('victory-body');
/* The Chronicle: the game's figures turn by turn (`chronicleScreen.ts`).
   Offered once a game has ended, from the Standings and from the game menu,
   whose row is shown only then. */
const chronicleOverlayEl = requireElement<HTMLElement>('chronicle-overlay');
const chronicleBodyEl = requireElement<HTMLElement>('chronicle-body');
const menuChronicleRow = requireElement<HTMLElement>('menu-chronicle-row');
const menuChronicleButton = requireElement<HTMLButtonElement>('menu-chronicle');
/**
 * Saving and loading: the title screen's Continue and its shelf of recent
 * worlds, the ☰ menu's four verbs, and the load list that all of them open. See
 * `src/ui/saves.ts` for what a save *is* and `src/ui/savesPanel.ts` for the list
 * and the shelf's own reading; what is here is the wiring.
 */
const continueButton = requireElement<HTMLButtonElement>('continue-game');
const continueLabelEl = requireElement<HTMLElement>('continue-label');
const landingLoadButton = requireElement<HTMLButtonElement>('landing-load');
const shelfEl = requireElement<HTMLElement>('landing-shelf');
const shelfEmptyEl = requireElement<HTMLElement>('landing-shelf-empty');
const shelfOtherBuildEl = requireElement<HTMLElement>('landing-other-build');
/* The landing's three steps (batch L7): two of the title screen's buttons,
   the world step's switch, its summary and the four ways between steps. */
const newGameButton = requireElement<HTMLButtonElement>('landing-new');
const compendiumMenuButton = requireElement<HTMLButtonElement>('landing-compendium');
const crumbWorldEl = requireElement<HTMLElement>('landing-crumb-world');
const crumbCivEl = requireElement<HTMLElement>('landing-crumb-civ');
const modeSingleButton = requireElement<HTMLButtonElement>('mode-single');
const modeHotSeatButton = requireElement<HTMLButtonElement>('mode-hotseat');
/* The world chosen on step one, repeated beside Begin on step two. */
const worldLineEl = requireElement<HTMLElement>('landing-world-line');
/* The seats' pennants and the line under them ("You and five rivals"). */
const seatPennantsEl = requireElement<HTMLElement>('seat-pennants');
const seatsLineEl = requireElement<HTMLElement>('seats-line');
const backToTitleButton = requireElement<HTMLButtonElement>('landing-back-title');
const backToWorldButton = requireElement<HTMLButtonElement>('landing-back-world');
const toCivButton = requireElement<HTMLButtonElement>('landing-to-civ');
const menuSaveButton = requireElement<HTMLButtonElement>('menu-save');
const menuSaveAsButton = requireElement<HTMLButtonElement>('menu-save-as');
const menuLoadButton = requireElement<HTMLButtonElement>('menu-load');
const menuExportButton = requireElement<HTMLButtonElement>('menu-export');
const menuTutorialButton = requireElement<HTMLButtonElement>('menu-tutorial');
const tutorialToggle = requireElement<HTMLInputElement>('tutorial-toggle');
const suggestionsToggle = requireElement<HTMLInputElement>('suggestions-toggle');
const menuSuggestionsToggle = requireElement<HTMLInputElement>('menu-suggestions');
const saveAsForm = requireElement<HTMLFormElement>('save-as');
const saveAsNameInput = requireElement<HTMLInputElement>('save-as-name');
const saveAsGoButton = requireElement<HTMLButtonElement>('save-as-go');
const saveAsCancelButton = requireElement<HTMLButtonElement>('save-as-cancel');
const menuSaveNoteEl = requireElement<HTMLElement>('menu-save-note');
/* Report a problem (`src/ui/problemReport.ts`): the menu's row and its sheet. */
const menuReportButton = requireElement<HTMLButtonElement>('menu-report');
const reportOverlayEl = requireElement<HTMLElement>('report-overlay');
const reportBodyEl = requireElement<HTMLElement>('report-body');
/* The build stamp, under the map and the seed: two short rows, so neither
   wraps in the menu's width. It never changes on this page. */
requireElement<HTMLElement>('info-build').textContent = BUILD_STAMP.commit;
requireElement<HTMLElement>('info-save-version').textContent = saveVersionLine();

/* The notification channel's two surfaces: the toast stack under the bar, and
   the chronicle behind the ❧ button. See `src/ui/notifications.ts` for what is
   in them and why it is view state. */
const toastsEl = requireElement<HTMLElement>('toasts');
const logButton = requireElement<HTMLButtonElement>('log-button');
const logPopoverEl = requireElement<HTMLElement>('log-popover');
const logListEl = requireElement<HTMLElement>('log-list');
const logBadgeEl = requireElement<HTMLElement>('log-badge');

const contextEl = requireElement<HTMLElement>('hud-context');
const contextNoticeEl = requireElement<HTMLElement>('context-notice');
const combatForecastEl = requireElement<HTMLElement>('combat-forecast');

const infoMap = requireElement<HTMLElement>('info-map');
const infoSeed = requireElement<HTMLElement>('info-seed');
const infoTier = requireElement<HTMLElement>('info-tier');
const infoTierRules = requireElement<HTMLElement>('info-tier-rules');
const infoTerrain = requireElement<HTMLElement>('info-terrain');
const infoFeature = requireElement<HTMLElement>('info-feature');
const infoWater = requireElement<HTMLElement>('info-water');
const infoOwner = requireElement<HTMLElement>('info-owner');
const infoFounding = requireElement<HTMLElement>('info-founding');
const infoSite = requireElement<HTMLElement>('info-site');
const infoYields = requireElement<HTMLElement>('info-yields');
const infoResource = requireElement<HTMLElement>('info-resource');
const infoImprovement = requireElement<HTMLElement>('info-improvement');
const infoOccupant = requireElement<HTMLElement>('info-occupant');
const infoUnit = requireElement<HTMLElement>('info-unit');

/**
 * **The map sizes as sheets drawn to scale** (`worldStep.ts`). The control is
 * the one place the size lives; `currentConfig` reads `sizeSheets.value`. It
 * opens on `DEFAULT_SIZE`, the map the seat count was chosen against.
 */
const sizeSheets = createSizeSheets({
  container: requireElement<HTMLElement>('size-sheets'),
  value: DEFAULT_SIZE,
  onChange: () => refreshSummary(),
});

/**
 * **The seed's stamp** (`worldStep.ts`): New seed, Copy and Paste a seed. The
 * field `#seed` still holds the seed, and `currentConfig` reads it. A new seed
 * is dealt each time the player enters the world step from the title (see the
 * walk's `onStep` below).
 */
const seedStamp: SeedStamp = createSeedStamp({
  input: seedInput,
  stamp: requireElement<HTMLElement>('seed-stamp'),
  newSeedButton: requireElement<HTMLButtonElement>('random-seed'),
  copyButton: requireElement<HTMLButtonElement>('seed-copy'),
  pasteButton: requireElement<HTMLButtonElement>('seed-paste'),
  problem: requireElement<HTMLElement>('seed-problem'),
  onChange: () => refreshSummary(),
});

/* The world step's picture window: the world painting, or the engraved
   stand-in until the painting exists. Once, at boot. */
requireElement<HTMLElement>('world-window').replaceChildren(worldWindowNode());

/**
 * The seats a new game can be dealt into. Turns are simultaneous, so these are
 * chairs at one table rather than a rotation: the game plays the local seat, and
 * the others are driven by a bot, by the seat chips, or — in time — by a remote
 * peer.
 *
 * The roster itself, the two ends of the count and the arithmetic that turns one
 * into the other live in `src/ui/gameSetup.ts`, which is a leaf with no DOM in it
 * and therefore the half a test can hold. What stays here is the control: two
 * buttons, a figure between them, and what moving it does to the rest of the
 * card.
 *
 * The count is read back off the `<output>` rather than kept in a variable
 * beside it, so there is one answer to "how many seats" and not two — the same
 * bargain the seed field and the size picker make.
 */
function seatCount(): number {
  return clampSeats(Number(seatsValue.value));
}

/**
 * The difficulty tier chooser. It is built further down, after the save
 * storage it remembers its tier in. The summary line is first written before
 * that (`setSeatCount` below), so the holder starts empty and reads as tier 0.
 */
let tierChooser: TierChooser | null = null;

/** Winds the stepper to a count, and tells the rest of the card about it. */
function setSeatCount(seats: number): void {
  const count = clampSeats(seats);
  seatsValue.value = String(count);
  seatsValue.setAttribute('aria-valuenow', String(count));
  seatsValue.setAttribute('aria-valuetext', count === 1 ? '1 seat' : `${count} seats`);
  seatsFewerButton.disabled = count <= MIN_SEATS;
  seatsMoreButton.disabled = count >= MAX_SEATS;
  drawPennants(seatPennantsEl, count, MAX_SEATS);
  seatsLineEl.textContent = seatsLine(count);
  refreshPersonaRow();
  // The strip under the card is a reading of the card, so it is re-read wherever
  // the card is written (batch L7).
  refreshSummary();
}

seatsValue.setAttribute('aria-valuemin', String(MIN_SEATS));
seatsValue.setAttribute('aria-valuemax', String(MAX_SEATS));
seatsFewerButton.addEventListener('click', () => setSeatCount(seatCount() - 1));
seatsMoreButton.addEventListener('click', () => setSeatCount(seatCount() + 1));

/**
 * The arrow keys on the figure itself.
 *
 * A spinbutton that only answers to its two buttons is a spinbutton a keyboard
 * cannot reach, and the value element is the focusable half — so up/right wind
 * it on, down/left back, and Home/End go to the two ends. `preventDefault`
 * because the page under the landing scrolls on those keys.
 */
seatsValue.addEventListener('keydown', (event) => {
  const step =
    event.key === 'ArrowUp' || event.key === 'ArrowRight'
      ? 1
      : event.key === 'ArrowDown' || event.key === 'ArrowLeft'
        ? -1
        : 0;
  if (step !== 0) {
    event.preventDefault();
    setSeatCount(seatCount() + step);
    return;
  }
  if (event.key === 'Home') {
    event.preventDefault();
    setSeatCount(MIN_SEATS);
  } else if (event.key === 'End') {
    event.preventDefault();
    setSeatCount(MAX_SEATS);
  }
});

/**
 * **How the seat nobody is sitting in plays.**
 *
 * The names come off `data/ai.json`'s own persona sheet (through `stepper.ts`,
 * which is the module this file already speaks to about bots), so a fifth
 * persona appears in the dropdown the day it appears in the data and no string
 * is spelled twice.
 *
 * It is `PlayerSpec.persona`, which is **config**: it rides into the save with
 * the roster, so a game reloaded a year from now is played by the opponent it
 * was started against. Balanced is written as *no key at all*, so the default
 * game's config is byte-identical to one from before personas existed — the
 * same bargain `charge` makes.
 */
personaSelect.add(new Option("Leader’s preference", LEADER_PERSONA));
for (const id of PERSONA_IDS) {
  const option = document.createElement('option');
  option.value = id;
  option.textContent = personaLabel(id);
  personaSelect.append(option);
}
personaSelect.value = LEADER_PERSONA;

/**
 * What moving the Seats stepper does to the rest of the card.
 *
 * One answer, and it is `seatsAskPersona`'s business rather than this function's:
 * the Opponent row is only a question where there is one opponent to ask about.
 * A larger table deals its rivals their own postures (`rivalPersona`), so the
 * row would be asking about five seats and answering for none.
 *
 * The Size picker is left alone. It opens on `DEFAULT_SIZE` — the map the seat
 * count was chosen against — and winding the stepper does not move it: a default
 * the player has already overruled is not a default worth re-asserting.
 */
function refreshPersonaRow(): void {
  personaRow.hidden = !seatsAskPersona(seatCount());
}
setSeatCount(DEFAULT_SEATS);

// --- the HUD's transient cards ---------------------------------------------

/**
 * **The screen registry** (`src/ui/screenRegistry.ts`, batch UX2): every card,
 * screen and piece of news this page can show, registered once (the list is
 * further down, after the Compendium, once every holder exists), and the one
 * rule for what closes when something opens. Each surface's open hook says
 * `screens.opening(name)` and the registry does the closing; nothing in this
 * file keeps a list of what to close.
 */
const screens = createScreenRegistry();

/**
 * The three transient cards. Only one card is ever open: each tells the
 * registry it is opening, which closes the others. Escape reaches them through
 * `controls`, which owns the key and the order it backs things out in.
 *
 * They are built here, before any game exists, because they are properties of
 * the *page*: the help sheet reads the same with no game behind it, and the menu
 * has to be able to send the player back to the landing screen.
 */
const menu = createPopover({
  panel: menuPopoverEl,
  trigger: menuButton,
  closeButton: requireElement('menu-close'),
  onOpen: () => {
    screens.opening('menu');
    // A card that opens showing "Restart?" is a card that will eventually be
    // answered by accident. The save row is reset for the same reason, plus one
    // of its own: its message line reports a moment, and the moment has passed.
    setRestartConfirm(false);
    resetSaveMenu();
    // The Chronicle's row is offered only once the game has ended.
    menuChronicleRow.hidden = !(chronicle?.offered ?? false);
  },
});
const help = createPopover({
  panel: helpOverlayEl,
  trigger: helpButton,
  closeButton: requireElement('help-close'),
  onOpen: () => screens.opening('help'),
});
const lens = createPopover({
  panel: lensPopoverEl,
  trigger: lensButton,
  closeButton: requireElement('lens-close'),
  onOpen: () => screens.opening('lens'),
});

// --- saving and loading -----------------------------------------------------

/**
 * The save shelf, opened once for the life of the page. See `openSaveStorage`:
 * a browser that will not persist anything gets a shelf that lasts for the tab
 * rather than a feature that is missing.
 */
const saveStorage = openSaveStorage();

// Setup and the board share one guide. The renderer fills these hooks on boot.
let tutorialBoardAnchor: ((what: string) => TutorialRect | null) | null = null;

/**
 * Whether a tutorial note must wait behind one of the turn's big pages
 * (2026-11-18, `docs/flags.md`, "Age turn-over: landed fix and three
 * follow-ups", item 1). A holder `boot` fills for `tutorialBoardAnchor`'s
 * reason: the sheets, the queue and the controls are `boot`'s. Before a game
 * exists nothing waits.
 */
let tutorialWaits: () => boolean = () => false;

let tutorialBoard: Parameters<typeof createFirstGameGuide>[0]['board'] = () => null;
let tutorialReturnChart: TechTree | null = null;
const tutorial = createFirstGameGuide({
  storage: saveStorage,
  board: () => tutorialBoard(),
  openEntry: id => {
    // Opening the book replaces the chart. Keep the player's place when
    // following the tutorial link, without changing ordinary book navigation.
    tutorialReturnChart = techTree?.isOpen ? techTree : null;
    compendium.open(id);
  },
  boardAnchor: (what) => tutorialBoardAnchor?.(what) ?? null,
  waitFor: () => tutorialWaits(),
});

// The checkbox reads the remembered answer on first paint, and writes it back
// on every change. `enabled` is the whole of the state — there is no second flag
// for "has been shown", which is what `TutorialProgress` is.
tutorialToggle.checked = tutorial.enabled();
tutorialToggle.addEventListener('change', () => tutorial.setEnabled(tutorialToggle.checked));

/**
 * **The suggestions switch** (`src/ui/suggestions.ts`): on for a browser that
 * has never been here, remembered in `localStorage` through the save shelf's
 * handle (as the guide's is), and never in a save. Two checkboxes show it, the
 * landing's and the ☰ menu's, and a change to either repaints the chart and
 * the open town (`repaintSuggestions`, which `boot` fills).
 */
let suggestionsOn = readSuggestionsOn(saveStorage);
let repaintSuggestions: () => void = () => {};
/** The bots' ranking for the suggestions, read in a worker. One per game; `boot` makes it. */
let suggestionRanker: SuggestionRanker | null = null;
function setSuggestionsOn(on: boolean): void {
  suggestionsOn = on;
  writeSuggestionsOn(saveStorage, on);
  suggestionsToggle.checked = on;
  menuSuggestionsToggle.checked = on;
  repaintSuggestions();
}
suggestionsToggle.checked = suggestionsOn;
menuSuggestionsToggle.checked = suggestionsOn;
suggestionsToggle.addEventListener('change', () => setSuggestionsOn(suggestionsToggle.checked));
menuSuggestionsToggle.addEventListener('change', () => setSuggestionsOn(menuSuggestionsToggle.checked));

/**
 * The difficulty tier chooser on the world step (`src/ui/difficultyTier.ts`).
 *
 * It uses the save storage handle, as the tutorial does, to remember the tier
 * this browser used last. Restart and "Back to the title" show the landing
 * again without rebuilding it, so the chooser keeps its tier as the seed and
 * the size keep theirs.
 */
tierChooser = createTierChooser({
  root: requireElement<HTMLElement>('tier-control'),
  storage: saveStorage,
  onChange: () => refreshSummary(),
});
refreshSummary();

/**
 * The pamphlet (`src/ui/pamphlet.ts`), the guide's front matter: a five-minute
 * read shown once, before the tutorial's first step. Built at module level for
 * the tutorial's own reason — it shares the same shelf and the same landing —
 * and its overlay is only ever constructed the first time it actually shows.
 */
const pamphlet = createPamphletOverlay({ storage: saveStorage, root: document.body });

/**
 * A brand-new game's opening: the pamphlet first, then the tutorial.
 *
 * The one place the order lives. A browser that has read the pamphlet (or has
 * the guide switched off) goes straight to `tutorial.begin()` — which itself
 * draws nothing when the guide is off — so a returning player sees neither,
 * and dismissing the pamphlet is what raises the tutorial's first card.
 */
function beginOpening(): void {
  const board = tutorialBoard();
  if (board && realPlayers(board.state).filter(p=>p.isHuman).length === 1 && shouldShowPamphlet(pamphlet.seen(), tutorial.enabled())) {
    pamphlet.show(() => tutorial.begin(), tutorial.mode() === 'civ');
    return;
  }
  tutorial.begin();
}

/**
 * Hides the ☰ menu's Save As field and its last message.
 *
 * Called whenever the menu opens, for the reason the Restart confirm is reset
 * there: a card that opens showing a half-typed name, or "Saved at turn 12" from
 * ten minutes ago, is a card saying something that is no longer true.
 */
function resetSaveMenu(): void {
  saveAsForm.hidden = true;
  menuSaveNoteEl.hidden = true;
  menuSaveNoteEl.textContent = '';
  menuSaveNoteEl.classList.remove('is-error');
  saveAsGoButton.textContent = 'Save';
  pendingOverwrite = null;
}

/**
 * The slot a second press of Save As would overwrite, or `null`.
 *
 * The overwrite confirm, without a second surface to put it on: the first
 * submit for a name already on the shelf says so and arms this, and the next
 * submit of the *same* name goes through. Any other name disarms it, so the
 * confirm can never be spent on a save the player did not mean.
 */
let pendingOverwrite: string | null = null;

/**
 * The name the next quick save and the next export wear. It follows whatever
 * the player last called this game, so exporting after a Save As gets the file
 * they just named rather than a house default.
 */
let currentSaveName = 'Magister Ludi';

/**
 * The loading sheet. Built at module scope with the load list, and for a
 * stronger version of its reason: it is up *while* `boot` runs, so a disposer
 * swept at the top of `boot` would pull it down in the middle of the load it is
 * reporting. It belongs to the page, like the Compendium, and is never disposed.
 */
const loading = createLoadingSheet({
  overlay: requireElement('loading-overlay'),
  body: requireElement('loading-body'),
  heads: {
    loading: requireElement('loading-head-wait'),
    refused: requireElement('loading-head-refused'),
  },
  // A refusal dismissed puts the player back on the title, and Continue is the
  // control that is there whenever there was a save to refuse. Hidden — a first
  // visit with nothing to resume — it is not somewhere to put the keyboard.
  returnFocus: () => (continueButton.hidden ? null : continueButton),
});

/**
 * The load list. Built at module scope, with the other cards, because the
 * landing needs it before any game exists — Load is one of the two things a
 * player can do on a cold page.
 */
const savesPanel = createSavesPanel({
  overlay: requireElement('saves-overlay'),
  list: requireElement('saves-list'),
  closeButton: requireElement('saves-close'),
  importButton: requireElement('saves-import'),
  fileInput: requireElement<HTMLInputElement>('saves-file'),
  emptyNote: requireElement('saves-empty'),
  otherBuildNote: requireElement('saves-other-build'),
  errorEl: requireElement('saves-error'),
  storage: saveStorage,
  // Only once a game is up *and* on screen: with the landing showing, the game
  // behind it has already been walked away from (Restart), so there is nothing
  // left to ask about.
  abandonsGame: () => takeOverGame !== null && landingEl.hidden,
  onLoad: (loaded) => void beginGame(loaded),
  // The panel replays before it asks its question, so the long half of a load
  // picked here happens on its watch. One sheet across both halves.
  loading: {
    begin: () => loading.begin('save'),
    replayed: replayProgress,
    finish: () => loading.finish(),
  },
});

/**
 * The tech screen, once `boot` has built it.
 *
 * A holder rather than a constant because it and `controls` each need the
 * other: the screen sends commands for the seat `controls` is playing, and `T`
 * arrives through `controls`. One of the two has to be reachable late, and a
 * screen that does not exist yet is the harmless half — there is nothing to
 * open before the game is up.
 */
let techTree: TechTree | null = null;

/**
 * The Abacus, once `boot` has built it. A holder for the same reason the star
 * chart is one: `A` arrives through `controls`, and the screen reads the roster
 * `controls` is seated at.
 */
let abacus: AbacusScreen | null = null;

/**
 * The sheet that says the race is over. A holder for the Abacus's reason
 * exactly: it is built inside `boot`, and everything above it that has to close
 * a screen reaches it through here.
 */
let victory: VictoryScreen | null = null;
/* The Chronicle, built in `boot` beside the Standings, which opens it. */
let chronicle: ChronicleScreen | null = null;
/* Declared before `controls` for `techTree`'s reason exactly: the controls reach
   it (the End Turn blocker steers here), and it reaches the controls. */
let statecraft: StatecraftScreen | null = null;
/** In play (stage 3 of the Council and In play board): everything in force, read only. */
let inPlay: InPlayScreen | null = null;
/**
 * What arrived in In play since the seat last looked (frames A2 and A3). A
 * fact about what the page has shown, not about the game: emptied with the
 * news when the game goes away (`clearBeadNews`).
 */
const inPlayArrivals = createInPlayArrivals();
/**
 * What the arrival's flight holds back from the door while it flies (frame
 * A2): the count goes up and the dot shows when the piece lands.
 */
let inPlayFlights = 0;
/**
 * What must unbind before another boot replaces these screen instances.
 * Restart and load go through `adoptGame`, which reuses them: those journeys
 * close screens without disposing their listeners. Disposing on the way to
 * the landing left the reused Statecraft screen without either close handler.
 */
const gameDisposers: Array<() => void> = [];
function disposeGameScreens(): void {
  for (const dispose of gameDisposers.splice(0).reverse()) {
    try {
      dispose();
    } catch (error) {
      console.error('Could not release a game control.', error);
    }
  }
  techTree = statecraft = inPlay = religion = trade = null;
  wagerSheet = censusSheet = abacus = reliquary = null;
  ledger = capture = ceremony = meterCards = empireDrawer = null;
  commissionRail = diplomacy = diplomacyOffers = warDispatch = null;
  leaderSheet = victory = chronicle = offerCardHolder = triumphSheet = beadSheet = null;
  agePlate = wonderPlate = opusClose = endTurnList = problemReport = null;
  notifications = toasts = tutorialBoardAnchor = null;
  tutorialWaits = () => false;
  tutorialBoard = () => null;
  pumpNews = () => {};
  graphicsResetting = false;
  graphicsFallbackNotice = null;
  notificationLog.clear();
  clearBeadNews();
  pamphlet.cancel();
  tutorial.close();
}
let religion: ReligionScreen | null = null;
/* Trade's screen, built in `boot` for `religion`'s reason: it asks whose seat
   this is, and the screen registry's list is written before there is one. */
let trade: TradeScreen | null = null;
/* The wager offer (`wagerOffer.ts`). The holder keeps the old sheet's name,
   which the registers and the news queue know it by. */
let wagerSheet: WagerOffer | null = null;
/* The census sheet, built in `boot` for `wagerSheet`'s reason exactly. */
let censusSheet: CensusSheet | null = null;
/* The leader's sheet, built in `boot` for `wagerSheet`'s reason exactly: it asks
   whose seat this is (batch L2b). */
let leaderSheet: LeaderSheet | null = null;
/* Diplomacy's screen, built in `boot` for `trade`'s reason exactly. */
let diplomacy: DiplomacyScreen | null = null;
/* The problem report, built in `boot` for `trade`'s reason: it reads the game
   and the seat, and the screen registry's list is written before either. */
let problemReport: ProblemReportSheet | null = null;
let warDispatch: WarDispatch | null = null;
let diplomacyOffers: ReturnType<typeof createDiplomacyOffers> | null = null;

/**
 * **The reasons an envoy gives**, off the decision it made: the labels of the
 * candidate the bot actually chose.
 *
 * A `BotDecision` carries every candidate it weighed, and the spectate feed
 * wants all of them; a player standing at the table wants the one that
 * happened, in the bot's own words. Nothing is rewritten here — the labels are
 * the arithmetic (`decision.ts`), which is why the sheet can print them and be
 * sure they are true.
 */
function chosenReasons(decision: BotDecision): string[] {
  const chosen = decision.candidates.find((candidate) => candidate.chosen);
  if (!chosen) return [];
  return chosen.terms.map((term) => term.label);
}
/* The Reliquary and the spend ceremony, held here for `religion`'s reason: both
   are built in `boot` off a seat, and the screen registry's list and
   `showLanding` are written before there is one. The ceremony is not a screen
   the player opens — it is raised by a command — but a card left rising over a
   game the player has walked away from is exactly what the registry's sweep
   exists to prevent. */
let reliquary: ReliquaryScreen | null = null;
let ceremony: GreatPersonCeremony | null = null;
/* The capture sheet, held here for the ceremony's reason exactly: it is raised
   by a conquest rather than opened, and a sheet left standing over a game the
   player has walked away from is what the two sweeps exist to prevent. */
let capture: CaptureSheet | null = null;
/* The Ledger, held here for the Reliquary's reason exactly. */
let ledger: LedgerScreen | null = null;

/**
 * The top bar's meter chips, once `boot` has built them. A holder for the same
 * reason the star chart is one: the cards belong to a strip that needs a game to
 * read, and the screen registry's list is written before there is one.
 */
let meterCards: CivYieldStrip | null = null;

/**
 * The empire panel and its drawer (batch UX3), once `boot` has built them. A
 * holder for `meterCards`' own reason: the panel reads a game, `updatePanel` is
 * declared before there is one, and the screen registry's list is written
 * before there is one too.
 */
let empireDrawer: EmpireDrawer | null = null;

/**
 * The commission chips (batch C), under the empire panel. A holder for
 * `empireDrawer`'s reason: it reads a game, and `updatePanel` is declared
 * before there is one. `createCommissionRail` builds its own element, which is
 * mounted once, after the drawer; its `dispose` is in `gameDisposers`.
 */
let commissionRail: CommissionRail | null = null;

/**
 * Every notice the seats have been shown, and the two surfaces that show them.
 *
 * The log is built here, at module scope and before any game exists, because it
 * outlives no game but belongs to no one game either — `adoptGame` empties it,
 * and that is the whole of its lifecycle (see `notifications.ts`: it is view
 * state, and a save carries the command log instead). The panel and the stack
 * are holders for `meterCards`' reason: both need `controls`, which does not
 * exist until `boot`, and the screen registry's list is written before either.
 */
const notificationLog: NotificationLog = createNotificationLog();
let notifications: NotificationsPanel | null = null;
let toasts: ToastStack | null = null;
/** The show of one-time card payouts (`payoutNews.ts`). Built in `boot`. */
let payoutNews: PayoutNews | null = null;
/** How long the payouts of a new turn wait, so the turn card (`turnSplash.ts`) has left. */
const TURN_CARD_MS = 1900;
/**
 * The Triumph sheet, built in `boot`. A holder for `meterCards`' reason, plus
 * one of its own: `isInputBlocked` and `showLanding` are both declared above
 * `boot` and both have to be able to ask whether a sheet is up.
 */
let triumphSheet: TriumphModal | null = null;
/**
 * The offer card, once `boot` has built it. `boot` works with its own constant;
 * this holder is the screen registry's way to it, for the register's reason: the
 * list of surfaces is written once, at module scope.
 */
let offerCardHolder: OfferCard | null = null;

/**
 * The bead sheet, and the Bead Race's news waiting for a clear screen.
 *
 * **One queue for two kinds of moment.** A resolution can hand over a Triumph,
 * a bead and an age opening at once, and three surfaces landing on one another
 * say less than any one of them. So the sheets are raised one at a time, in the
 * order the resolution reported them — the bead you took, then the table it
 * went onto — and each raise waits for the screen to clear (`pumpBeadNews`,
 * which is called by every seam that clears one).
 *
 * Held at module scope beside the Triumph sheet for its reasons: `showLanding`
 * and `isInputBlocked` are both written above `boot` and both have to reach it.
 */
let beadSheet: BeadModal | null = null;
let pendingBeadNews: BeadNews[] = [];
let pendingBeadAge: TechAge | null = null;
/**
 * The census waiting for a clear screen (batch C1).
 *
 * `pendingBeadAge`'s sibling and queued through the same pump for its reason:
 * two sheets at once say less than one, and a census is the quietest of the
 * four things a resolution can raise — so it waits behind the bead you took,
 * the table it went onto and the age's own bars.
 */
let pendingCensus: CensusRecord | null = null;
/**
 * The age plate (batch SS7, `agePlate.ts`) and the age it waits to show.
 *
 * Queued through the same pump as the bead news, behind any bead sheet and in
 * front of the wager sheet it announces. Held here for the bead sheet's reason.
 */
let agePlate: AgePlate | null = null;
let pendingAgePlate: TechAge | null = null;
/**
 * What a new game does when its opening plate closes: the pamphlet and the
 * tutorial (`beginOpening`). Held here and run by the plate's close, so the
 * tutorial's first card never stands over the plate. `null` at any other time.
 */
let afterOpeningPlate: (() => void) | null = null;
/**
 * Asks the news queue for its next page. A holder `boot` fills, for
 * `tutorialWaits`' reason. `beginGame` calls it once the landing is down,
 * because the landing holds all news while it is up.
 */
let pumpNews: () => void = () => {};

/**
 * **A new game's first pages**: the opening plate for age I, then the pamphlet
 * and the tutorial (2026-11-19, `docs/plans/ui-critique-2026-10-16.md`, "The
 * UI buildout is the priority; the age plate build").
 *
 * The plate is news like every other age plate, so it is queued for
 * `pumpBeadNews`, and it comes up when `beginGame` asks the queue once the
 * landing is down. It is shown once, to the seat the game opens on (seat 0 in
 * hot-seat). Only the two new-game sites call this; a loaded game takes
 * `tutorial.resume()` instead, so a save never shows the plate.
 */
function openNewGame(): void {
  // The last game's guide stops here. The new game's guide begins after the plate.
  tutorial.close();
  pendingAgePlate = 1;
  afterOpeningPlate = beginOpening;
}
/**
 * The wonder plate (stage 4 of the Council and In play board, `wonderPlate.ts`)
 * and the local seat's finished wonders it waits to show, oldest first.
 * Queued through the same pump, last of the pages: a wonder is the seat's own
 * news and the world's turns over first. Each carries the Triumph the wonder
 * earned, which the plate draws as its renown line in place of a Triumph page.
 */
let wonderPlate: WonderPlate | null = null;
let pendingWonders: {
  building: WonderCompletion['building'];
  cityId: number;
  turn: number;
  triumph: TriumphAward | null;
}[] = [];
/**
 * The Opus close (batch SS7, `opusClose.ts`): the painted ending page and the
 * Abacus page that a game closed by the Magnum Opus ends on, before the
 * standings. Held here for the age plate's reason.
 */
let opusClose: OpusClose | null = null;

/** Drops news about a game nobody is playing any more. */
function clearBeadNews(): void {
  pendingBeadNews = [];
  pendingBeadAge = null;
  pendingCensus = null;
  pendingAgePlate = null;
  afterOpeningPlate = null;
  pendingWonders = [];
  beadSheet?.clear();
  agePlate?.clear();
  wonderPlate?.clear();
  // In play's arrivals are news too: a new game or a load starts with none.
  inPlayArrivals.reset();
  inPlayFlights = 0;
}

/**
 * The confirm card: "are you sure?", for the one verb that cannot be undone.
 *
 * Built here at module scope rather than in `boot`, beside the compendium and
 * the help sheet and for their reason: it is a property of the *page*, not of a
 * game — it reads nothing about a seat, a turn or a board, it only asks a
 * question somebody else wrote. That also puts it above the screen registry's
 * list, which has to be able to take it down and to ask whether it is up.
 */
const confirmCard: ConfirmCard = createConfirmCard(confirmOverlayEl);

/** The list of towns a preacher can go to. Built here for the confirm card's reason. */
const missionChooser: MissionChooser = createMissionChooser(missionOverlayEl);

/** The sheet of an independent town. Built with the first game, because it needs the controls. */
let townSheet: TownSheet | null = null;

/** Friendship and alliances with one court. Built with the first game, for the same reason. */
let pactCard: PactCard | null = null;

/**
 * The Compendium: every table in the game, read back off the data.
 *
 * Built here at module scope beside the help sheet rather than in `boot`, and
 * for the same reason that one is: it is a property of the *page*. It reads the
 * same with no game behind it — which is the whole claim `compendium.html`
 * rests on — and it must be reachable from the controls card, which is up before
 * anything has been started.
 *
 * Its code (about 95 KB) and its generation are not part of the page's load:
 * the module is fetched when the browser is idle after the landing is up, and
 * the book is built on the first open (`lazyScreen.ts`; browser audit
 * 2026-10-06, findings 5 and 9). The first open waits for that build, about
 * 50 ms in a browser on top of whatever of the download is still left.
 */
const compendium: LazyOverlay<Compendium> = lazyOverlay({
  prefetch: () => import('./ui/compendium'),
  load: () =>
    import('./ui/compendium').then(({ createCompendium }) =>
      createCompendium({
        overlay: compendiumOverlayEl,
        body: compendiumBodyEl,
        closeButton: requireElement('compendium-close'),
        // The menu's own row, which is the control that opens the book: it
        // carries `aria-controls` for the overlay, so the `aria-expanded`
        // mirror belongs on it. It used to be ☰ itself, which then read as
        // expanded for as long as the book was open. The row is hidden by the
        // time the book closes, so the keyboard goes to ☰ instead (below).
        trigger: menuCompendiumButton,
        onOpen: () => screens.opening('compendium'),
      }),
    ),
});
whenIdle(() => compendium.prefetch());
/* **Where every keyword in the interface goes** (`src/ui/keywords.ts`). Handed
   over once rather than threaded through the dozen builders that draw a
   descriptor: a bold name in a clause is not a screen's business, and the
   registry is what lets the star chart's card, the Compendium's own clauses and
   a rite's line all open the same book. The overlay's `open` already shuts
   whatever else was up, so a keyword clicked over the star chart closes it. */
setKeywordOpener((entryId) => compendium.open(entryId));
/* The hover cards on keyword links (`src/ui/keywordCards.ts`, batch T2). Mounted
   once, here, before any sheet is built, so its Escape runs ahead of every
   sheet's. It belongs to the page, like the Compendium, so it is never in
   `gameDisposers`. */
const keywordCards = mountKeywordCards();
/* The menu's door to the book. The menu shuts first, so it goes at once even
   while the book is still loading on its first open, and the keyboard is back
   on ☰ before the book takes it. */
menuCompendiumButton.addEventListener('click', () => {
  menu.close();
  compendium.open();
});
/* The menu's door to the Chronicle, shown once the game has ended. Opening a
   screen closes the cards, the menu among them (`screenRegistry.ts`). */
menuChronicleButton.addEventListener('click', () => chronicle?.open());
/* **Where the keyboard goes when the book closes.** The shell gives it back to
   the book's trigger, the menu row, which is hidden by then, so focus would
   fall to the page. ☰ is the door the book is reached through in a game, so it
   takes the keyboard instead. Watched on the overlay's `hidden` attribute, the
   one flag every way of closing the book sets (the ×, Escape, the ground, a
   sweep). Only while a game is on screen: over the title screen there is no ☰
   to land on. */
new MutationObserver(() => {
  if (!compendiumOverlayEl.hidden) return;
  const chart = tutorialReturnChart;
  tutorialReturnChart = null;
  if (!landingEl.hidden) return;
  if (chart && chart === techTree && !screens.blocksInput()) {
    chart.open();
    return;
  }
  const active = document.activeElement;
  if (active === null || active === document.body || compendiumOverlayEl.contains(active)) {
    menuButton.focus({ preventScroll: true });
  }
}).observe(compendiumOverlayEl, { attributes: true, attributeFilter: ['hidden'] });
/* The controls card's one link out. The card closes under it, because two
   surfaces at one z-index is one of them being invisible. */
requireElement('help-compendium').addEventListener('click', () => {
  help.close();
  compendium.open();
});

/**
 * A surface the registry reaches through its holder, so the instance a new boot
 * builds is the one asked rather than the one this line first saw. The holders
 * are filled in `boot`; until then a surface reads as closed and closing it does
 * nothing.
 */
function held(
  name: string,
  kind: SurfaceKind,
  get: () => { readonly isOpen: boolean; close(): void } | null,
): Surface {
  return { name, kind, isOpen: () => get()?.isOpen ?? false, close: () => get()?.close() };
}

/*
 * **The register**: every surface this page can show, once. The kinds and the
 * rule they follow are `src/ui/screenRegistry.ts`'s docblock; in short, opening
 * a card or a screen closes the other cards and screens, raising news closes
 * the cards, and `closeAll` closes everything. A new card, screen or piece of
 * news is added here, and its open hook calls `screens.opening` with its name
 * (`test/ui/screenRegistry.test.ts` holds this list to that).
 *
 * News is closed by `clear`, where it has one: a sweep drops what is queued
 * behind it as well, since the sweep is the title screen's and a new game's.
 */
// The cards.
screens.register(held('menu', 'card', () => menu));
screens.register(held('help', 'card', () => help));
screens.register(held('lens', 'card', () => lens));
screens.register(held('chronicle', 'card', () => notifications));
screens.register(held('meters', 'card', () => meterCards));
// The incoming-offers list does not report whether it is open, so it is closed
// whenever the cards are and never counts as open. It opens from its own button
// in `diplomacyOffers.ts`; that press already closes the other cards by being a
// press outside them.
screens.register({ name: 'offers', kind: 'card', close: () => diplomacyOffers?.close() });
// The empire drawer (batch UX3). Pinning it calls `screens.opening('drawer')`;
// a peek on hover tells the registry nothing, so a pointer crossing the corner
// closes no other card. A peek still reports as open, so Escape closes it
// before the selection and any card or screen opening takes it down.
screens.register(held('drawer', 'card', () => empireDrawer));
// The hover cards on keywords (batch T2). A card, so any card or screen opening
// closes them, but they never call `screens.opening`: they open inside the
// sheet that holds the keyword, and announcing would close that sheet.
screens.register(held('keywordCards', 'card', () => keywordCards));
// The screens.
screens.register(held('compendium', 'screen', () => compendium));
screens.register(held('saves', 'screen', () => savesPanel));
screens.register(held('starChart', 'screen', () => techTree));
screens.register(held('abacus', 'screen', () => abacus));
screens.register(held('statecraft', 'screen', () => statecraft));
screens.register(held('inPlay', 'screen', () => inPlay));
screens.register(held('religion', 'screen', () => religion));
screens.register(held('trade', 'screen', () => trade));
screens.register(held('wager', 'screen', () => wagerSheet));
screens.register(held('census', 'screen', () => censusSheet));
screens.register(held('leader', 'screen', () => leaderSheet));
screens.register(held('diplomacy', 'screen', () => diplomacy));
screens.register(held('reliquary', 'screen', () => reliquary));
screens.register(held('ledger', 'screen', () => ledger));
screens.register(held('capture', 'screen', () => capture));
screens.register(held('standings', 'screen', () => victory));
// The Chronicle (2026-11-27). "chronicle" already names the card of notices
// beside End Turn, so this one is named for its chart.
screens.register(held('chronicleChart', 'screen', () => chronicle));
screens.register(held('report', 'screen', () => problemReport));
// The war dispatch is a screen rather than news: it is built last, so its
// Escape listener runs after every sheet's, and over an open sheet Escape would
// close the sheet underneath first. Opening it closes the other screens, as it
// always has.
screens.register({
  name: 'warDispatch',
  kind: 'screen',
  isOpen: () => warDispatch?.isOpen ?? false,
  close: () => warDispatch?.clear(),
});
// The news.
screens.register({
  name: 'offer',
  kind: 'news',
  isOpen: () => offerCardHolder?.isOpen ?? false,
  close: () => offerCardHolder?.clear(),
});
screens.register({
  name: 'triumph',
  kind: 'news',
  isOpen: () => triumphSheet?.isOpen ?? false,
  close: () => triumphSheet?.clear(),
});
screens.register({
  name: 'bead',
  kind: 'news',
  isOpen: () => beadSheet?.isOpen ?? false,
  close: () => beadSheet?.clear(),
});
screens.register(held('confirm', 'news', () => confirmCard));
screens.register(held('mission', 'news', () => missionChooser));
screens.register(held('town', 'news', () => townSheet));
screens.register(held('pact', 'news', () => pactCard));
screens.register(held('ceremony', 'news', () => ceremony));
// Closed by `clear`, which tells nobody: a sweep must not raise the wager sheet
// the plate was standing in front of.
screens.register({
  name: 'agePlate',
  kind: 'news',
  isOpen: () => agePlate?.isOpen ?? false,
  close: () => agePlate?.clear(),
});
// Closed by `clear` for the age plate's reason: a sweep raises nothing behind it.
screens.register({
  name: 'wonderPlate',
  kind: 'news',
  isOpen: () => wonderPlate?.isOpen ?? false,
  close: () => wonderPlate?.clear(),
});
// Closed by `clear` for the same reason: a sweep must not raise the standings
// the close was about to hand over to.
screens.register({
  name: 'opusClose',
  kind: 'news',
  isOpen: () => opusClose?.isOpen ?? false,
  close: () => opusClose?.clear(),
});

/**
 * Opens the load list. Its module has no open hook of its own, so its three
 * doors (the title screen's Load, its `L` key, and the ☰ menu's Load…) come
 * through here to tell the registry first.
 */
function openSaves(): void {
  screens.opening('saves');
  savesPanel.open();
}

/**
 * Raises the confirm card, which is news: the open cards close under it, and a
 * sheet that asked the question stays up behind it.
 */
function askConfirm(request: ConfirmRequest, onConfirm: () => void): void {
  screens.opening('confirm');
  confirmCard.ask(request, onConfirm);
}

// --- the landing screen -----------------------------------------------------

/**
 * Puts a game on the built page — a loaded one, or `null` for a fresh game from
 * the landing's fields. `null` *itself* before `boot` has ever run.
 *
 * It doubles as the record of whether `boot` has run: the whole page — renderer,
 * controls, panels — is built once, on the first Start, and every start after
 * that goes through here instead. Loading is the same journey with a game that
 * already exists, which is why one holder carries both.
 */
let takeOverGame: ((next: Game | null) => Promise<void>) | null = null;
/** Clear the current visit's delayed work without dismantling the reusable UI. */
let suspendGame: (() => void) | null = null;

/**
 * **The title screen's two readings of the shelf**: what Continue says, and what
 * the recent-worlds card lists (batch L7, `docs/flags.md` (yyyy)).
 *
 * Continue resumes the rolling autosave. The shelf still shows the four
 * most recent worlds of any kind, even when the autosave is older.
 *
 * A row that has already refused says so (`docs/flags.md` (yyyyy)): the load
 * list marks a broken file by leaving the row standing with the refusal printed
 * beside it, and the shelf is the same list with fewer words, so it does the
 * same thing. Nothing is hidden and nothing is deleted — a save the current
 * build cannot replay is still the player's save, and a build that changes its
 * mind about a rule may open it again tomorrow.
 */
function refreshResumeRow(): void {
  const { worlds, autosave } = titleWorlds(saveStorage);
  continueButton.hidden = autosave === undefined;
  const autosaveRefused = autosave !== undefined && refusedSlots.has(autosave.slot.id);
  continueLabelEl.replaceChildren();
  if (autosave !== undefined && autosaveRefused) {
    continueLabelEl.textContent = `${autosave.figure} · would not open`;
  } else if (autosave !== undefined) {
    // The turn is a number, so it is set in the counted face.
    const turn = document.createElement('span');
    turn.className = 'title-figure';
    turn.textContent = String(autosave.slot.turn);
    continueLabelEl.append(`${autosave.figure} · turn `, turn);
  }
  continueButton.classList.toggle('is-refused', autosaveRefused);
  continueButton.title = autosave === undefined ? '' : `Resume “${autosave.slot.name}”`;

  shelfEl.replaceChildren();
  for (const world of worlds) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'landing-shelf-row';
    const who = document.createElement('span');
    who.className = 'landing-shelf-who';
    who.textContent = world.figure;
    const when = document.createElement('span');
    when.className = 'landing-shelf-when';
    const refusal = refusedSlots.get(world.slot.id);
    if (refusal === undefined) {
      when.textContent = `turn ${world.slot.turn}`;
      row.title = `Load “${world.slot.name}” · ${relativeWhen(world.slot.savedAt)}`;
    } else {
      // The turn and the hour are what tells two good saves apart, and they are
      // beside the point on a row that will not open: the row says the one thing
      // the player needs, and the sentence it refused with is on the row itself
      // for whoever hovers it.
      when.textContent = 'would not open';
      row.classList.add('is-refused');
      row.title = refusal;
    }
    row.append(who, when);
    row.addEventListener('click', () => loadSlotId(world.slot.id));
    shelfEl.append(row);
  }
  shelfEmptyEl.hidden = worlds.length > 0;
  // A save or an autosave from another build is in no list, so Continue does
  // not offer it. The title says so, in place of a save that only vanished.
  const otherBuild = otherBuildSavesNotice(otherBuildSaves(saveStorage));
  shelfOtherBuildEl.textContent = otherBuild ?? '';
  shelfOtherBuildEl.hidden = otherBuild === null;
}

/**
 * The saves a press has already found unopenable, and the sentence each of them
 * refused with.
 *
 * Memory rather than state: it is written by the one press that learns it — a
 * save is only known to be unreplayable once the reducer has actually refused a
 * command in it — and it lives as long as the page does, because the rules
 * cannot change under a running tab. A slot that later loads is forgotten, which
 * is the case of a file re-imported over a bad one under the same name.
 */
const refusedSlots = new Map<string, string>();

/** What one press of one slot found. The shelf reads it on its next rebuild. */
function noteSlotOutcome(slotId: string, result: LoadResult | null): void {
  if (result === null || result.ok) refusedSlots.delete(slotId);
  else refusedSlots.set(slotId, result.error);
}

/**
 * One slot, loaded straight, with no list in between — Continue's own journey
 * and a shelf row's.
 *
 * The slot is handed to `beginGame` as a *step to run*, not as a game already
 * built: the walk is seconds long on a save a hundred turns deep (P7,
 * `docs/plans/painted-performance-audit.md` #22) and it runs in a worker, so it
 * has to start after the press has put the button into "Preparing the world…"
 * rather than before. `beginGame` prints the refusal, for the reason written
 * there.
 */
function loadSlotId(slotId: string | null): void {
  void beginGame(null, async () => {
    // The startup stages, marked where they actually happen (audit task #23).
    // The whole list, in order, is `docs/plans/painted-performance-evidence.md`;
    // a mark is one timestamp and changes nothing about what runs. The pair
    // moved inside the step with the walk it brackets: the walk is a worker's
    // now (#22), so `replay-done` is where the finished state came *back*.
    performance.mark('magisterludi:load-start');
    const result =
      slotId === null
        ? null
        : await loadSlotAsync(saveStorage, slotId, { onReplayTurn: replayProgress });
    performance.mark('magisterludi:replay-done');
    // What the shelf remembers about this row. Noted here rather than in
    // `beginGame`, which is handed a step to run and deliberately knows nothing
    // about which slot — or whether a slot at all — is behind it.
    if (slotId !== null) noteSlotOutcome(slotId, result);
    return result;
  });
}

function showLanding(): void {
  // Nothing from the game may be left standing in front of the landing: every
  // card, screen and piece of news in the register closes, the standings and
  // the Triumph and bead sheets among them. The cards sit below the landing in
  // the stack, so this is not what makes them invisible — it is so that Start
  // does not drop the player back into a game with a card open that they opened
  // a game ago, and so that the landing is never competing with a second
  // surface for the keyboard.
  screens.closeAll();
  // A toast is not a surface and would otherwise float over the landing card,
  // still counting down news about a game the player has walked away from.
  toasts?.clear();
  // The news queued behind the bead sheet, too: a bead taken in a game the
  // player has walked away from is not a sheet to proceed past into a game
  // that is no longer running.
  clearBeadNews();
  setRestartConfirm(false);
  // A worker reading the rules while the player reads the landing. Whatever the
  // next press turns out to be — Begin, Continue, a shelf row — it builds its
  // game in this one rather than waiting for a new one to be filled.
  warmGameWorker();
  // The next Begin reuses this boot through `takeOverGame`. Keep the screen
  // listeners, but cancel pending turns and clear offers from the old game.
  suspendGame?.();
  // The Compendium is deliberately **not** disposed here. It is a property of
  // the page rather than of a game — built at module scope beside the help
  // sheet, reachable from the controls card before anything has been started,
  // and holding nothing a restart could make stale. `screens.closeAll()` above
  // has already shut it, which is the whole of what the landing needs.
  // Disposing it would unbind its Escape for the rest of the session.
  // `hidden` is the whole of the screen state — one flag, read by `inputBlocked`
  // as well as by the stylesheet, so "is the landing up?" has one answer.
  landingEl.hidden = false;
  landingErrorEl.hidden = true;
  // The title page, dressed on every *showing* rather than once at boot: a
  // player who restarts is opening the book again, and the epigraph in the
  // margin is drawn fresh (art pass A2). Nothing here is state — see
  // `frontispiece.ts` on why `Math.random` is allowed on this one screen.
  dressFrontispiece(frontispieceEls);
  // The shelf may have grown since the last time this screen was up — the game
  // that just ended autosaved every turn of it.
  refreshResumeRow();
  // The leader step, drawn on every showing for the frontispiece's reason: a
  // player who restarts is choosing again. A leader taken by name is kept, and
  // Random deals again off the next seed. Begin's label follows the pick.
  leaderSelect.render();
  setStartLabel(leaderSelect.chosen);
  refreshSummary();
  // Back to the front of the walk: a restart opens on the title screen, where
  // Continue names the game that just ended (batch L7). `go` scrolls the leaf to
  // its own top, so nobody arrives half-way down a card they have not seen.
  landing.go('title');
}

function hideLanding(): void {
  landingEl.hidden = true;
}

/** Swaps the Restart button for its inline "Restart? Yes / No". */
function setRestartConfirm(asking: boolean): void {
  restartButton.hidden = asking;
  restartConfirmEl.hidden = !asking;
  if (asking) restartYesButton.focus();
}

/**
 * The way into a game, for all three of its jobs: building the page the first
 * time, starting a new game every time after, and resuming a loaded one.
 *
 * `loaded` is a game that has already been fully replayed (see `saves.ts` — a
 * `Game` never exists here unless every command in its log was accepted), so
 * from this point down a resumed game and a fresh one are the same object and
 * take the same path. That is the whole of "the game boots exactly as a fresh
 * game does": there is one boot, and one hand-over.
 *
 * The button is disabled for the duration because the first press is genuinely
 * slow — a sprite set to fetch, or a board to bake — and a second press
 * mid-build would run the whole boot twice.
 */
async function beginGame(
  loaded: Game | null = null,
  load: (() => Promise<LoadResult | null>) | null = null,
): Promise<void> {
  if (startButton.disabled) return;
  performance.mark('magisterludi:begin');
  startButton.disabled = true;
  const startLabel = startButton.textContent;
  startButton.textContent = 'Preparing the world…';
  landingForm.setAttribute('aria-busy', 'true');
  landingErrorEl.hidden = true;
  // Up from the press. A file's journey names two stages a new world has not
  // got — there is nothing to open and no log to walk — so the sheet is told
  // which press this was and reads its own list off that.
  loading.begin(load !== null ? 'save' : 'new');
  try {
    // A file's own journey, run here so the landing is already busy while the
    // log walks.
    //
    // The refusal goes to **the sheet**, which is the surface the player has
    // been watching since the press: it turns into the sentence and stays up
    // until they dismiss it (`docs/flags.md` (yyyyy) — a save the current rules
    // refuse used to stop the walk and say nothing, leaving the last stage it
    // reached as the last word on the subject). The landing's own error line is
    // written too, so the sentence is still there behind the sheet when they
    // come back to the title. A save too broken to load is also a save the shelf
    // should be marking, so the shelf is rebuilt.
    if (load !== null) {
      const result = await load();
      if (result === null || !result.ok) {
        const error = result === null ? 'That save is no longer there.' : result.error;
        const detail = result !== null && !result.ok ? result.detail : undefined;
        loading.refuse({ error, detail });
        landingErrorEl.textContent = error;
        landingErrorEl.hidden = false;
        // Still to the console as well: the index is what a developer greps for
        // when a fixture stops replaying, and nobody should have to screenshot
        // the sheet to get it.
        if (detail !== undefined) console.error(`[magister-ludi save] ${detail}`);
        refreshResumeRow();
        return;
      }
      loaded = result.game;
    }
    if (takeOverGame) await takeOverGame(loaded);
    else {
      try {
        await boot(loaded);
      } catch (error) {
        disposeGameScreens();
        throw error;
      }
    }
    hideLanding();
    performance.mark('magisterludi:playable');
    // The sheet stays up past that mark, until a frame has actually been drawn
    // with the landing down, so "playable" is never a blank board. Two frames
    // rather than one: the first callback runs *before* the paint it was queued
    // for. It is a later moment than `first-board-frame`, which marks a frame
    // drawn inside `boot` with the landing still over it — so the sheet comes
    // down off this seam rather than off that mark, and the mark itself is left
    // where P1 put it, measuring what it measured.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  } catch (error) {
    // A missing sprite or a dead WebGL context is a build problem, not a blank
    // page: say so where the player is already looking.
    landingErrorEl.textContent = error instanceof Error ? error.message : String(error);
    landingErrorEl.hidden = false;
    console.error(error);
  } finally {
    // Down on every way out of a press, the thrown board included: a sheet that
    // only came down on success would be the last thing on screen after a save
    // turned out to be junk. The one exception is the sheet's own — a refusal
    // standing on it is not lowered here, because it is the report and lowering
    // it is what used to lose the sentence.
    loading.finish();
    startButton.disabled = false;
    startButton.textContent = startLabel;
    landingForm.removeAttribute('aria-busy');
  }
  // The landing is down and the loading sheet with it, so the news the landing
  // held may come up: a new game's opening plate (`openNewGame`). A loaded
  // game has no news waiting, and a failed press leaves the landing up, which
  // blocks the queue.
  pumpNews();
}

/**
 * The terrain worker's own percentage, and the hand-over at the end of it.
 *
 * This used to write the Begin button's label; the sheet **replaces** that
 * rather than sitting beside it (the ruling), so the button keeps saying
 * "Preparing the world…" and the progress is on the paper. A hundred percent is
 * the seam into the last stage: the board is built, and what is left is the
 * state reaching the layers and a frame being drawn. The step the worker has
 * reached goes with each report, so the sheet can name it: the build has no
 * time limit, and a slow one has to look like work that goes on.
 */
function terrainBuildProgress(percent: number, stage: PaintedBuildReport): void {
  loading.painted(percent, stage);
}

/** One report per turn out of the replay worker (`sim/game.ts`'s watcher). */
function replayProgress(turn: number, expected: number): void {
  loading.replayed(turn, expected);
}

/**
 * Enter, wherever it is pressed inside the setup form.
 *
 * The form spans two steps — the fields are on the world step and Begin is the
 * civ step's — so submission means *the way on from where the player is*: Enter
 * in the seed field walks to the civ step rather than starting a game the player
 * has not finished setting up. From the civ step it is Begin, which is the
 * button that actually submitted it.
 */
landingForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (landing.step === 'world') {
    landing.go('civ');
    return;
  }
  void beginGame();
});

/** Continue: resume the last automatic save (`loadSlotId`). */
continueButton.addEventListener('click', () => {
  landingErrorEl.hidden = true;
  if (!continueButton.hidden) loadSlotId(AUTOSAVE_SLOT);
});

landingLoadButton.addEventListener('click', () => openSaves());

// --- the landing's three steps (batch L7, docs/flags.md (yyyy)) --------------

/**
 * The walk, and the four keys the title screen answers.
 *
 * Every verb here already existed — Continue, Load, the book, the setup form —
 * and what batch L7 added is *where* each is pressed. So this block is wiring
 * and nothing else: the step logic, the words and the key mapping are all
 * `landingFlow.ts`, which a suite with no document can hold.
 *
 * The keyboard is refused while the shelf or the book is standing over the
 * landing: that surface owns the keys while it is up, and both answer Escape of
 * their own.
 */
const landing: LandingFlow = createLandingFlow({
  root: landingEl,
  busy: () => savesPanel.isOpen || compendium.isOpen,
  onKey: (action) => {
    if (action === 'continue') continueButton.click();
    else if (action === 'new') landing.go('world');
    else if (action === 'load') openSaves();
    else compendium.open();
  },
  // Nothing on a step may open half-scrolled or with the keyboard nowhere, so
  // each one is entered at its own first control.
  onStep: (step, from) => {
    if (step === 'title') {
      (continueButton.hidden ? newGameButton : continueButton).focus({ preventScroll: true });
    } else if (step === 'world') {
      // A new random seed every time the player enters the world from the
      // title (the user, 2026-12-02). Back from the leader step keeps it.
      if (dealsNewSeed(from, step)) seedStamp.reseed();
      toCivButton.focus({ preventScroll: true });
    } else {
      // The seed may have changed since the list was drawn, and Random deals by it.
      leaderSelect.refresh();
      leaderSelect.focus();
    }
  },
});

// Keep the standard landing available if the painted renderer cannot start.
let courtChart: typeof import('./court/live').createChart | undefined;
let openCourtRace: (() => void) | undefined;
let liveCourt: import('./court/live').CourtGame | undefined;
void import('./court/live')
  .then(async ({ mountCourt, createChart }) => {
    const rooms = await mountCourt({
      guidance: tutorial,
      storage: saveStorage,
      game: () => liveCourt,
      next: () => landing.go('civ'),
      start: () => landing.go('world'),
      back: () => landing.back(),
      load: () => openSaves(),
      book: (entry) => compendium.open(entry),
      begin: (options) => {
        courtSetup = options;
        void beginGame();
      },
    });
    openCourtRace = rooms.openWorkRace;
    courtChart = createChart;
  })
  .catch((error) => console.error('Court renderer unavailable', error))
  .finally(() => landingEl.querySelector('.landing-stage')?.removeAttribute('data-court-loading'));

fillCrumb(crumbWorldEl, 'world');
fillCrumb(crumbCivEl, 'civ');
newGameButton.addEventListener('click', () => landing.go('world'));
compendiumMenuButton.addEventListener('click', () => compendium.open());
/* Both Backs go through the walk itself (`stepBefore`) rather than naming the
   step they land on: each button is only ever on screen on its own step, and one
   graph is easier to keep true than two hard-coded answers. */
backToTitleButton.addEventListener('click', () => landing.back());
backToWorldButton.addEventListener('click', () => landing.back());
toCivButton.addEventListener('click', () => landing.go('civ'));

/**
 * **The mode switch writes the checkbox**, and the checkbox is still the answer.
 *
 * `currentConfig` reads `hotSeatToggle.checked` exactly as it always did — the
 * switch is a way of pressing it, not a second place the fact lives — so a game
 * set up through the switch and a game set up through the old checkbox produce
 * byte-identical configs. Online presses nothing: it is disabled.
 */
function setMode(hotSeat: boolean): void {
  hotSeatToggle.checked = hotSeat;
  modeSingleButton.setAttribute('aria-pressed', String(!hotSeat));
  modeHotSeatButton.setAttribute('aria-pressed', String(hotSeat));
  refreshSummary();
}
modeSingleButton.addEventListener('click', () => setMode(false));
modeHotSeatButton.addEventListener('click', () => setMode(true));

/**
 * The line beside Begin on the leader step: the world the controls of step one
 * currently say (`worldLine`). Each control calls this when it changes; a
 * control written by script fires no `input`, so the refresh rides with the
 * write.
 */
function refreshSummary(): void {
  setFigureText(
    worldLineEl,
    worldLine({
      size: sizeWord(sizeSheets.value),
      seats: seatCount(),
      seed: seedInput.value.trim(),
      tier: tierName(tierChooser?.tier ?? 0),
      hotSeat: hotSeatToggle.checked,
    }),
  );
}

/**
 * Writes the world line: each part apart, with a quiet dot between them, and
 * each run of digits in the counted face (tabular mono).
 */
function setFigureText(target: HTMLElement, text: string): void {
  target.replaceChildren();
  text.split(' · ').forEach((part, at) => {
    if (at > 0) {
      const dot = document.createElement('span');
      dot.className = 'ng-dot';
      dot.textContent = ' · ';
      target.append(dot);
    }
    for (const run of part.split(/(\d+)/)) {
      if (run === '') continue;
      if (/^\d/.test(run)) {
        const figure = document.createElement('span');
        figure.className = 'ng-figure';
        figure.textContent = run;
        target.append(figure);
      } else {
        target.append(document.createTextNode(run));
      }
    }
  });
}

restartButton.addEventListener('click', () => setRestartConfirm(true));
restartNoButton.addEventListener('click', () => {
  setRestartConfirm(false);
  restartButton.focus();
});
restartYesButton.addEventListener('click', () => {
  // Back to the landing, with this game's size still chosen. The seed is new:
  // a new seed is dealt each time the world step is entered from the title.
  // `showLanding` closes the menu this button lives in, and resets this confirm.
  showLanding();
});

showLanding();

let courtSetup: GameConfig | undefined;
function currentConfig(): GameConfig {
  if (courtSetup) return courtSetup;
  const seed = parseSeed(seedInput.value);
  return {
    wagerSetup: defaultWagerSetup(),
    // The difficulty tier. Tier 0 writes no key (`tierConfig`).
    ...tierConfig(tierChooser?.tier ?? 0),
    seed,
    sizeName: sizeSheets.value,
    mapgenOverrides: NEW_WORLD,
    // Whose chairs are filled and which of them a person is sitting in. See
    // `rosterFor`: seat 0 is always Crimson and always the human, the rest are
    // driven unless the hot-seat box says every chair is a person.
    //
    // **And which figure each sits under** (batch L2b, recast in L4).
    // `seatLeaders` writes a `leader` key only where there is one — *No leader*
    // leaves your own seat byte-identical to the one this line has always built
    // — and the rivals draw distinct figures from the sheet in an order hashed
    // from the seed, so a seed is a cast as well as a world (`rivalLeaders`,
    // the whole of the rule).
    players: seatLeaders(
      rosterFor(seatCount(), { persona: personaSelect.value, hotSeat: hotSeatToggle.checked }),
      leaderSelect.chosen,
      seed,
      !seatsAskPersona(seatCount()) || personaSelect.value === LEADER_PERSONA,
    ),
    // **The game asks for the wild.** `GameConfig.barbarians` defaults to off so
    // that a fixture, an inspection page or a pacing measurement gets the quiet
    // world it always had (see that field); a real game played by a person is
    // the caller that wants camps in the fog, and this is where it says so.
    barbarians: true,
    independents: true,
    ...(smallDecksToggle.checked ? { smallDecks: true } : {}),
  };
}

// --- panel text ------------------------------------------------------------

/**
 * One row of the readout, shown only when it has something to say.
 *
 * The card is a `<dl>` grid, so a row is *two* elements — the term and its
 * value — and hiding one without the other leaves either a label pointing at
 * nothing or a figure with no name. Nothing else in the card knows that; this
 * function is where the pair is one thing. The term is found by adjacency
 * rather than by an id of its own, because in a definition list the `<dt>`
 * immediately before a `<dd>` *is* that value's label by definition.
 *
 * Empty is `null`, never `'—'`: a dash is a mark a player has to read in order
 * to learn there was nothing to read, and a card of six of them is a card that
 * says nothing loudly. Every describer in `tileReadout.ts` speaks `null` for
 * this reason.
 */
function setInfoRow(
  value: HTMLElement,
  content: string | Node | readonly Node[] | null,
): void {
  const nodes = content === null || typeof content === 'string' ? [] : [content].flat();
  const empty = content === null || (typeof content !== 'string' && nodes.length === 0);
  const term = value.previousElementSibling;
  value.hidden = empty;
  if (term instanceof HTMLElement) term.hidden = empty;
  if (typeof content === 'string') value.textContent = content;
  else value.replaceChildren(...nodes);
}

/** The owner line as nodes: a swatch in the holder's ink, then the name. `null` for free ground. */
function ownerNodes(ownerLine: TileOwnerLine | null): Node[] | null {
  if (ownerLine === null) return null;
  const swatch = document.createElement('i');
  swatch.className = 'info-owner-ink';
  swatch.setAttribute('aria-hidden', 'true');
  swatch.style.background = ownerLine.ink;
  return [swatch, document.createTextNode(ownerLine.name)];
}

/**
 * Every row of the readout *except* the terrain, taken off the card.
 *
 * The two occasions are the ones where the ground has nothing to describe: fog,
 * where the terrain slot carries "Terra Incognita" alone, and no hover at all,
 * where the card is fading out anyway. Terrain is left to the caller because it
 * is the only row those two disagree about.
 */
function clearInfoRows(): void {
  for (const row of [
    infoFeature,
    infoWater,
    infoOwner,
    infoFounding,
    infoSite,
    infoYields,
    infoResource,
    infoImprovement,
    infoOccupant,
    infoUnit,
  ]) {
    setInfoRow(row, null);
  }
}

/**
 * Writes the hovered tile's yields into the panel's yield row: the total, and —
 * when there is a calculation behind it — the itemized lines it is the fold of.
 *
 * Both come from `src/ui/tileReadout.ts`, which is where the whole vocabulary of
 * the hover card lives now that the mapgen inspection page speaks it too — and
 * both come from the *same* list there, so the column of lines a player reads
 * down adds up to the figure above it by construction rather than by agreement
 * between two evaluators (CLAUDE.md rule 5, at the surface it was written for).
 *
 * The two silences are the page's own business and they are different silences.
 * A hex with no modifier on it (`itemisedYieldLines` hands back nothing) keeps
 * its figure and drops the account: an itemization of one entry restates the
 * number above it and reads as arithmetic where none happened. A hex that pays
 * *nothing at all* drops the row entirely — "Yields: —" is the em dash this
 * card no longer draws anywhere.
 */
function showTileYields(state: GameState, playerId: number, tile: Tile): void {
  // The hex's contributions once for both halves of the row (2026-08-29). The
  // headline is the fold of the itemization, so the two were always the same
  // list — asked twice, each time building the empire's yield context afresh, on
  // every mouse move over the board. One list, folded for the figures and walked
  // for the lines, is the same arithmetic at half the price.
  const contributions = tileYieldContributions(state, playerId, tile);
  const shown: Node[] = tileYieldNodes(state, playerId, tile, contributions);
  const rows = tileYieldLineNodes(state, playerId, tile, contributions);
  if (rows.length > 0) shown.push(tileYieldPreview(rows));
  setInfoRow(infoYields, shown);
}

/**
 * The resource row: what is in the ground, and — under it — what the empire
 * still has to do about it.
 *
 * Two nodes in one cell rather than a row of its own, because the requirement is
 * not a separate fact: "requires Mine (Mining)" is a clause *about* the gems on
 * this hex and reads as furniture the moment it is separated from them. Both
 * halves come from `tileReadout.ts` — the mark and the name, and the want with
 * its ink already decided — so this is the placement and nothing else, which is
 * the split the whole module was written for.
 *
 * A seam with nothing left to want (the mine already stands, or nothing improves
 * it) has one node and looks exactly as it always did; a hex with no resource at
 * all has none, and the row disappears with the term beside it.
 */
function showTileResource(state: GameState, playerId: number, tile: Tile): void {
  const shown: Node[] = [];
  const resource = resourceRowNode(state, playerId, tile);
  if (resource) shown.push(resource);
  const wants = resourceRequirementNode(state, playerId, tile);
  if (wants) shown.push(wants);
  setInfoRow(infoResource, shown);
}

/**
 * What is standing on the tile under the pointer — anybody's piece the local
 * seat can currently see.
 *
 * Looking is not commanding, so an enemy piece in sight is described in full.
 * A piece on ground this seat merely *remembers* is not described at all, which
 * is the same rule the board draws by (`pieces.ts`): terrain is static and can
 * be reported from memory, an army is not.
 *
 * The card describes the *ground and what is on it*; the selected unit has its
 * own panel on the right, with its own numbers and its own verbs. A stack says
 * how deep it is rather than listing itself into a scrollbar. `null` when there
 * is nobody to describe, which is this card's word for "draw no row".
 */
function describeUnitsOn(state: GameState, playerId: number, tile: Tile): string | null {
  if (!isVisibleTo(state, playerId, tile.col, tile.row)) return null;
  const units = unitsOnTile(state, tile.col, tile.row);
  const first = units[0];
  if (!first) return null;
  const more = units.length > 1 ? ` +${units.length - 1}` : '';
  const bonus = unitHealthBonus(state, first.ownerId);
  // The type's name with any line trait after it, "Catapult · Onager"
  // (Scientific batch S10): a rival's piece says what it gained, because the
  // board shows nothing else of it.
  return `${unitTitle(state, first)} · ${unitHp(first, bonus)}/${unitMaxHp(first, bonus)} hp · ${seatName(state, first.ownerId)}${more}`;
}

/**
 * A strength for the forecast card: whole when it is whole, one decimal when the
 * multipliers left it fractional.
 *
 * Terrain and fortification are fractions of a small integer, so a defender's
 * effective strength is very often something like 8.5 — and rounding it to 9 on
 * the card while the curve fights with 8.5 would be the card lying about the
 * evaluator it is a view of. One decimal is the least that never does that.
 */
function strengthFigure(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * The combat forecast block: the two effective strengths over the lines they
 * fold from, both damage figures with their bands, and the two hit-point bars
 * they would leave behind.
 *
 * Every number comes from `previewCombat` and none is recomputed here, which is
 * the whole point (Entry VIII, applied to violence): the card is a *view* of the
 * evaluator the reducer runs, so it cannot promise a blow the fight will not
 * deal. The ± is the roll band, printed rather than hidden, because a forecast
 * that showed one number for a random outcome would be lying by omission.
 *
 * A refusal is shown as words instead. "You cannot attack that, and here is why"
 * is exactly what a player aiming at something out of reach needs to read, and
 * it is the reducer's own sentence.
 *
 * A **comparison** is the same card with one line and one tint added (user,
 * 2026-09-15): the odds of a fight that is not on offer this turn, so a player
 * can weigh an army before marching into it. Which reading it is comes from
 * `controls.ts` (`CombatReading.comparison`) and is never decided here — this
 * file prints the sentence that module wrote (`COMPARISON_LINE`) and hangs the
 * tint on the card, exactly as it prints `cityPhaseLine`'s.
 */
/** The two sides of the forecast (Quiet Table, build stage 3; the user: "you" vs "them"). */
const FORECAST_SIDE_WORDS = { you: 'You', them: 'Them' } as const;

function showCombatForecast(reading: ReturnType<GameControls['combatForecast']>): void {
  combatForecastEl.replaceChildren();
  combatForecastEl.hidden = reading === null;
  combatForecastEl.classList.toggle('is-comparison', reading !== null && reading.comparison);
  if (reading === null) return;
  const preview = reading.preview;

  // The comparison says what it is **before** the numbers or the refusal, so a
  // player reading downward knows what they are looking at by the time they
  // reach a figure they might act on.
  if (reading.comparison) {
    const aside = document.createElement('p');
    aside.className = 'combat-comparison';
    aside.textContent = COMPARISON_LINE;
    combatForecastEl.append(aside);
  }

  if (!preview.ok) {
    const why = document.createElement('p');
    why.className = 'combat-blocked';
    why.textContent = preview.error;
    combatForecastEl.append(why);
    return;
  }

  const head = document.createElement('p');
  head.className = 'combat-head';
  head.textContent =
    preview.kind === 'ranged'
      ? `Shoot ${preview.defenderName}`
      : `Attack ${preview.defenderName}`;
  combatForecastEl.append(head);

  /**
   * The siege beat this blow is, one sentence, present only when the targeted
   * hex holds a foreign city (`CombatForecast.cityPhase` — walls, then the
   * garrison, then a melee capture; user ruling, 2026-08-28). `cityPhaseLine`
   * (`controls.ts`) is the sentence itself — a pure formatter, tested on a
   * fixture rather than through this DOM card — so this file only prints
   * whatever it returns and never switches on the phase a second time.
   */
  const phaseLine = cityPhaseLine(preview.cityPhase, preview.capturesCityOnKill);
  if (phaseLine !== null) {
    const phase = document.createElement('p');
    phase.className = 'combat-phase';
    phase.textContent = phaseLine;
    combatForecastEl.append(phase);
  }

  /**
   * **One side of the fight, as a column** (Quiet Table, build stage 3; the
   * user: "lets make this more readable. Could we label the bottom as 'you'
   * vs 'them', and have the health bars appear under the unit it belongs
   * to"). Top to bottom: the side's word (`FORECAST_SIDE_WORDS`), the
   * unit's name under it, its effective strength over the lines it folds from,
   * and then the blow it takes, with the roll band, over the health bar it
   * would be left with and the health after the blow.
   *
   * Rule 5, and the card's job here is only to *print* it: `attackerLines` and
   * `defenderLines` come out of `planCombat` already folding to the numbers
   * above them, so nothing is summed on this side of the wall. A capture is the
   * one case with no strengths worth reading (nobody fights), and it returns
   * before this block.
   */
  function sideColumn(
    word: string,
    name: string,
    strength: number,
    lines: readonly { source: string; amount: number }[],
    tone: 'attacker' | 'defender',
    blow: { damage: number; min: number; max: number; hp: number; maxHp: number },
  ): HTMLElement {
    const column = document.createElement('div');
    column.className = `combat-strength is-${tone}`;

    const who = document.createElement('span');
    who.className = 'combat-strength-label';
    who.textContent = word;

    const unit = document.createElement('span');
    unit.className = 'combat-unit';
    unit.textContent = name;

    const figure = document.createElement('span');
    figure.className = 'combat-strength-figure';
    figure.textContent = strengthFigure(strength);

    const list = document.createElement('ul');
    list.className = 'combat-strength-lines';
    for (const line of lines) {
      const row = document.createElement('li');
      const source = document.createElement('span');
      source.textContent = line.source;
      const amount = document.createElement('span');
      amount.className = 'combat-strength-amount';
      amount.textContent = `${line.amount > 0 ? '+' : ''}${strengthFigure(line.amount)}`;
      row.append(source, amount);
      list.append(row);
    }

    // The blow this side takes, and the bar it is left with, under its own unit.
    const side = document.createElement('div');
    side.className = `combat-side ${tone === 'defender' ? 'is-dealt' : 'is-taken'}`;
    const damage = document.createElement('span');
    damage.className = 'combat-damage';
    // The band as a ± when it is symmetric enough to read that way, which the
    // roll band always is: a fixed fraction either side of the midpoint.
    const spread = Math.max(blow.damage - blow.min, blow.max - blow.damage);
    damage.textContent = spread > 0 ? `−${blow.damage} ±${spread}` : `−${blow.damage}`;
    const bar = document.createElement('span');
    bar.className = 'combat-bar';
    const fill = document.createElement('span');
    fill.className = 'combat-bar-fill';
    const left = Math.max(0, blow.hp - blow.damage);
    const share = (value: number): number => (blow.maxHp > 0 ? Math.round((value / blow.maxHp) * 100) : 0);
    fill.style.width = `${share(left)}%`;
    // The share about to be lost, butted right up against the surviving share,
    // so the bar reads left to right: kept, then going, then already gone.
    const loss = document.createElement('span');
    loss.className = 'combat-bar-loss';
    loss.style.left = `${share(left)}%`;
    loss.style.width = `${share(Math.min(blow.damage, blow.hp))}%`;
    bar.append(fill, loss);
    const after = document.createElement('span');
    after.className = 'combat-after';
    after.textContent = `${left}/${blow.maxHp}`;
    side.append(damage, after, bar);

    column.append(who, unit, figure, list, side);
    return column;
  }

  // The two one-sided blows, and they are **not** the same news. A civilian
  // changes hands; a laden caravan is destroyed where it stands and its cargo
  // carried to the attacker's nearest town. Both return before the columns for
  // the same reason (nobody fights, so there are no strengths worth reading),
  // and the wording is the only thing that tells a player which of the two the
  // piece in front of them is. `plundersUnit` is asked first because the
  // simulation decides it first: a caravan carrying a route is excluded from
  // `capturesUnit`, and an *unladen* trader is an ordinary civilian and is taken
  // like one (`planCombat`).
  if (preview.plundersUnit) {
    const note = document.createElement('p');
    note.className = 'combat-note';
    note.textContent = 'Plundered — the caravan is lost and its cargo taken';
    combatForecastEl.append(note);
    return;
  }
  if (preview.capturesUnit) {
    const note = document.createElement('p');
    note.className = 'combat-note';
    note.textContent = 'Captured — no fight';
    combatForecastEl.append(note);
    return;
  }

  // **You, then them**: the selected piece is always this seat's, so the
  // attacker's column is "You" and the target's is "Them". A ranged shot
  // with no counter leaves your bar whole and says so with a nought.
  const strengths = document.createElement('div');
  strengths.className = 'combat-strengths';
  strengths.append(
    sideColumn(
      FORECAST_SIDE_WORDS.you,
      preview.attackerName,
      preview.attackerStrength,
      preview.attackerLines,
      'attacker',
      {
        damage: preview.damageToAttacker,
        min: preview.damageToAttackerMin,
        max: preview.damageToAttackerMax,
        hp: preview.attackerHp,
        maxHp: preview.attackerMaxHp,
      },
    ),
    sideColumn(
      FORECAST_SIDE_WORDS.them,
      preview.defenderName,
      preview.defenderStrength,
      preview.defenderLines,
      'defender',
      {
        damage: preview.damageToDefender,
        min: preview.damageToDefenderMin,
        max: preview.damageToDefenderMax,
        hp: preview.defenderHp,
        maxHp: preview.defenderMaxHp,
      },
    ),
  );
  combatForecastEl.append(strengths);

  // Whatever is left to say once the two columns have said the rest. Terrain,
  // fortification, the ford and every flat bonus are **strength lines** now and
  // are printed under the side they belong to — repeating them here was the same
  // sentence twice, and worse, it was the same sentence with the reasons pooled
  // so a reader could not tell which side each one helped.
  const modifiers: string[] = [];
  if (preview.capturesCity) modifiers.push('would take the city');
  // The defender's own cards that change the damage (The Truce of God, The
  // Volley Fire). The figures above hold them, and no strength line can say them.
  for (const line of preview.damageTakenLines ?? []) {
    modifiers.push(`${line.source}: ${line.percent > 0 ? '+' : ''}${line.percent}% damage taken`);
  }
  if (modifiers.length > 0) {
    const note = document.createElement('p');
    note.className = 'combat-note';
    note.textContent = modifiers.join(' · ');
    combatForecastEl.append(note);
  }
}

/**
 * What the End Turn button says, and how loudly.
 *
 * The button is the one control pressed every single turn, so it is also the
 * cheapest place to tell the player there is something outstanding — before they
 * press it, rather than by bouncing them off it. Three things change together:
 *
 *   · the verb, which becomes the *job* rather than the outcome ("Choose
 *     production" is an instruction; "End Turn" is a result);
 *   · the style — vermilion primary only when the turn can actually end, and the
 *     quiet parchment otherwise, so "not ready" reads at a glance and the one
 *     loud button in the corner stays meaningful;
 *   · the tooltip, which is where Shift ⏎ is written down.
 *
 * A blocked press is never a refusal — it is the fastest way to get taken to the
 * thing you forgot — so the button is disabled for exactly one reason, and it is
 * not the player's: while the other empires are moving there is no press to
 * take. See `END_TURN_WORKING_LABEL` and `pressEndTurn`.
 *
 * Since batch UX4 the button also carries everything else that is waiting: a
 * badge counts it and a list opens on hover or focus (`src/ui/endTurnList.ts`,
 * where the label words `END_TURN_LABELS` and `PAUSE_LABELS` now live, so the
 * label and the list read one table). `showEndTurnState` writes all three.
 */

/**
 * What the button says while the seats nobody is sitting in take their turns.
 *
 * The empires, not the machine: the player is waiting on the *other players*,
 * which is a fact about the game rather than about the software, and it is the
 * sentence a first-time player already understands.
 */
const END_TURN_WORKING_LABEL = 'The others are moving…';

/**
 * True from the press until the bots have finished and this seat's own turn has
 * gone in — the one thing that can disable the button. Module-scope beside the
 * button it paints, because `showEndTurnState` is the single writer of that
 * corner and has to know which of the two stories it is telling.
 */
let endTurnWorking = false;
/** The two hops `pressEndTurn` yields through, held so a teardown can cancel. */
let endTurnRaf = 0;
let endTurnTimer = 0;
/**
 * Counts teardowns. An End Turn waiting on the bot worker remembers the value
 * it started under and does nothing when the reply arrives under another: the
 * game it was ending has gone.
 */
let endTurnGeneration = 0;
/**
 * Thrown by `onBeforeEndTurn` to stop the first, gate-reading call of
 * `controls.endTurn` just before the bots would play. See `endTurnBehindTheBots`.
 */
const BOTS_TO_THE_WORKER = Symbol('the bots play in the worker');

/**
 * End Turn's badge and waiting list, once `boot` has built them. A holder for
 * `meterCards`' reason: the list's rows go to the board through `controls`,
 * which needs a game, and `showEndTurnState` is declared before there is one.
 */
let endTurnList: EndTurnList | null = null;

function showEndTurnState(
  blocker: TurnBlocker | null,
  pause: StatecraftPause | null,
  rows: readonly WaitingRow[] = [],
): void {
  // **The working state outranks both.** A blocker read while the resolution is
  // running is a reading of a turn being resolved rather than one being played,
  // and there is nothing the player could answer with it anyway: the press has
  // been taken and the only true thing to say is what is happening. The badge
  // and the list go with it, for the same reason.
  if (endTurnWorking) {
    endTurnLabelEl.textContent = END_TURN_WORKING_LABEL;
    endTurnButton.classList.remove('btn-primary');
    endTurnButton.classList.add('btn-quiet', 'is-working');
    endTurnButton.disabled = true;
    endTurnButton.setAttribute('aria-busy', 'true');
    endTurnButton.title = 'The other empires are taking their turns';
    endTurnList?.render([]);
    return;
  }
  endTurnButton.classList.remove('is-working');
  endTurnButton.disabled = false;
  endTurnButton.removeAttribute('aria-busy');
  endTurnLabelEl.textContent = blocker
    ? END_TURN_LABELS[blocker.kind]
    : pause
      ? PAUSE_LABELS[pause]
      : 'End Turn';
  const waiting = blocker !== null || pause !== null;
  endTurnButton.classList.toggle('btn-primary', !waiting);
  endTurnButton.classList.toggle('btn-quiet', waiting);
  endTurnButton.title = blocker
    ? 'Something is still outstanding — press to go to it, or Shift-click to end the turn anyway'
    : 'End your turn (Enter)';
  endTurnList?.render(rows);
}

// --- renderer selection ----------------------------------------------------

type ArtMode = 'toon3d' | 'painted' | 'sprites' | 'flat';

/**
 * **The painted look is the game** (the user, 2026-09-15: "we can also make
 * the new lighting/renderer the default, set to the day lighting"). The toon
 * diorama it grew out of stays reachable as `?art=toon3d` — the frozen 2D
 * renderers as `?art=sprites` / `?art=flat` — for the harnesses and the study
 * pages that still compare against it.
 */
function artMode(): ArtMode {
  const art = new URLSearchParams(window.location.search).get('art');
  if (art === 'toon3d' || art === 'toon') return 'toon3d';
  if (art === 'sprites') return 'sprites';
  if (art === 'flat') return 'flat';
  return 'painted';
}

/** The daylight preset the painted look opens under: the sheet's `?light=`, else day. */
function daylightChoice(): string {
  return new URLSearchParams(location.search).get('light') ?? 'day';
}

/** Whether the board's motion stops when idle: the menu's option, kept as `?rest=1`. Off by default. */
function motionRestChoice(): boolean {
  return new URLSearchParams(location.search).get('rest') === '1';
}

/** Drops the canvases the chosen renderer will not draw into. */
function keepCanvases(keep: 'toon3d' | 'canvas2d'): void {
  const ids =
    keep === 'toon3d'
      ? ['layer-terrain', 'layer-overlay', 'layer-units']
      : ['layer-3d'];
  for (const id of ids) document.getElementById(id)?.remove();
}

/**
 * The 3D-only controls, under a "Display" heading in the game menu: shadows,
 * and on the painted board the time of day and stopping the motion when idle.
 *
 * They live in the game menu, with the other session-rare knobs, and are built
 * here rather than sitting in `index.html` because only one of the three
 * renderers has them at all. Shadows are exposed because they are the one
 * setting that can turn a smooth board into a slideshow on a weak GPU, and the
 * player is the only one who can tell whether they are worth it on theirs.
 *
 * The "Visual test" switches left the menu in batch SS9a (the user,
 * 2026-11-17: "lets get rid of the visual test section in the hamburger
 * menu"). The `?vtest=` URL option and the code behind it stay, for the flair
 * gallery's test scene and for developers. The developer tools that sat beside
 * them (the board benchmark, the stats line and the loading figures) show only
 * with `?profile`.
 */
function build3DPanel(renderer: Renderer3D): () => void {
  gameDisposers.push(() => menuExtrasEl.replaceChildren());
  const profiling = new URLSearchParams(location.search).has('profile');
  const heading = document.createElement('p');
  heading.className = 'eyebrow menu-heading';
  heading.textContent = 'Display';
  menuExtrasEl.append(heading);
  const row = document.createElement('div');
  row.className = 'row check';
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.id = 'shadows';
  toggle.checked = renderer.shadowsEnabled;
  const label = document.createElement('label');
  label.htmlFor = 'shadows';
  label.textContent = 'Shadows';
  row.append(toggle, label);
  menuExtrasEl.append(row);

  if (renderer.paintedEnabled) {
    const lightLabel = document.createElement('label');
    lightLabel.textContent = 'Time of day ';
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Time of day');
    for (const [value, name] of [['morning', 'Morning'], ['day', 'Daylight'], ['golden', 'Golden hour'], ['dusk', 'Dusk']]) {
      const option = document.createElement('option'); option.value = value!; option.textContent = name!; select.append(option);
    }
    select.value = daylightChoice();
    select.onchange = () => {
      renderer.setDaylight(select.value);
      const url = new URL(location.href); url.searchParams.set('light', select.value); history.replaceState(null, '', url);
    };
    lightLabel.append(select); menuExtrasEl.append(lightLabel);
    const resolutionRow = document.createElement('div');
    resolutionRow.className = 'row check';
    const reduced = document.createElement('input');
    reduced.type = 'checkbox';
    reduced.id = 'reduce-board-resolution';
    reduced.checked = renderer.reducedBoardResolutionEnabled;
    const resolutionLabel = document.createElement('label');
    resolutionLabel.htmlFor = reduced.id;
    resolutionLabel.textContent = 'Reduce board resolution';
    resolutionLabel.title = 'Draw fewer board pixels for smoother movement on high-resolution displays.';
    resolutionRow.append(reduced, resolutionLabel);
    menuExtrasEl.append(resolutionRow);
    reduced.onchange = () => {
      renderer.setReducedBoardResolution(reduced.checked);
      const url = new URL(location.href);
      if (reduced.checked) url.searchParams.set('boardResolution', 'reduced'); else url.searchParams.delete('boardResolution');
      history.replaceState(null, '', url);
    };
    // The option to stop the board's motion when idle (the user, 2026-11-17:
    // "Motion stopping after a few seconds is fine"). Off by default. It is
    // kept in the URL as `rest`, the way the time of day keeps `light`, so a
    // reload keeps it.
    const restRow = document.createElement('div');
    restRow.className = 'row check';
    const rest = document.createElement('input');
    rest.type = 'checkbox';
    rest.id = 'motion-rest';
    rest.checked = motionRestChoice();
    const restLabel = document.createElement('label');
    restLabel.htmlFor = 'motion-rest';
    restLabel.textContent = 'Stop the motion when idle';
    restLabel.title = 'The sea, the smoke, the birds and the sails stop after a few seconds with no input, and start again when you move the pointer or press a key. This saves power.';
    restRow.append(rest, restLabel);
    menuExtrasEl.append(restRow);
    renderer.setMotionRest(rest.checked);
    rest.onchange = () => {
      renderer.setMotionRest(rest.checked);
      const url = new URL(location.href);
      if (rest.checked) url.searchParams.set('rest', '1'); else url.searchParams.delete('rest');
      history.replaceState(null, '', url);
    };
    if (profiling) {
      const benchmark = document.createElement('button'), result = document.createElement('pre');
      benchmark.textContent = 'Benchmark full map'; result.id = 'terrain-benchmark-results';
      result.style.cssText = 'white-space:pre-wrap;max-height:260px;overflow:auto;font-size:10px';
      benchmark.onclick = async () => {
        benchmark.disabled = true; result.textContent = 'Measuring play zoom, overview and map seam…';
        try { result.textContent = JSON.stringify(await renderer.benchmarkTerrain(), null, 2); }
        finally { benchmark.disabled = false; report(); }
      };
      menuExtrasEl.append(benchmark,result);
      const movement = document.createElement('button');
      movement.textContent = 'Benchmark movement updates';
      movement.onclick = async () => {
        movement.disabled = true;
        try { result.textContent = JSON.stringify(await renderer.benchmarkMovementUpdates(), null, 2); }
        finally { movement.disabled = false; }
      };
      menuExtrasEl.append(movement);
    }
    if (new URLSearchParams(location.search).has('cityReview')) {
      const reviewLabel = document.createElement('label');
      const preview = document.createElement('input');
      preview.type = 'checkbox';
      preview.setAttribute('aria-label', 'Preview palisades');
      preview.onchange = () => renderer.setCityWallPreview(preview.checked);
      reviewLabel.append(preview, ' Preview palisades (visual only)');
      menuExtrasEl.append(reviewLabel);
    }
  }

  const loadingStats = document.createElement('pre');
  loadingStats.id = 'terrain-loading-results';
  loadingStats.style.cssText = 'white-space:pre-wrap;font-size:10px';
  if (profiling) menuExtrasEl.append(loadingStats);
  const stats = document.createElement('p');
  stats.id = 'stats';
  if (profiling) menuExtrasEl.append(stats);

  toggle.addEventListener('change', () => {
    renderer.setShadows(toggle.checked);
    report();
  });

  function report(): void {
    const s = renderer.stats;
    loadingStats.textContent = JSON.stringify(renderer.paintedBuildMetrics, null, 2);
    stats.textContent =
      `${s.tiles} tiles · ${s.instances} instances · ${s.drawCalls} draws\n` +
      `board build ${s.buildMs.toFixed(1)} ms` +
      (renderer.paintedEnabled ? ` · ${Math.round(s.triangles / 1000)}k triangles · ${s.shadowBakes} terrain shadow bake(s)` : '');
  }

  return () => {
    report();
    // One honest line per board, in the console as well as on the page — but a
    // frame late, because the draw-call count only means anything once a frame
    // has actually been drawn.
    const frame = requestAnimationFrame(() => {
      performance.mark('magisterludi:first-board-frame');
      const s = renderer.stats;
      console.log(
        `[magister-ludi 3d] ${s.tiles} tiles, ${s.instances} instances, ` +
          `${s.drawCalls} draw calls, board built in ${s.buildMs.toFixed(1)} ms`,
      );
      report();
    });
    if (takeOverGame === null) gameDisposers.push(() => cancelAnimationFrame(frame));
  };
}

/**
 * True while the board is being rebuilt after a lost WebGL context. Read by
 * `isInputBlocked`: the board underneath is not drawn, so it takes no input.
 */
let graphicsResetting = false;

/**
 * Why the page chose a plainer renderer than the one asked for, or null. Set by
 * `createRenderer`, said by `boot` once the board is up.
 */
let graphicsFallbackNotice: string | null = null;

// The 3D renderer (and the painted look's asset code behind it) is a dynamic
// import in `createRenderer`, so the landing does not wait for it. Fetched here
// once the landing is idle, so Begin usually finds it already downloaded.
const artAsked = artMode();
if (artAsked === 'painted' || artAsked === 'toon3d') {
  whenIdle(() => { import('./render3d/renderer3d').catch(() => undefined); });
}

async function createRenderer(
  mode: ArtMode,
  game: Game,
  firstSeat: number,
): Promise<{ view: MapView; report: () => void }> {
  // Asked before a 3D renderer is built, on a throwaway canvas. three.js r185
  // needs WebGL2, and the painted look renders into half-float targets: without
  // WebGL2 three threw and the landing printed its raw error, and without
  // half-float targets the painted board drew nothing at all, with no message
  // (WebGL audit 2026-10-06, finding 11). The toon look draws to the canvas and
  // needs no half-float targets, so it is the fallback for the second case.
  // There is no fallback for the first: the frozen 2D map has no fog of war and
  // would show the player the whole world, so the landing says why instead.
  if (mode === 'toon3d' || mode === 'painted') {
    const support = probeGraphics();
    if (!support.webgl2) {
      throw new Error('This browser cannot draw the game board. Turn on hardware acceleration in the browser settings, or try another browser.');
    } else if (mode === 'painted' && !support.floatTargets) {
      mode = 'toon3d';
      graphicsFallbackNotice = 'This graphics card cannot draw the painted board, so the game is showing the simpler 3D board.';
    }
  }
  if (mode === 'toon3d' || mode === 'painted') {
    keepCanvases('toon3d');
    bootEl.remove();
    // The controls sheet is written for every renderer at once; the lines that
    // only apply to the 2D pipelines go away when they are not the one running.
    for (const el of helpOverlayEl.querySelectorAll('[data-only="2d"]')) el.remove();
    // Loaded here rather than at the top of the file, so the landing page does
    // not wait for three.js and the renderer before it can show the title.
    const { Renderer3D } = await import('./render3d/renderer3d');
    const renderer = new Renderer3D(requireElement<HTMLCanvasElement>('layer-3d'), {
      painted: mode === 'painted',
      tiltOnZoom: true,
      reducedBoardResolution: new URLSearchParams(location.search).get('boardResolution') === 'reduced',
    });
    try {
      if (mode === 'painted') {
        await renderer.enablePaintedLook(daylightChoice());
        performance.mark('magisterludi:assets-loaded');
        // The board goes to the terrain worker here and comes back seconds
        // later, and for those seconds the main thread has nothing to do. P8's
        // attribution of the first drawn frame says what to do with them: hand
        // the GPU the atlases now, so the frame that finally draws the board is
        // not also the frame that uploads them. `Promise.all`, not two awaits —
        // a board build that fails while the atlases are still going must land
        // on this function's own catch rather than as an unhandled rejection.
        const terrain = renderer.preparePaintedMap(game.state.map, terrainBuildProgress);
        await Promise.all([terrain, renderer.warmTextures()]);
        performance.mark('magisterludi:terrain-ready');
        // And the board's shader programs, asked for while it is still out of
        // the scene: the GPU links them over the second or two `setGameState`
        // spends building the layers, instead of the first drawn frame waiting
        // on them.
        await renderer.warmPrograms();
      }
      // The seat the board will be shown to, before the first state: the layers
      // are then built once, for that seat's eyes. Without it the first build
      // drew every layer for the whole map, and the controls' first seat built
      // them all again a moment later (on the Giant map, about 25 s of the load,
      // the third render speed pass). The controls still send the seat; the
      // same seat again changes nothing.
      renderer.setFogSeat(firstSeat);
      renderer.setGameState(game.state);
      performance.mark('magisterludi:state-layers-built');
      if (mode === 'painted') await renderer.warmWalkerForPlay();
      const report = build3DPanel(renderer);
      report();
      return { view: renderer, report };
    } catch (error) {
      // A failed asset or board build never reaches the game's normal disposal
      // registry. Stop this renderer before the landing page offers a retry.
      renderer.dispose();
      throw error;
    }
  }

  keepCanvases('canvas2d');
  // The frozen 2D pipelines are imported only when `?art=` asks for one, so the
  // 3D game page does not load them (browser audit 2026-10-06, finding 9).
  const [{ Renderer }, { loadSprites }, { createFlatTileArtist, createTileArtist }] =
    await Promise.all([
      import('./render/renderer'),
      import('./render/sprites'),
      import('./render/tileVisuals'),
    ]);
  const artist =
    mode === 'flat' ? createFlatTileArtist() : createTileArtist(await loadSprites());
  bootEl.remove();
  const renderer = new Renderer(
    {
      terrain: requireElement<HTMLCanvasElement>('layer-terrain'),
      overlay: requireElement<HTMLCanvasElement>('layer-overlay'),
      units: requireElement<HTMLCanvasElement>('layer-units'),
    },
    artist,
    game.state.map,
  );
  try {
    renderer.setGameState(game.state);
    return { view: renderer, report: () => undefined };
  } catch (error) {
    renderer.dispose();
    throw error;
  }
}

// --- boot ------------------------------------------------------------------

/**
 * Builds the whole page around a first game: the renderer, the input layer, the
 * HUD and every panel. A failed Start releases its controls before a retry.
 *
 * `initial` is a game loaded from a save, when the first press was Continue or a
 * row in the load list rather than Start. It is the *only* difference a resumed
 * game makes to this function: everything below builds around whatever `game`
 * turns out to be, and the two paths rejoin at the bottom where the seat is
 * chosen.
 */
async function boot(initial: Game | null): Promise<void> {
  const subscriptions = new AbortController();
  const { signal } = subscriptions;
  gameDisposers.push(() => subscriptions.abort());
  let game: Game = initial ?? (await createGameAsync(currentConfig()));
  const { view: renderer, report } = await createRenderer(artMode(), game, initial === null ? 0 : resumeSeat(game.state));
  gameDisposers.push(() => renderer.dispose?.());
  // A lost WebGL context (a GPU switch, a driver update, memory pressure) does
  // not touch the game, so the renderer rebuilds the board from the state. The
  // loading sheet covers the board meanwhile and `isInputBlocked` holds the
  // controls. See `Renderer3D.recoverContext`.
  if ('setContextListener' in renderer) (renderer as Renderer3D).setContextListener({
    lost: () => { graphicsResetting = true; loading.begin('new'); },
    progress: (percent, stage) => loading.painted(percent, stage),
    restored: () => { graphicsResetting = false; loading.finish(); },
    failed: (error) => {
      graphicsResetting = false;
      loading.finish();
      console.error('[magister-ludi 3d] the board could not be rebuilt after a graphics reset', error);
      toasts?.show({
        turn: game.state.turn,
        text: 'The graphics could not be restored. Reload the page to keep playing; the game is saved every turn.',
      });
    },
  });

  /**
   * The seat chips: who is at the table, whose seat this client is playing
   * (outlined), and who has already ended their turn (faded, ticked).
   *
   * Clicking one is hot-seat play, kept as a development harness — hence the
   * deliberately unglamorous title text. Rebuilt wholesale on every panel
   * update because there are at most a dozen of them and a diff would be more
   * code than the elements.
   *
   * **`realPlayers`, never `state.players`.** The wild is a `Player` so that
   * combat and fog need no second implementation (design ledger, Entry XX), and
   * it is emphatically not somebody at the table: a chip for it sat in the top
   * bar of every solo game, ticked, as though the player were waiting on the
   * steppe to finish thinking. Every roster-shaped surface in the interface asks
   * the one register — this strip, the status line's waiting list, and the
   * Abacus's rods — so a seat kind that should not be listed (a city-state) is
   * excluded by its flag rather than by a third audit of this file.
   */
  function renderSeats(): void {
    const { state } = game;
    // The strip is the hot-seat harness's own — see `showsSeatStrip` — and is
    // extraneous information in the one-human game the product ships: the
    // current player is not something an ordinary game needs to announce.
    // Hidden rather than left empty, so it also gives the yield strip beside
    // it the room back.
    seatsEl.hidden = !showsSeatStrip(state);
    const localId = controls.localPlayerId();
    seatsEl.replaceChildren();
    if (seatsEl.hidden) return;

    for (const player of realPlayers(state)) {
      const done = hasEndedTurn(state, player.id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'seat';
      chip.classList.toggle('is-local', player.id === localId);
      chip.classList.toggle('is-done', done);
      chip.style.setProperty('--seat-color', player.color);
      const called = seatName(state, player.id);
      chip.textContent = done ? `${called} ✓` : called;
      // The seat's charge, ahead of its name. Heraldry is how a seat stops
      // being "the blue one" (art pass, W2), and the chip is the surface where
      // that matters most: a dozen of them sit in one strip at 11px, where the
      // twelve tinctures are the only thing telling them apart and four of them
      // are a shade of the same green. The mark is masked in `currentColor`
      // like every other drawn glyph in this interface, so it inherits the
      // chip's parchment ink and flips with it when the seat is done — which is
      // why the URI is asked for undecorated rather than in the seat's colour.
      const charge = document.createElement('span');
      charge.setAttribute('aria-hidden', 'true');
      charge.className = 'seat-charge';
      charge.style.setProperty(
        '--seat-charge',
        `url("${heraldryMarkDataUri(heraldryFor(player.id, player.charge))}")`,
      );
      chip.prepend(charge);
      chip.title = `dev: switch seat to ${called}`;
      // `setLocalPlayer` calls back into `updatePanel`, which rebuilds these
      // chips — including this one, mid-click. That is safe: the event has
      // already been delivered.
      chip.addEventListener('click', () => {
        if (player.id === controls.localPlayerId()) return;
        controls.setLocalPlayer(player.id);
        workBulletin.handover();
      });
      seatsEl.append(chip);
    }
  }

  function updateMapInfo(): void {
    const size = getMapSize(game.config.sizeName);
    infoMap.textContent = `${size.width} × ${size.height} (${game.config.sizeName})`;
    infoSeed.textContent = String(game.config.seed);
    // The tier is read from the state, which is where a loaded save keeps it.
    const tier = tierOf(game.state);
    infoTier.textContent = tierLine(tier);
    drawTierRules(infoTierRules, tier, 'short');
    infoTierRules.hidden = tier === 0;
  }

  /**
   * The faith lens's hover card. The shared component, in its plain dress plus
   * one modifier — a board card is laid on a diorama rather than on a panel, so
   * it carries its own lift in the stylesheet — and deliberately **not** sticky:
   * there is nothing in it to click, and a card that could take the pointer
   * would be a card standing between the player and the hex underneath it.
   */
  const faithInfo = createInfoCard({ signal, className: 'info-card is-board' });

  /**
   * The bottom-left context card: what the pointer is over, and what the game
   * has to say about the last order.
   *
   * It reads and never acts — the selection's verbs are on the unit sheet — and
   * it is *shown* rather than laid out, since the card is pinned to its corner
   * and only fades. A card that appears mid-hover never shifts anything the
   * player was reading. With nothing hovered and no message outstanding it fades
   * away entirely rather than sitting there full of em dashes.
   */
  // The advice panel: one line at the bottom centre while the pointer rests on a
  // hex the board recommends, for a settler's site or a worker's job.
  const advicePanel = mountAdvicePanel(contextEl.parentElement ?? document.body);
  gameDisposers.push(() => advicePanel.dispose());
  // Only the settler lens needs a colour key.
  const lensLegend = mountLensLegend(contextEl.parentElement ?? document.body);
  gameDisposers.push(() => lensLegend.dispose());
  function showLensLegend(): void {
    lensLegend.show(controls.boardLens());
  }

  function adviceUnder(hover: HoverInfo | null): Advice | null {
    if (!hover) return null;
    const seat = controls.localPlayerId();
    if (!isExploredBy(game.state, seat, hover.tile.col, hover.tile.row)) return null;
    const work = controls.workerAdviceAt(hover.tile.col, hover.tile.row);
    if (work) return adviceForWork(work);
    if (controls.boardLens() !== 'settler') return null;
    const reasons = siteReasons(game.state, seat, hover.tile);
    return reasons === null ? null : { kind: 'site', reasons };
  }

  function updateContext(hover: HoverInfo | null): void {
    advicePanel.show(adviceUnder(hover));
    showLensLegend();
    /**
     * Terra Incognita: the one place the naming bible's register (design-notes
     * Entry X) is allowed into the readout.
     *
     * A hidden tile answers with its name and nothing else — not its terrain,
     * not its yields, not what is standing on it. Picking still works normally
     * (fog is a mask, not a hole in the board), so a player may hover, click and
     * order a march into it; the card simply refuses to describe ground nobody
     * has been to. The phrase goes in the terrain slot and every other row is
     * *dropped* rather than dashed, which is the same rule the rest of the card
     * now keeps: unexplored ground has one thing to say about itself and says
     * exactly that.
     */
    if (hover && !isExploredBy(game.state, controls.localPlayerId(), hover.tile.col, hover.tile.row)) {
      setInfoRow(infoTerrain, 'Terra Incognita');
      clearInfoRows();
      // The one exception: a seat with The Scouts' Reports is shown every camp,
      // so the card names the camp and still says nothing about the ground.
      if (seatSeesEveryCamp(game.state, controls.localPlayerId()) && campAt(game.state, hover.tile.col, hover.tile.row)) {
        setInfoRow(infoOccupant, describeOccupant(game.state, controls.localPlayerId(), hover.tile));
      }
      showCombatForecast(controls.combatForecast());
      contextEl.classList.add('is-shown');
      // The one early return, so the faith card is taken down here too — a card
      // left standing over unexplored ground is the fog leaking through the
      // surface written to respect it.
      updateFaithCard(null, true);
      return;
    }
    if (hover) {
      const seat = controls.localPlayerId();
      const described = describeTile(hover.tile);
      setInfoRow(infoTerrain, described.terrain + (described.hills ? ' (hills)' : ''));
      setInfoRow(infoFeature, described.feature);
      // What water the hex touches, and it is deliberately its own row rather
      // than a clause on the terrain: "Grassland (hills)" is what the ground
      // *is*, and coast and fresh water are facts about what is next to it.
      setInfoRow(infoWater, describeWater(game.state, hover.tile));
      // Who holds the hex (Quiet Table, build stage 1): no row on free ground.
      setInfoRow(infoOwner, ownerNodes(describeOwner(game.state, seat, hover.tile)));
      // The settler lens's row, and the lens is the *placement* half of the
      // condition — asked of `boardLens` rather than of the menu, for the reason
      // the faith card asks it that way: picking a settler up raises this lens
      // without the menu, and that is the exact moment the row is for (the same
      // condition `siteRadiusCells` uses). The other half — may a city even
      // stand here — is `foundingCostRow`'s, because that one is a rule.
      setInfoRow(
        infoFounding,
        controls.boardLens() === 'settler'
          ? foundingCostRow(game.state, seat, hover.tile)
          : null,
      );
      // The recommendation is the advice panel's now (the bottom centre), so this row stays empty.
      setInfoRow(infoSite, null);
      // What is standing here, and — when the piece in hand would **trade
      // places** with one of them (`docs/flags.md` (ooooo), rule 3) — what the
      // right button would do about it. One row rather than a row of its own,
      // because it is a sentence about the pieces this row is already naming,
      // and it is `controls`' to say: the rules decide whether the swap is on
      // (`swapHint` → `planSwap`), never this readout.
      const standing = describeUnitsOn(game.state, seat, hover.tile);
      const swap = controls.swapHint();
      setInfoRow(
        infoUnit,
        swap === null ? standing : standing === null ? swap : `${standing} · ${swap}`,
      );
      showTileYields(game.state, seat, hover.tile);
      showTileResource(game.state, seat, hover.tile);
      setInfoRow(infoImprovement, describeImprovement(hover.tile, false));
      // And, with a city screen open, the take a click would make: "Take from
      // Sinope" over a hex another of this seat's towns owns inside the open
      // town's reach (`docs/flags.md` (aaaaaaa)). `controls` decides, through
      // the simulation's own list, as it does for the swap above.
      const occupant = describeOccupant(game.state, seat, hover.tile);
      const take = controls.takeHint();
      setInfoRow(
        infoOccupant,
        take === null ? occupant : occupant === null ? take : `${occupant} · ${take}`,
      );
    } else {
      setInfoRow(infoTerrain, null);
      clearInfoRows();
    }

    // Asked after the readout, because it is a question about the selection and
    // the pointer together rather than about the ground.
    const forecast = controls.combatForecast();
    showCombatForecast(forecast);
    // The guide's note about reading the odds, raised the first time a forecast
    // is actually on screen — not the first time a piece is selected, which is
    // a lesson about a card the player cannot see yet.
    if (forecast !== null) tutorial.note({ kind: 'event', event: 'combatForecast' });

    contextEl.classList.toggle('is-shown', hover !== null || !contextNoticeEl.hidden);

    // And the faith lens's own card, which is about the *town* under the pointer
    // rather than the ground. Last, and additive: the readout above keeps every
    // row it had. See `updateFaithCard`.
    updateFaithCard(hover, true);
  }

  /**
   * The faith lens's city card: the pressure ledger, laid beside the hex.
   *
   * The shared hover card (`infoCard`, non-sticky) raised against a bare
   * rectangle, because a hex has no DOM to hover — see `InfoCard.showAt`. It is
   * **anchored to the hex** and the tile readout is pinned to the corner, which
   * is the whole of why the two do not fight: they stack rather than replace,
   * and terrain, yields and what is standing there stay worth reading with the
   * lens up.
   *
   * Three conditions, all of them cheap, and the order is the cheap one first:
   * the lens on the *board* (`boardLens`, never `lens()` — a prophet raises it
   * without the menu), a town under the pointer, and a reading the seat is
   * allowed to have (`faithHoverReading` returns `null` for ground nobody has
   * walked).
   *
   * `rebuild` is the difference between the two callers. Hover and every state
   * change re-derive the card, because a pressure ledger changes with a road, a
   * site, a caravan and a conversion; the renderer's frame beat only *replaces*
   * it, so a camera pan repositions a card it has already composed rather than
   * folding forty towns' pressure sixty times a second.
   */
  let faithCard: { cityId: number; node: Node } | null = null;

  function updateFaithCard(hover: HoverInfo | null, rebuild: boolean): void {
    const city =
      hover === null || controls.boardLens() !== 'faith'
        ? undefined
        : cityAt(game.state, hover.tile.col, hover.tile.row);
    if (city === undefined) {
      faithCard = null;
      faithInfo.hide();
      return;
    }
    if (rebuild || faithCard === null || faithCard.cityId !== city.id) {
      const reading = faithHoverReading(game.state, city, controls.localPlayerId());
      if (reading === null) {
        faithCard = null;
        faithInfo.hide();
        return;
      }
      faithCard = { cityId: city.id, node: faithHoverCard(reading) };
    }
    // Where the hex landed on screen. `projectCell` is the 3D renderer's alone
    // (the frozen 2D pipelines simply have no card here, exactly as they have no
    // city banners), and a hex off the edge takes the card down rather than
    // pinning it to a viewport corner pointing at nothing.
    const at = renderer.projectCell?.(city.col, city.row) ?? null;
    if (at === null || !at.onScreen) {
      faithInfo.hide();
      return;
    }
    const node = faithCard.node;
    faithInfo.showAt({ left: at.x, top: at.y, right: at.x, bottom: at.y }, () => node);
  }

  /**
   * The message line inside the context card: move mode while it is armed, a
   * refused order for a beat and a half, or a guidance line End Turn's blocker
   * pointed the player at. `kind` is the difference between a "no" the player
   * did not ask for and everything else in this slot — only a refusal flashes;
   * `'guide'` reads with the same calm styling `'mode'` already has (`controls.ts`
   * module docblock's three-way split).
   */
  function showNotice(text: string | null, kind: NoticeKind): void {
    const flinches = text !== null && kind === 'reject';
    contextNoticeEl.hidden = text === null;
    contextNoticeEl.textContent = text ?? '';
    contextNoticeEl.classList.toggle('is-reject', flinches);
    // Cleared here as well as re-armed below: the class used to survive its own
    // animation, so a combat line arriving after a refusal inherited the
    // refusal's flinch — visible now that this slot carries news as well as no.
    if (!flinches) contextNoticeEl.classList.remove('is-flashing');
    // Restart the flash even when the same refusal arrives twice in a row: two
    // identical "no"s should look like two.
    if (text !== null && kind === 'reject') {
      contextNoticeEl.classList.remove('is-flashing');
      void contextNoticeEl.offsetWidth;
      contextNoticeEl.classList.add('is-flashing');
    }
    updateContext(renderer.getHover());
  }

  /**
   * Everything derived, after anything at all. `selected` is not read here —
   * the unit sheet asks `controls` for the live selection itself, so a caller
   * that has no unit to hand (the End Turn button, a city panel edit) cannot
   * accidentally blank a panel that should still be up.
   */
  /**
   * The two meter notes — taught the first time it hurts, never in advance
   * (the pamphlet ruling, 2026-09-03; the pamphlet carries the cursory
   * version). A meter in deficit is a standing fact about the empire, exactly
   * as an enemy in sight is a standing fact about the board, so it takes
   * Swept on the commit funnel, gated on the note
   * still being wanted so a read note costs a boolean, and read off the
   * meters' own folds so the card cannot disagree with the chip it explains.
   */
  function noteMeterPain(): void {
    const seat = controls.localPlayerId();
    if (tutorial.wantsTip('unhappy') && readMeter(game.state, seat, 'happiness').total < 0) {
      tutorial.note({ kind: 'event', event: 'happinessDeficit' });
    }
    if (tutorial.wantsTip('overreach') && readMeter(game.state, seat, 'authority').total < 0) {
      tutorial.note({ kind: 'event', event: 'authorityOverrun' });
    }
  }

  let movePanelFrame = 0;
  let movePanelTimer = 0;
  function cancelMovePanel(): void {
    if (movePanelFrame) cancelAnimationFrame(movePanelFrame);
    if (movePanelTimer) clearTimeout(movePanelTimer);
    movePanelFrame = 0;
    movePanelTimer = 0;
  }
  gameDisposers.push(cancelMovePanel);

  /** Let the browser submit the first walking frame before computing the empire totals. */
  function refreshAfterMove(): void {
    if (movePanelFrame || movePanelTimer) return;
    movePanelFrame = requestAnimationFrame(() => {
      movePanelFrame = 0;
      movePanelTimer = window.setTimeout(() => {
        movePanelTimer = 0;
        updatePanel(controls.selectedUnit(), renderer.getHover());
      }, 0);
    });
  }

  function updatePanel(_selected: Unit | null, hover: HoverInfo | null): void {
    cancelMovePanel();
    renderSeats();
    updateLensMenu();
    // Cities change on almost everything — founding, growth, production, a seat
    // change — so every view of them is refreshed wherever the main panel is,
    // the empire's per-turn totals in the top bar included. The strip writes
    // the turn line too (who the turn is waiting for included) and the renown
    // and bead figures.
    civYields.render();
    // The empire panel and its drawer change on the same facts the strip above
    // just read: research, the draft meter, what is owed, and the Supply counts
    // (ground changing hands, a unit built or lost, a row queued and a bargain
    // signed all move a copy). It watches `state.revision` and the seat itself,
    // so the pointer moves that also reach this function cost two comparisons.
    empireDrawer?.render();
    // The commission chips, on the same beat and the same fingerprint.
    commissionRail?.render();
    // The drawer's research section changes with the seat, with the science
    // rate and with every completed tech; the star chart writes it, so it
    // refreshes wherever the rest of the HUD does.
    techTree?.render();
    // The bots' ranking for the suggestions: a request only when the seat's
    // key has moved (a new turn, research chosen, a build queued or bought),
    // so a pointer move costs one short string. See `suggestionRanker.ts`.
    if (suggestionsOn) suggestionRanker?.want(game.state, controls.localPlayerId());
    // The chronicle changes with the seat too — each has its own — so the badge
    // and any open list are re-read here rather than only when something is
    // announced.
    notifications?.refresh();
    diplomacyOffers?.refresh();
    banners.refresh();
    // The tags are about the open city and the treasury, both of which this
    // pass has just re-read; they draw nothing at all unless buy mode is up.
    priceTags.refresh();
    // The faith lens's plates, on the same beat and for the same reason: they
    // are about the towns and the tide this pass has just re-read, and they draw
    // nothing at all unless the faith lens is the one on the board. Selection,
    // the lens menu and every accepted command all land here, which is the whole
    // set of things that can raise, lower or change them.
    faithMarks.refresh();
    // And the Trade screen, for the price tags' reason: it is about the
    // routes and the towns this pass has just re-read. It draws nothing at all
    // unless it is open, so this costs a boolean when it is not.
    trade?.refresh();
    // The leader's record, on the Trade screen's terms exactly: it is about the
    // books this pass has just re-read — its ledger changes every time a yield
    // does — and it draws nothing at all unless it is open.
    leaderSheet?.refresh();
    // The standings, on the leader sheet's terms exactly: every row of the
    // score is a reading of the state this pass has just re-read, and the sheet
    // draws nothing at all unless it is open.
    victory?.refresh();
    cityPanel.render();
    unitPanel.render();
    // Whether the turn may end is derived from the same state as everything
    // else on this list — a unit that just moved, a queue that just filled, a
    // technology just chosen — so it is recomputed in the same one place.
    // The whole list, read once: its first item is the label, the rest are the
    // badge and the hover list (batch UX4), so the three cannot disagree.
    const blockers = controls.endTurnBlockers();
    const pause = statecraftPause(game.state, controls.localPlayerId());
    showEndTurnState(blockers[0] ?? null, pause, waitingRows(game.state, blockers, pause));
    // The guide's two halves of this beat. The selection is a *signal* — the
    // opening sequence's second step is "select your settler", and the caravan's
    // note is raised by picking one up — and it is read here rather than pushed
    // from `controls` because this is the one place that runs after every kind
    // of change to what is selected. The reposition is Entry XLVII's rule
    // applied to a card that hangs off a panel: the unit sheet and the city
    // screen are rebuilt on the commit path, so a highlight anchored to one has
    // to be re-measured on the same beat or it points at where the panel was.
    tutorial.note({ kind: 'select', unit: controls.selectedUnit()?.type ?? null });
    tutorial.refresh();

    updateContext(hover);
  }

  // --- lifecycle ------------------------------------------------------------

  /**
   * Turn announcements. Created before `controls` because `controls` reports
   * into it: a resolved turn is announced to the seat that is about to play it,
   * and a harness seat hop says whose chair you have just been moved to.
   */
  const splash = createTurnSplash(turnSplashEl);
  gameDisposers.push(() => splash.dispose());

  /**
   * The discovery card. Created before `controls` for `splash`'s reason: the
   * controls report into it, both when a march claims a site and when End Turn
   * finds the offer still unanswered.
   */
  const offerCard = createOfferCard(offerOverlayEl, {
    /**
     * The chip that leads back, raised and lowered by the card's own phase.
     *
     * One callback rather than a poll, and read off `'hidden'` rather than off
     * "is the overlay up": an offer that has been *taken* reports `'none'` here
     * and takes the chip down with it, which is the case a hand-rolled
     * `!isOpen` would have got exactly backwards.
     */
    onPhase: (phase) => {
      offerReturnEl.hidden = phase !== 'hidden';
      // An offer on screen is news: the open cards close under it, and a sheet
      // behind it stays (`screenRegistry.ts`, rule 2).
      if (phase === 'shown') screens.opening('offer');
      // An offer is the one genuinely blocking surface, so bead news that
      // arrived under it has been waiting. Every phase change is a chance for
      // the screen to have cleared; `pumpBeadNews` answers that itself.
      pumpBeadNews();
    },
  });
  gameDisposers.push(() => offerCard.dispose());
  offerReturnEl.addEventListener('click', () => offerCard.reopen(), { signal });
  offerCardHolder = offerCard;

  /**
   * The Triumph sheet. Declared here for the offer card's reason exactly — the
   * controls report into it — and held in the module-level `triumphSheet` so
   * that `isInputBlocked` and `showLanding`, both written before any game
   * exists, can find it.
   */
  triumphSheet = createTriumphModal(triumphOverlayEl, {
    // A bead earned in the same resolution is standing behind this sheet. See
    // `pumpBeadNews`, which is where the whole of that ordering lives.
    onClosed: () => pumpBeadNews(),
  });
  gameDisposers.push(() => triumphSheet?.dispose());

  /**
   * The bead sheet — the Triumph sheet's twin, over the Bead Race's own news
   * (`beadModal.ts`). Declared here for that sheet's reason exactly.
   */
  beadSheet = createBeadModal(beadOverlayEl, {
    // The next bead, or the table the age just turned face up.
    onClosed: () => pumpBeadNews(),
    // The 3D frame on the sheet (2026-11-18): the Abacus screen's own rows, and
    // the seat whose rod the new bead slides onto. Asked when a sheet is drawn,
    // which is always after `controls` exists. The age is the plaque's numeral,
    // as the top bar prints it.
    table: () => ({ rows: abacusRows(), seat: controls.localPlayerId(), age: shownAge(game.state).age }),
  });
  gameDisposers.push(() => beadSheet?.dispose());

  /**
   * The age plate (batch SS7, `agePlate.ts`): news, raised by `pumpBeadNews`
   * when the world's age turns over, and once as a new game's opening plate.
   * Closing it lets the wager sheet behind it come up. Closing the opening
   * plate also begins the pamphlet and the tutorial (`openNewGame`).
   */
  agePlate = createAgePlate({
    overlay: agePlateOverlayEl,
    onOpen: () => screens.opening('agePlate'),
    onClosed: () => {
      const opening = afterOpeningPlate;
      afterOpeningPlate = null;
      opening?.();
      pumpBeadNews();
    },
  });
  gameDisposers.push(() => agePlate?.dispose());
  pumpNews = pumpBeadNews;

  /**
   * The wonder plate (stage 4 of the Council and In play board,
   * `wonderPlate.ts`): news, raised by `pumpBeadNews` when one of the local
   * seat's towns finishes a wonder. Closing it flies the wonder to the In play
   * door (frame A2), and lets the news behind it come up.
   */
  wonderPlate = createWonderPlate({
    overlay: wonderPlateOverlayEl,
    onOpen: () => screens.opening('wonderPlate'),
    onClosed: (reading, from) => {
      landWonder(reading, from);
      pumpBeadNews();
    },
  });
  gameDisposers.push(() => wonderPlate?.dispose());

  /**
   * The Opus close (batch SS7, `opusClose.ts`): raised by `onVictory` for a game
   * the Magnum Opus closed. It opens on the painted ending page. "See the
   * Abacus" runs the Abacus page, and when its beats end, or a key cuts them
   * short, the standings rise. "Back to the title" is the standings' own path
   * to the landing (`showLanding`).
   */
  opusClose = createOpusClose({
    overlay: opusCloseOverlayEl,
    onOpen: () => screens.opening('opusClose'),
    onFinished: () => victory?.open(),
    toTitle: () => showLanding(),
  });
  gameDisposers.push(() => opusClose?.dispose());



  /**
   * The header line for an offer dealt wider than the table deals: the fold's
   * own lines, signed.
   *
   * `explainOfferSize` (`src/sim/statecraft.ts`) is the one evaluator all four
   * drafts ask how many cards to deal, and this prints everything in it past the
   * base — "+1 · Wonder · The Oracle", "−1 · the table's limit of 5". The
   * wording is the simulation's label and the sign is the interface's, which is
   * the same bargain every breakdown in this HUD strikes: no sentence is
   * invented here that the card does not already say.
   *
   * Re-derived at the moment the card is shown rather than stored on the offer,
   * and that is not a contradiction of "an offer is drawn once": the *cards* are
   * the deal and they were drawn when it opened. This is an explanation of a
   * number that has already been spent, and re-asking it can only ever produce
   * the sentence that dealt them.
   */
  function wideningLines(kind: OfferKind): string[] {
    const lines = explainOfferSize(game.state, controls.localPlayerId(), kind);
    return lines
      .slice(1)
      .map((line) => `${line.delta > 0 ? '+' : ''}${line.delta} · ${line.source}`);
  }

  /**
   * **This page's one dispatcher**, and the register test's whole subject.
   *
   * The board has a funnel of its own (`commit` in `controls.ts`) and two
   * screens dispatch for themselves through `controls.reportCommand` — but the
   * page itself sends a dozen commands that belong to no board and no screen:
   * the hands an offer card answers, the sheets raised by the End Turn blocker,
   * the rails at the foot of a pile. Every one of those used to go straight to
   * `dispatch` and then to the seat-replacing `refresh`, which reached **neither**
   * reporter, and the cost of that was exact: a command issued there produced no
   * shared news at all, so a wonder finished by a rite's hammers, a caravan
   * plundered inside somebody else's resolution, or a game *won* by a faith
   * purchase went by without a word (`docs/flags.md` (mmmmmm)). The silence used
   * to be deferred — the next reported command said it late — and the victory
   * sheet's once-guard turned it permanent.
   *
   * So: one funnel, and it is deliberately the **reporting** seam rather than
   * the board's. `reportCommand` is what a screen that dispatches for itself
   * calls (its own docblock says why: routing these through `commit` would fire
   * the sighting poll and a dozen other readings a second time, and two of the
   * things in that list raise a modal — from inside the callback of a modal that
   * is raising the next one itself).
   *
   * The repaint is `controls.repaint()`, which is `refresh`'s mid-game twin and
   * leaves the chair alone. `refresh()` here was a standing bug of its own: it
   * means "the game object was replaced", and it seated the client back at the
   * first chair every time a player picked a card.
   */
  function send(command: Command): CommandResult {
    const result = dispatch(game, command);
    controls.reportCommand(command, result);
    if (result.ok) controls.repaint();
    return result;
  }

  /** What the offer card wants for one of its two answers. */
  type AnswerControl = { label: string; figure: string; note: string; disabled?: boolean; purse?: string };

  /** Each button shows the price and refusal for the bank it will spend. */
  function rerollControl(seat: number, kind: RerollKind, currency: RerollCurrency): AnswerControl | undefined {
    const player = playerById(game.state, seat);
    if (!player || rerollKindFor(player) !== kind) return undefined;
    if (kind !== 'belief' && !rerollDoorOpen(game.state, seat)) return undefined;
    if (currency === 'gold' && !goldMayRedraw(game.state, seat)) return undefined;
    const price = explainRerollCost(game.state, seat, kind, currency);
    // A free reroll is the same action in either bank.
    if (currency === 'gold' && price.total === 0) return undefined;
    const problem = rerollError(game.state, seat, currency);
    const label = currency === 'gold' ? 'Reroll with gold' : 'Ask again';
    const figure = price.total === 0 ? 'free' : `${price.total}${YIELD_GLYPH[currency]}`;
    if (problem) return { label, figure, note: problem, disabled: true };
    const bank = currency === 'gold' ? player.gold : player.faithPool;
    const note = price.lines.map(line => `${line.amount} · ${line.source}`).join(' · ');
    return {
      label, figure, note: note || 'The first reroll of this hand is free.',
      purse: `You have ${countFigure(Math.floor(bank))} ${currency}.`,
    };
  }

  function rerollControls(seat: number, kind: RerollKind) {
    const reroll = rerollControl(seat, kind, 'faith');
    const goldReroll = rerollControl(seat, kind, 'gold');
    return { ...(reroll && { reroll }), ...(goldReroll && { goldReroll }) };
  }

  /** Dispatches a reroll and puts the hand it dealt back on the sheet. */
  function rerollOffer(seat: number, again: () => void, currency: RerollCurrency): void {
    const result = send({ type: 'rerollOffer', playerId: seat, currency });
    if (!result.ok) controls.guide(`☞ ${result.error}`);
    statecraft?.refresh();
    if (!hasEndedTurn(game.state, seat)) again();
  }

  /**
   * Puts the local seat's pending offer on screen, if it has one.
   *
   * The offer is read off the *state* rather than passed in, so the card can
   * never show a hand one command out of date, and every figure on it comes from
   * `explainDiscoveryOption` — the same `plan…` functions that will settle it.
   * What this function adds is the one thing the simulation deliberately does not
   * say: the glyph. `YIELD_GLYPH` is the interface's table (`ui/figures.ts`), so
   * "+20⚙ to Uruk" is composed here and the sim keeps saying *which voice and
   * how much*.
   */
  function showDiscoveryOffer(): void {
    const seat = controls.localPlayerId();
    const player = playerById(game.state, seat);
    const offer = player?.pendingDiscovery;
    if (!offer) return;
    // The guide's note about ruins, raised where the card is — the trigger is
    // "this screen opened", which is a moment the interface already has, and
    // never a poll (`tutorial.ts`).
    tutorial.note({ kind: 'event', event: 'discoveryOffer' });

    const options = explainDiscoveryOffer(game.state, seat, offer).map((payoff, index) => {
      const parts: string[] = [];
      if (payoff.yield !== null) {
        parts.push(`+${payoff.amount}${YIELD_GLYPH[payoff.yield]}`);
        if (payoff.cityName !== null) parts.push(`to ${payoff.cityName}`);
      }
      if (payoff.unitName !== null) {
        parts.push(`A free ${payoff.unitName}${payoff.cityName !== null ? ` in ${payoff.cityName}` : ''}`);
      }
      const option: OfferOption = {
        title: payoff.name,
        dress: () => draftFace(discoveryPrint(payoff), index),
        payoff: parts.join(' '),
        flavor: payoff.flavor,
      };
      // "completes Granary" / "grows to 4" / "completes Mining" — the whole
      // point of a windfall settling instantly, said before the choice.
      if (payoff.completes !== null) {
        option.note = payoff.completes.startsWith('size ')
          ? `grows to ${payoff.completes.slice('size '.length)}`
          : `completes ${payoff.completes}`;
      }
      if (payoff.warning !== null) option.warning = payoff.warning;
      return option;
    });

    offerCard.show(
      {
        kind: 'discovery',
        note: offer.kind==='ruins' ? undefined : tutorial.hint('discovery','Exploring a site gives you one reward. Compare the cards, then take one.'),
        eyebrow: 'Discovery',
        title: discoveryKindDef(offer.kind).name,
        back: () => offerBackNode('sun'),
        options,
        widening: wideningLines('discovery'),
      },
      (index) => {
        // Checked, like every pick (the offer-loop bug of 2026-08-30).
        const result = send({ type: 'chooseDiscovery', playerId: seat, optionIndex: index });
        if (!result.ok) controls.guide(`☞ ${result.error}`);
      },
    );
    if (offer.kind==='ruins' && tutorial.hint('ruins','Ancient ruins')) showRuinsIntro(offerOverlayEl);
  }

  /**
   * The Reform button of an Order hand (`Offer.reform`), or nothing when the
   * seat has no higher tier to open. Greyed, with the reducer's own reason, while
   * an earlier government waits to be chosen.
   */
  function reformControl(seat: number, player: Player): Pick<Offer, 'reform'> {
    const next = nextTierOf(game.state, player);
    // A free hand can open while the seat already pays for its next tier.
    if (next === null || deckUpgradeOf(game.state, player) !== null) return {};
    // A hand that already gave a card buys no upgrade. Its other answer is to close it.
    if (player.statecraft.pendingOrder?.picksLeft !== undefined) return {};
    const cost = deckUpgradePrice(next);
    const blocked = reformError(game.state, seat);
    const after = draftCostAfterReform(game.state, player);
    const now = nextDraftCost(game.state, player);
    // Tier V keeps the price of a draft, so there is nothing to compare.
    const prices =
      after === now ? '' : ` Your next draft then costs ${after.toLocaleString('en-US')} culture. It costs ${now.toLocaleString('en-US')} now.`;
    return {
      reform: {
        label: `Upgrade decks to Tier ${BAND_NUMERAL[next]}`,
        note: blocked ?? `${reformNote(next, governmentsAtTier(next).length > 0)}${prices}`,
        cost: cost.toLocaleString('en-US'),
        ...(blocked === null ? {} : { disabled: true }),
      },
    };
  }

  /** Sends the Reform and shows what it opens: the new tier's governments. */
  function reformSeat(seat: number): void {
    const result = send({ type: 'reform', playerId: seat });
    if (!result.ok) controls.guide(`☞ ${result.error}`);
    statecraft?.refresh();
    if (!hasEndedTurn(game.state, seat)) showStatecraftOffer();
  }

  /**
   * Puts whatever Statecraft owes the local seat on screen — a draft, a
   * Doctrine, or the banked government triple.
   *
   * **One function for three offers**, in the order they can be outstanding, and
   * that is the whole reason the offer card was written generic (`offerCard.ts`,
   * "the shape of that gesture"): a Statecraft draft is a discovery's card at a
   * different scale, and the two dressings differ by a `weight` and the words.
   *
   * Every clause a card prints is `describeCard` at the level the empire would
   * hold it — the same function the Statecraft screen prints, so a card reads
   * identically on the offer that dealt it and in the collection afterwards.
   * The upgrade option is the one place two levels are shown at once: it prints
   * the *current* face and the deepened one, because "widen or deepen" is not a
   * question a player can answer without both.
   */
  function showStatecraftOffer(): void {
    const seat = controls.localPlayerId();
    const player = playerById(game.state, seat);
    if (!player) return;
    const sc = player.statecraft;

    if (sc.pendingOrder !== undefined) {
      // The first draft lesson explains placing Orders in chairs. A saved
      // game can open on a permanent Doctrine or a charter instead.
      tutorial.note({ kind: 'event', event: 'statecraftOffer' });
      const offer = sc.pendingOrder;
      const sheet = cardImpactSheet(game.state, seat);
      const options: OfferOption[] = offer.options.map((id, index) => {
        const charter = charterOfferParts(game.state, seat, id);
        const scaler = scalerFace(game.state, seat, id);
        return {
          title: orderDef(id).name,
          payoff: orderPayoff(id),
          dress: () => draftFace(orderPrint(id), index),
          flavor: orderDef(id).flavor,
          progress: commissionCounters(game.state, seat, id),
          ...(scaler === null ? {} : { scaler }),
          ...(charter.stamp ? charter : cardStamp(seat, { kind: 'order', id }, sheet)),
        };
      });
      offerCard.show(
        {
          note: tutorial.orderNote(game.state, seat),
          kind: 'order',
          eyebrow: 'The Council',
          title: offer.picksLeft === undefined ? 'Choose an Order' : 'Take one more Order',
          ...(offer.picksLeft === undefined && cardPicksPerHand(game.state, seat) > 1 && options.length > 1
            ? { note: 'You take two cards from each hand. You pay for the hand once.' }
            : {}),
          // A half-taken hand (The Estates General) can be left as it is.
          ...(offer.picksLeft === undefined ? {} : {
            note: 'You may take one more card from this hand.',
            pass: {
              label: 'Take no more',
              figure: 'Close the hand',
              note: 'Close this hand and leave the other cards. It costs nothing.',
            },
          }),
          options,
          back: () => offerBackNode('sun'),
          widening: wideningLines('order'),
          ...reformControl(seat, player),
          // **The third answer** (2026-09-06): faith buys another hand. Absent
          // for a seat whose calendars have not opened the door — see
          // `rerollControl`.
          ...rerollControls(seat, 'order'),
        },
        (index) => {
          // The result is *checked* (the deployed bug of 2026-08-30): a refused
          // pick used to re-deal the same card forever with no word said — the
          // one reachable case being a seat that Shift-ended its turn with the
          // draft still up, which the reducer refuses until the next turn.
          const chosen = offer.options[index];
          const result = send({ type: 'chooseOrder', playerId: seat, optionIndex: index });
          if (result.ok && chosen) tutorial.took(chosen);
          if (!result.ok) controls.guide(`☞ ${result.error}`);
          statecraft?.refresh();
          // A pick can uncover the next thing owed — a banked charter dealt on
          // the same tier — so the chain is offered rather than left waiting
          // behind a blocker the player has to press twice. Never for a seat
          // whose turn is over: the blocker re-deals the card next turn, and
          // re-showing it to a seat that cannot answer is the loop the bug was.
          if (!hasEndedTurn(game.state, seat)) showStatecraftOffer();
        },
        () => {
          const result = send({ type: 'passOrderHand', playerId: seat });
          if (!result.ok) controls.guide(`☞ ${result.error}`);
          statecraft?.refresh();
          if (!hasEndedTurn(game.state, seat)) showStatecraftOffer();
        },
        (currency) => rerollOffer(seat, showStatecraftOffer, currency),
        () => reformSeat(seat),
      );
      return;
    }

    // **A waiting Doctrine offer comes before a banked government** (batch
    // C3). The reducer refuses an adoption while one waits, because the
    // adoption's own offer would be written over it, so the chain shows the
    // Doctrine first and the charter after it is answered. In the usual order
    // the two never wait together: the Doctrine offer opens on the adoption.
    if (sc.pendingDoctrine !== undefined) {
      const offer = sc.pendingDoctrine;
      offerCard.show(
        {
          kind: 'doctrine',
          eyebrow: 'Doctrine draft',
          title: 'Choose a doctrine',
          note: tutorial.hint('doctrine','Choose a permanent effect. It needs no chair. Passing ends this draft without an Order.') ??
            'A Doctrine is permanent and needs no chair. Pass to give up this offer.',
          takeVerb: 'Adopt',
          back: () => offerBackNode('crown'),
          weight: 'heavy',
          widening: wideningLines('doctrine'),
          // **The Doctrine hand may be asked again, at twice the Order price**
          // (ruling q, 2026-09-07) — the same ladder, the same door, the same
          // lifetime count, and the doubling printed as a line of the fold.
          ...rerollControls(seat, 'doctrine'),
          // **The pass** (batch C3: *"the player takes one or passes"*). It
          // spends the offer for nothing.
          pass: {
            label: 'Pass',
            figure: 'No Doctrine',
            note: 'Take no Doctrine from this offer. Nothing is spent, and the Doctrines on it stay unheld.',
          },
          options: offer.options.map((id, index) => {
            const face = doctrineFaceOf(id);
            return {
              title: doctrineDef(id).name,
              dress: () => draftFace(doctrinePrint(id), index),
              payoff: face?.payoff ?? 'permanent doctrine',
              note: describeCard(id).map((clause) => clause.text).join(' · '),
              flavor: doctrineDef(id).flavor,
              // A deck's Doctrine wears its deck's suit and its deck's ink; a
              // pre-rework row keeps its archetype thread's emblem. See
              // `doctrineFaceOf`.
              ...(face === null
                ? cardFace(doctrineDef(id))
                : { line: face.line, emblem: face.emblem, lineName: face.lineName }),
              ...cardStamp(seat, { kind: 'doctrine', id }),
            };
          }),
        },
        (index) => {
          // The result is *checked* (the deployed bug of 2026-08-30): a refused
          // pick used to re-deal the same card forever with no word said — the
          // one reachable case being a seat that Shift-ended its turn with the
          // draft still up, which the reducer refuses until the next turn.
          const result = send({ type: 'chooseDoctrine', playerId: seat, optionIndex: index });
          if (!result.ok) controls.guide(`☞ ${result.error}`);
          statecraft?.refresh();
          if (!hasEndedTurn(game.state, seat)) showStatecraftOffer();
        },
        () => {
          // Checked like every answer, and refused for the same one reachable
          // reason: a seat that Shift-ended its turn with the offer still up.
          const result = send({ type: 'skipDoctrineOffer', playerId: seat });
          if (!result.ok) controls.guide(`☞ ${result.error}`);
          statecraft?.refresh();
          if (!hasEndedTurn(game.state, seat)) showStatecraftOffer();
        },
        (currency) => rerollOffer(seat, showStatecraftOffer, currency),
      );
      return;
    }

    if (sc.pendingGovernment !== undefined) {
      const offer = sc.pendingGovernment;
      offerCard.show(
        {
          kind: 'government',
          eyebrow: `Tier ${BAND_NUMERAL[offer.tier as Band]} · Government`,
          title: 'Choose a government',
          // The consequences, said before the choice rather than discovered
          // after it. This is the one irreversible pick in the game. One short
          // line at the foot, beside the button, as frame 7 draws it.
          note: tutorial.hint('government','Compare chair types. Adoption is final, clears every seal and opens one Doctrine draft. Orders without a matching chair return to your collection.') ??
            'This choice is final. Your Orders keep their chairs where they still fit. ' +
            'The rest move to free chairs, or go back to your collection. ' +
            'Every seal lifts, and then you are offered Doctrines of this tier.',
          weight: 'heavy',
          // The government's banners lie on the crown's back, and the player adopts one.
          back: () => offerBackNode('crown'),
          takeVerb: 'Adopt',
          ...governmentHand,
          options: offer.options.map((id) => ({
            ...governmentPrint(id, chairLayoutUnder(game.state, seat, id)),
            // The charter's stamp carries the **re-seating**: adoption lays
            // the new chairs out and re-seats the cards that fit them (batch
            // C2, `reseatCouncil`), so the figure is the new law with the
            // cards it keeps, minus the old law. That is the honest reading
            // of the one irreversible pick in the game.
            ...cardStamp(seat, { kind: 'government', id }),
          })),
        },
        (index) => {
          // The council before the adoption, kept so the notice after it can
          // say what moved and what went back to the collection (batch C2b).
          // The command's result does not carry that, so it is worked out
          // here from the two councils (`councilChange`).
          const before = [...(playerById(game.state, seat)?.statecraft.slots ?? [])];
          // The result is *checked* (the deployed bug of 2026-08-30): a refused
          // pick used to re-deal the same card forever with no word said — the
          // one reachable case being a seat that Shift-ended its turn with the
          // draft still up, which the reducer refuses until the next turn.
          const result = send({ type: 'adoptGovernment', playerId: seat, choiceIndex: index });
          if (!result.ok) controls.guide(`☞ ${result.error}`);
          else {
            const after = playerById(game.state, seat)?.statecraft;
            if (after) {
              controls.announce(
                adoptionWords(governmentDef(after.government).name, councilChange(before, after.slots), slotTypesOf(after)),
                { openStatecraft: true },
              );
            }
          }
          statecraft?.refresh();
          if (!hasEndedTurn(game.state, seat)) showStatecraftOffer();
        },
      );
      return;
    }
  }

  /**
   * **The arrival's flight** (frame A2): the piece just taken flies in its own
   * form from where it was chosen to the corner panel's In play door. The
   * door's count and dot are held back while it flies, and land with it. With
   * less motion there is no flight and the count and the dot change at once.
   */
  function flyToInPlay(seat: number, key: string, from: DOMRect | null): void {
    const entry: InPlayEntry | undefined = inPlayLayout(game.state, seat)
      .stacks.flatMap((stack) => stack.entries)
      .find((piece) => piece.key === key);
    if (entry === undefined) return;
    const rect = from ?? new DOMRect(window.innerWidth / 2 - 103, window.innerHeight / 2 - 100, 206, 200);
    inPlayFlights += 1;
    empireDrawer?.refreshInPlay();
    let landed = false;
    const land = (): void => {
      if (landed) return;
      landed = true;
      inPlayFlights = Math.max(0, inPlayFlights - 1);
      empireDrawer?.refreshInPlay();
    };
    flyToDoor(topFormNode(entry, undefined), rect, document.getElementById('quick-inPlay'), land, wantsMotion());
    // A flight the page never finishes (a hidden tab) still lands.
    window.setTimeout(land, ARRIVAL_FLIGHT_MS + 400);
  }

  /**
   * Raises the Triumph sheet over these awards: `controls`' `onTriumphs`, and
   * the wonder plate's fallback when a wonder's plate cannot be shown.
   */
  function raiseTriumphSheet(awards: readonly TriumphAward[]): void {
    // News: the open cards close under the sheet. Both callers hand over a
    // list with something in it, so there is always a sheet to raise.
    screens.opening('triumph');
    triumphSheet?.show(
      awards.map((award) => {
        // `art` is declared optional and no row carries one yet; the day a
        // row does, this reads it with no second pass here.
        const row: { text: string; epigram: string; art?: string } = triumphDef(award.id);
        return {
          name: award.name,
          text: row.text,
          epigram: row.epigram,
          pays: award.pays,
          art: row.art ?? null,
        };
      }),
    );
  }

  /**
   * **The wonder lands in In play** (frame A2): after its plate closes, the
   * wonder flies from where the plate drew it to the corner panel's In play
   * door, and the door's count and dot, held back since the wonder was
   * finished, land with it. With less motion there is no flight.
   */
  function landWonder(reading: WonderPlateReading, from: DOMRect | null): void {
    let landed = false;
    const land = (): void => {
      if (landed) return;
      landed = true;
      inPlayFlights = Math.max(0, inPlayFlights - 1);
      empireDrawer?.refreshInPlay();
    };
    if (from === null) {
      land();
      return;
    }
    flyToDoor(topFormNode(reading.entry, reading.plate), from, document.getElementById('quick-inPlay'), land, wantsMotion());
    // A flight the page never finishes (a hidden tab) still lands.
    window.setTimeout(land, ARRIVAL_FLIGHT_MS + 400);
  }

  /**
   * Puts the local seat's belief offer on screen, if it has one.
   *
   * `showStatecraftOffer`'s third sibling, and the same generic card
   * (`offerCard.ts`) in a **votive** dress: three gods, each with its axis in
   * the mono eyebrow, what it does in the note, and its aphorism at the foot.
   * It wears the **heavy** frame the Doctrine and the charter wear, and for
   * exactly their reason — a belief is permanent, unconvertible, and the one
   * thing in this system that cannot be taken back.
   *
   * Every clause is `describeCard`, the same function the Religion screen
   * prints, so a god reads identically on the card that dealt it and in the
   * pantheon afterwards. The picture is the belief's arched window
   * (`beliefWindowNode`), the one its tablet shows on the Faith sheet and on
   * the In play screen. It is never one of the Statecraft deck's seven marks: a
   * belief joins no Statecraft line, so lending it one would say something
   * untrue.
   *
   * **It is dealt like a card, because it is one** (the ruling of 2026-09-05,
   * `docs/flags.md` note 10: the card animations belong on the religion cards
   * too). The votive hand is a tarot hand — the tall frame, the backs, the
   * stagger, the turn-over, the stamp counted at the pick — for the reason the
   * Order draft is: three cards are dealt from a bag, read, and one is taken.
   * Nothing here declares that; the picture is what `offerCard.ts` reads.
   */
  function showReligionOffer(): void {
    const seat = controls.localPlayerId();
    const player = playerById(game.state, seat);
    const offer = player?.pantheon.pending;
    if (!offer) return;
    tutorial.note({ kind: 'event', event: 'religionOffer' });

    offerCard.show(
      {
        // **The eyebrow is the bag.** One `chooseBelief` answers three drafts
        // now (`BeliefOffer.pool`), and they are three different decisions
        // wearing one card: a god is your identity, a follower belief is what
        // your followers pay you, an enhancer is how far they spread. The word
        // for each is `beliefOfferEyebrow`'s, which is the screen that houses
        // them — one table, both surfaces, exactly as `AXIS_MARK` is.
        kind: 'belief',
        back: () => offerBackNode('sun'),
        eyebrow: beliefOfferEyebrow(offer.pool),
        // **Two wordings, one per bag.** There was a third, for an offer dealt
        // *in place of* a god handed back, and it went with `BeliefOffer.givenBack`
        // on 2026-09-06 — nothing writes that field any more, so both sentences
        // were unreachable and a screen that carries a line the game cannot show
        // is a screen nobody can check.
        title:
          offer.pool === undefined
            ? 'Name what your people keep'
            : `Name what ${foundedReligion(game.state, seat)?.name ?? 'your faith'} teaches`,
        note: offer.pool === undefined
          ? 'A god stays with your empire. Its belief lasts all game. The Augur is spent either way.'
          : (tutorial.hint(offer.pool+'Belief',offer.pool === 'follower'
            ? 'This benefits every city that follows your religion, even a rival’s. The Prophet spends a charge either way.'
            : 'An enhancer changes how your faith spreads. It benefits the holy city’s owner. The Prophet spends a charge either way.')
            ?? 'This belongs to your religion, not to your empire. The prophet’s charge is spent either way.'),
        weight: 'heavy',
        widening: wideningLines('belief'),
        // **Every belief hand may be asked again once for nothing, and then for
        // faith** (the user, 2026-09-06, evening) — the ladder's and a prophet's
        // alike, priced on the hand's own ladder (`explainBeliefRerollCost`),
        // reset with the next hand, separate from the Order draft's lifetime
        // count. The control prints the *next* asking's price, so the rise is
        // visible before the click. Only while no paid hand is outstanding,
        // because one verb answers them all and it answers the paid ones first
        // (`rerollKindFor`) — a button that said "free" and then spent faith on
        // an Order or a Doctrine hand would be lying about which hand it was
        // rerolling. `beliefRerollControl` asks that question itself.
        ...rerollControls(seat, 'belief'),
        options: offer.options.map((id, index) => {
          const def = beliefDef(id);
          return {
            // What kind of thing this is, in the mono eyebrow, exactly where an
            // Order's slot word goes — one table with the compact face on the
            // Religion screen (`beliefCardType`), so a belief reads the same on
            // the card that dealt it and in the pantheon afterwards.
            payoff: beliefCardType(offer.pool),
            title: def.name,
            note: describeCard(id).map((clause) => clause.text).join(' · '),
            flavor: def.flavor,
            // The painting is the same one used by the Faith and In play tablets.
            dress: () => draftFace(beliefPrint(id, offer.pool), index),
            // The accent key, resolved by `style.css`'s axis block — the same
            // `--line-ink` mechanism a Statecraft card's line uses, so a votive
            // card and an Order card are painted by one rule.
            line: def.axis,
            ...cardStamp(seat, { kind: 'belief', id }),
          };
        }),
      },
      (index) => {
        // Where the chosen card was, for its flight to In play (frame A2).
        const picked = document.activeElement instanceof HTMLElement ? document.activeElement.closest('.offer-option') : null;
        const from = picked?.getBoundingClientRect() ?? null;
        // Checked, like every pick (the offer-loop bug of 2026-08-30).
        const result = send({ type: 'chooseBelief', playerId: seat, optionIndex: index });
        if (!result.ok) controls.guide(`☞ ${result.error}`);
        // Which shelf the pick lands on is the *offer's* answer, never this
        // card's (`settleBeliefChoice`): an offer that names a pool belongs to
        // the religion, one that names none to the pantheon. So the line is read
        // back off whichever shelf it went to, rather than off the pantheon and
        // silently nothing for two drafts in three.
        const pool = offer.pool;
        const mine = foundedReligion(game.state, seat);
        const taken =
          pool === undefined
            ? playerById(game.state, seat)?.pantheon.beliefs.slice(-1)[0]
            : pool === 'follower'
              ? mine?.follower.slice(-1)[0]
              : // Both pools are lists now (`Religion.enhancer`, schema 29), so
                // "what was just taken" is the last of whichever shelf it landed
                // on — one reading rather than two.
                mine?.enhancer.slice(-1)[0];
        if (taken !== undefined) {
          // The chronicle keeps this one and the toast stack does not: a belief
          // is a permanent fact about the empire, worth a line somebody can
          // scroll back to, and the player has just watched themselves choose it
          // — a toast telling them what they picked a moment ago is noise.
          notificationLog.push(seat, {
            turn: game.state.turn,
            text:
              pool === undefined
                ? `Your people keep ${beliefDef(taken).name}.`
                : `${mine?.name ?? 'Your faith'} teaches ${beliefDef(taken).name}.`,
          });
          notifications?.refresh();
          // A pantheon god or an enhancer belief lands in In play (frame A2);
          // a follower belief pays the towns that follow it and is not a piece.
          if (result.ok && pool !== 'follower') flyToInPlay(seat, `belief:${taken}`, from);
        }
        religion?.refresh();
        // **The founding's second draft.** A prophet spent on founding opens two
        // belief drafts, and the second is *drawn* the moment the first is
        // answered (`PlayerPantheon.owed`, `payBeliefDebt`) — so by the time the
        // pick above returns there may already be another hand on the seat. The
        // card is raised again off the state rather than off a flag, which is
        // the same reading `prophetAct` and the End Turn blocker take, so a
        // debt that could not be paid simply raises nothing.
        if (playerById(game.state, seat)?.pantheon.pending !== undefined) {
          showReligionOffer();
        }
      },
      undefined,
      (currency) => rerollOffer(seat, showReligionOffer, currency),
    );
  }


  /**
   * Puts the local seat's great-person offer on screen, if it has one.
   *
   * `showReligionOffer`'s fourth sibling, and the same generic card
   * (`offerCard.ts`) in a **roster** dress: three names from the age's roster,
   * the family in the mono eyebrow, the legacy's clauses under the name, the
   * epigram at the foot and the kernel — why anybody remembers them — smaller
   * still beneath it.
   *
   * It is a tarot face, deliberately: a great person *is* a card from a deck
   * (`anyCardDef` answers for one, and its legacy is written in the same
   * vocabulary an Order's is), the roster is shared by every seat and consumed
   * on the pick, and the deal's turn-over is the gesture that says so. It is
   * **not** heavy-framed, unlike the Doctrine and the charter: those two are
   * irreversible *choices about your own law*, while a name another empire takes
   * first is simply gone — the weight there would be dread rather than warning.
   *
   * Every clause is `describeCard`, the same function the Statecraft collection
   * prints, so a legacy reads identically on the card that dealt it and in the
   * ledger afterwards — and a **deferred** half prints struck through in its own
   * greyed line rather than being joined into a sentence that would claim it.
   *
   * **Every card here wears the flourish, and none wears a number** (the
   * uniformity ruling, `docs/history/doctrine-ideas.md` — "recruit is a promise"). This
   * is the one tarot offer in the game that passes no `cardStamp`, and it is
   * deliberate rather than an omission: a great person's legacy does not reach
   * any ledger until they are *spent*, which happens turns later on a verb the
   * player has not chosen yet, so a per-turn figure printed at the deal would be
   * a promise about a moment that has not been decided. It also dissolved a real
   * asymmetry — a legacy written as flat yields showed a stamp while a legacy
   * written as a combat rule showed the flourish, and the hand read as though
   * the first were the stronger card. What sells a name is the epigram, the
   * kernel and the clauses; the number arrives at the ceremony
   * (`greatPersonCeremony.ts`), which is when it becomes true.
   */
  function showGreatPersonOffer(): void {
    const seat = controls.localPlayerId();
    const player = playerById(game.state, seat);
    const offer = player?.greatPersonOffer;
    // An empty offer is what a spent roster leaves behind for one instant
    // (`settleRenownWindfall`); it blocks nothing and there is nothing to show.
    if (!offer || offer.options.length === 0) return;
    tutorial.note({ kind: 'event', event: 'greatPersonOffer' });

    offerCard.show(
      {
        kind: 'greatPerson',
        eyebrow: 'Great People',
        title: 'Who will serve you?',
        note: tutorial.hint('greatPerson','Compare the act and the lasting work. You keep the legacy either way.'),
        takeVerb: 'Recruit',
        back: () => offerBackNode('laurel'),
        widening: wideningLines('greatPerson'),
        // **A name may be asked for again, at twice the Order price** (ruling q,
        // 2026-09-07) — one ladder with the Order and the Doctrine drafts, so
        // asking here makes the next asking of any of the three dearer. A hand
        // dealt narrow (The Academy's scholars, bought with faith) is dealt
        // narrow again: `GreatPersonOffer.family` travels with it.
        ...rerollControls(seat, 'greatPerson'),
        options: offer.options.map((id, index) => {
          const def = greatPersonDef(id);
          const option: OfferOption = {
            // The family, in the mono eyebrow — the one fact that decides both
            // verbs, so it is the first thing read.
            payoff: def.family,
            title: def.name,
            dress: () => draftFace(recruitmentPrint(id), index),
            notes: describeCard(id).map((clause) =>
              clause.deferred === true ? { text: clause.text, deferred: true } : { text: clause.text },
            ),
            flavor: def.epigram,
            footnote: def.kernel,
            // The accent is the **tier**, not the family: what a player is
            // choosing between is a game-defining card with a malice, a
            // generically strong one and a situational one, and that is the
            // question the colour should be answering. The family is already
            // said in the eyebrow and drawn in the emblem.
            line: TIER_ACCENT[def.tier],
            lineName: TIER_NAME[def.tier],
            emblem: cardLineMarkUrl(FAMILY_EMBLEM[def.family]),
            // No stamp — see the docblock. Every card in this hand wears the
            // flourish, and the legacy's figure is counted at the spend.
          };
          return option;
        }),
      },
      (index) => {
        const taken = offer.options[index];
        const result = send({ type: 'chooseGreatPerson', playerId: seat, optionIndex: index });
        if (!result.ok) controls.guide(`☞ ${result.error}`);
        else if (result.greatPersonOfferRefreshed) controls.guide(`☞ ${result.greatPersonOfferRefreshed}`);
        else if (taken !== undefined) announceRecruit(seat, taken);
        statecraft?.refresh();
      },
      undefined,
      (currency) => rerollOffer(seat, showGreatPersonOffer, currency),
    );
  }

  /**
   * The line a recruitment gets, and the camera that goes with it.
   *
   * Composed **after** the dispatch and read off the board, because the piece is
   * the thing worth looking at and it did not exist a moment ago: the reducer
   * mints it in the capital through `createUnit` (`settleGreatPersonChoice`), so
   * asking the state where it stands is asking the one authority on the matter.
   * A recruit with **nowhere to stand** — an empire with no cities, which is a
   * seat about to be eliminated — still gets its line, without a pan.
   *
   * The chronicle keeps it and the toast shows it, unlike a belief's line
   * (`showReligionOffer`), and the difference is that a belief lands nowhere: a
   * great person is a *piece*, and "where did they appear" is a thing a player
   * needs told once.
   *
   * The plain voice, deliberately. "Archimedes joins Crimson's court" is a
   * flourish the naming bible allows a splash and not the record of a fact.
   */
  function announceRecruit(seat: number, id: Parameters<typeof greatPersonDef>[0]): void {
    const def = greatPersonDef(id);
    const piece = game.state.units.find(
      (unit) => unit.ownerId === seat && personOf(unit) === id,
    );
    if (piece) {
      tutorial.recruited(piece, select => {
        if (select && controls.selectPiece(piece.id)) controls.panTo({ col: piece.col, row: piece.row });
        pumpNews();
      });
    }
    controls.announce(`${def.name} has been recruited`, {
      ...(piece ? { cell: { col: piece.col, row: piece.row } } : {}),
      mark: 'greatPerson',
      news: def.name,
    });
  }

  /*
   * The tier accents, the tier names and the family emblems used to be three
   * tables here. They are `src/ui/greatPersonFace.ts`'s now — the ceremony and
   * the Reliquary print the same face, and "what colour is a defining person"
   * may have exactly one answer.
   */

  /**
   * How a card is *drawn*: its accent key, its emblem and the line's name.
   *
   * Spread into an `OfferOption` rather than assembled inside the card, because
   * `offerCard.ts` holds the line that no simulation type crosses its boundary —
   * it is handed a picture and a key. The lookup that turns a `CardLine` into
   * either is `ui/cardLine.ts`, which is the interface's one opinion about what
   * a thread looks like; this is only the place the two meet.
   *
   * **The archetype thread answers for the two classes that have no deck** —
   * a Doctrine and a government — and for nothing else since U1. (A
   * government is offered on its banner now, `governmentOfferFace`.) An Order is
   * drawn as the A3 face since batch C1 (`orderSuitFace`, `ui/deckBadges.ts`),
   * because every row written after the decks rework carries `line: 'none'`
   * and this would give all four hundred of them the same lozenge.
   */
  function cardFace(def: Parameters<typeof lineOf>[0]): Partial<OfferOption> {
    const id = lineOf(def);
    return { line: id, emblem: cardLineMarkUrl(id), lineName: CARD_LINE_NAME[id] };
  }

  /**
   * What a card on this offer would be **worth**, as the stamp reads it.
   *
   * The seam between `explainCardImpact` (the empire's ledger read twice) and
   * `offerCard.ts`'s strings-and-numbers boundary — one adapter, spread into the
   * option exactly as `cardFace` is. Absent when the card has nothing to say,
   * which is what leaves the flourish standing rather than printing a nought.
   *
   * Asked **once, when the offer opens**, and never again while it is on screen:
   * the answer is a fact about the board at the moment of the deal, and a card
   * whose number moved while the player was reading it would be a different card
   * from the one they were dealt.
   */
  function cardStamp(seat: number, subject: CardImpactSubject, sheet?: CardImpactSheet): Partial<OfferOption> {
    const reading = stampReading(explainCardImpact(game.state, seat, subject, sheet));
    return stampIsEmpty(reading) ? {} : { stamp: reading };
  }

  /**
   * The rolling autosave, written after every turn resolution.
   *
   * Declared before `controls` because the hook it hangs off is one of that
   * object's callbacks; it reaches back into `controls` for its one warning,
   * which is safe because a callback cannot fire before the thing that owns it
   * exists.
   */
  const autosave = createAutosaver({
    storage: saveStorage,
    onWarn: (message) => {
      // Once per session, by construction (see `createAutosaver`) — so this is
      // allowed to use the loud slot rather than only the console.
      console.warn(`[magister-ludi] ${message}`);
      controls.announce(message);
      refreshResumeRow();
    },
    // The write now happens in an idle task after the turn, so a landing shown
    // in between is brought up to date when it lands.
    onSaved: () => refreshResumeRow(),
  });

  /**
   * One row of the lens menu.
   *
   * Three fields, and the split between them is what each is *for*:
   *
   *   · `label` is the lens's **name** — the row's heading and, alone, the word
   *     the bar button wears. It stays short for that second reader;
   *   · `hint` is the platform tooltip, with the digit appended;
   *   · `legend` is the **key to the drawing** — what a wash means, what a ring
   *     means — printed under the row only while that lens is up. A key nobody
   *     is looking at the board through is a paragraph in a menu.
   *
   * There was a fourth, `tail`: a clause printed after an em dash where a lens
   * could say what question it answers. Only the faith row ever carried one, so
   * what it actually did was make that row *look different from the other two*
   * for no reason a player could name (user, 2026-08-28). A row is a name; the
   * sentence a lens is worth belongs in the tooltip, which every row already
   * has, and the key belongs under the row it is the key to. Removed rather
   * than left unused, because an optional field with no reader is an invitation
   * to make one row odd again.
   */
  interface LensOption {
    mode: LensMode;
    label: string;
    hint: string;
    legend?: string;
  }

  /**
   * The lens menu's rows, in the order they are shown: the exclusive lens
   * choices the menu below builds buttons for, and — via `controls`'s
   * `lensOrder` — the one source of order the number-key hotkeys read
   * (`lensForDigit` in `controls.ts`). Declared before `controls` for exactly
   * that: the wiring needs the order, and a second copy of this list for the
   * hotkeys to read would be the very mapping this shape is meant to avoid.
   */
  const LENS_OPTIONS: LensOption[] = [
    { mode: 'none', label: 'None', hint: 'The board as it is' },
    {
      mode: 'settler',
      label: 'Settler',
      hint: 'Where a city may go, by its water. Light red is land that takes no city',
    },
    {
      mode: 'explorer',
      label: 'Explorer',
      hint: 'Ruins and barbarian camps you have found: gold is a ruin, red is a camp',
    },
    // The third, appended rather than inserted — which is all a new lens costs,
    // because the digit hotkey is `lensOrder`'s position rather than a mapping
    // of its own (`lensForDigit`). It used to be the one lens no piece raised;
    // since 2026-08-28 a prophet or an augur raises it exactly as a settler
    // raises its own (`lensForSelection` in `controls.ts`).
    {
      mode: 'faith',
      label: 'Faith',
      hint: 'Whose faith is winning, and where: each hex in its founder’s ink',
      // The one lens whose drawing has three marks in it, so it is the one that
      // needs a key. Two clauses do the real work: the tide acts on *towns*, so
      // a player who sees blank steppe does not assume the lens is broken — and
      // the town is where the reading is, so the last clause points at the
      // gesture that gives it (`faithHover.ts`).
      legend:
        'wash = the founder’s ink, darker is stronger; tight ring = holy site; ' +
        'unclaimed ground is blank because the tide acts on towns; ' +
        'hover a city for its pressure',
    },
  ];

  /**
   * Whether the board's keys are off: something in front of the board owns the
   * keyboard. Named and hoisted above `createGameControls` so the `H`, `W` and
   * `E` hotkeys (wired below, standalone rather than through `controls.ts`'s
   * own keydown switch — see that wiring's comment) defer to the same guard
   * rather than growing a second copy of it.
   *
   * The surfaces are the screen registry's (rule 4 in `screenRegistry.ts`):
   * every screen and every piece of news blocks the keys while it is up, and a
   * card does not. A new screen joins by being registered; there is no second
   * list here to forget. Three things that are not surfaces block them too.
   */
  function isInputBlocked(): boolean {
    return (
      // While the other empires take their turns in the bot worker the page
      // keeps drawing, but the board takes no orders: the turn has been
      // pressed, and an order now would land after the gates were read.
      endTurnWorking ||
      !landingEl.hidden ||
      graphicsResetting ||
      tutorial.showingRecruit ||
      screens.blocksInput()
    );
  }

  /**
   * Is there a sheet in front of the player right now?
   *
   * Deliberately **narrower** than `isInputBlocked`: that one answers "may a
   * hotkey fire", and a full-window screen the player opened themselves says no
   * to it. This one answers "would a new sheet land on top of something", and a
   * screen is not something news has to wait for — the star chart cannot be
   * open at a hand-over anyway (End Turn is gated on the same guard), and a
   * player reading the Beads table when their bead arrives should get the sheet.
   */
  function newsBlocked(): boolean {
    return (
      tutorial.showingRecruit ||
      (warDispatch?.isOpen ?? false) ||
      !landingEl.hidden ||
      offerCard.isOpen ||
      (triumphSheet?.isOpen ?? false) ||
      (beadSheet?.isOpen ?? false) ||
      (agePlate?.isOpen ?? false) ||
      (wonderPlate?.isOpen ?? false) ||
      (opusClose?.isOpen ?? false) ||
      (victory?.isOpen ?? false) ||
      confirmCard.isOpen ||
      missionChooser.isOpen ||
      (townSheet?.isOpen ?? false) ||
      (pactCard?.isOpen ?? false)
    );
  }

  /**
   * The Abacus's rods: one per seat, read off the live roster rather than off
   * a snapshot, and off `realPlayers`, for `renderSeats`' reason. `beads` is
   * `Player.beads` itself, the earned record in the order it was earned. The
   * Abacus screen and the Opus close (batch SS7) string the same rods.
   */
  const abacusRows = (): AbacusRow[] =>
    realPlayers(game.state).map((player) => ({
      playerId: player.id,
      name: seatName(game.state, player.id),
      // The diorama ink, not the panel colour: the label swatch belongs to the
      // same table the frame is standing on. Same call the pieces make.
      color: playerPieceColor(player.color, player.id),
      beads: player.beads,
    }));

  /**
   * Raises the next piece of Bead Race news, if the screen is clear.
   *
   * **The queue discipline the Triumph sheet has inside itself, one level up**,
   * because these two moments live on two different surfaces: an award is a
   * sheet (`beadModal.ts`) and an age opening is the wager offer
   * (`wagerOffer.ts`). Awards go first — a bead is
   * *yours* and the table is the world's — and the age's list is raised only
   * once every sheet behind it has been proceeded past, so the player reads one
   * thing at a time.
   *
   * Called from every seam that clears a sheet: the two modals' `onClosed`, the
   * offer card's phase, and the report itself. Nothing polls, and news that
   * arrives while something is up simply waits for the next call.
   */
  function pumpBeadNews(): void {
    if (newsBlocked()) return;
    if (pendingBeadNews.length > 0 && beadSheet) {
      const news = pendingBeadNews;
      pendingBeadNews = [];
      screens.opening('bead');
      beadSheet.show(news);
      return;
    }
    // **The age plate first** (batch SS7): the numeral, the age's name and the
    // seat's deeds, in front of the wager sheet that the plate's line
    // announces. Its own close calls back here, so the wager sheet follows.
    // The game's seed picks its set of paintings (`agePaintings.ts`).
    if (pendingAgePlate !== null && agePlate) {
      const age = pendingAgePlate;
      pendingAgePlate = null;
      agePlate.show(agePlateReading(game.state, controls.localPlayerId(), age, game.config.seed));
      return;
    }
    // **The age's own page is the wager offer** (`wagerOffer.ts`): Hermes and
    // the age's wagers. The Abacus page, behind the bead figure in the top bar,
    // `A` and `V`, shows every claim once it is made.
    //
    // Raised only for a seat that still owes the table an answer, which is
    // `firstBlocker`'s own reading: a hot-seat player who has already staked
    // does not want the sheet again on their way past.
    if (pendingBeadAge !== null && wagerSheet) {
      pendingBeadAge = null;
      const seat = controls.localPlayerId();
      if (milestonePickNeeded(game.state, seat)) wagerSheet.open();
      return;
    }
    // **The census, last of the four** (batch C1, `docs/wager.md` §10). Raised
    // only for a seat that has not read it, which is `censusBlocker`'s own
    // reading and the wager's rule one sheet over: a hot-seat player walking
    // past a page they have already closed does not want it again.
    if (pendingCensus !== null && censusSheet) {
      pendingCensus = null;
      const seat = controls.localPlayerId();
      if (censusBlocker(game.state, seat) !== null) censusSheet.open();
      return;
    }
    // **The wonder plate, last** (stage 4 of the Council and In play board):
    // the seat's own wonder, one page each, oldest first. Its close calls back
    // here. A wonder In play no longer lists (its town has changed hands since)
    // is skipped, and its held door lands at once. Its Triumph then has no
    // plate to be drawn on, so it gets the Triumph page it would have had.
    while (pendingWonders.length > 0 && wonderPlate) {
      const next = pendingWonders.shift()!;
      const reading = wonderPlateReading(game.state, controls.localPlayerId(), next.building, next.cityId, next.turn, next.triumph);
      if (reading === null) {
        inPlayFlights = Math.max(0, inPlayFlights - 1);
        empireDrawer?.refreshInPlay();
        if (next.triumph !== null) {
          raiseTriumphSheet([next.triumph]);
          return;
        }
        continue;
      }
      wonderPlate.show(reading);
      return;
    }
  }

  /**
   * **The bots think in a worker** (`src/ui/botTwin.ts`; browser performance
   * audit 2026-10-06, findings 2 and 8). Started with the game so the worker
   * has loaded the rules before the first End Turn. Where there is no worker
   * the bots play on this thread exactly as before.
   */
  const botTwin = createBotTwin();
  gameDisposers.push(() => botTwin.dispose());
  let backgroundPlansEnabled = false;
  const allowBotPreparation = new URLSearchParams(location.search).get('botPrep') !== 'off';
  const botPreparation = createBotPreparationScheduler(
    () => botTwin.prepare(game),
    () => endTurnWorking || controls.handOverPending(),
  );

  function scheduleBotPreparation(reason: 'turn' | 'edit' = 'edit'): void {
    if (backgroundPlansEnabled && allowBotPreparation) botPreparation.schedule(reason);
  }

  const onBotVisibility = (): void => {
    if (document.hidden) botPreparation.cancel();
    else scheduleBotPreparation('turn');
  };
  document.addEventListener('visibilitychange', onBotVisibility);
  gameDisposers.push(() => document.removeEventListener('visibilitychange', onBotVisibility));
  /** True only during the first call of `controls.endTurn` in `endTurnBehindTheBots`. */
  let botsToTheWorker = false;

  const controls = createGameControls({
    signal,
    viewport: viewportEl,
    renderer,
    getGame: () => game,
    onUpdate: updatePanel,
    onAnimatedMove: refreshAfterMove,
    // And the pointer's own, narrow half — `updatePanel` minus everything that
    // prints the state. A mouse move can change what the readout says about the
    // hex under the cursor and nothing else on this page: the previews that
    // follow the pointer (the spotlight, the settler radius, the path) are
    // pushed straight at the renderer by `controls` itself, and the faith card
    // is `updateContext`'s last line. See `onHover` in `controls.ts`.
    onHover: () => updateContext(renderer.getHover()),
    onNotice: showNotice,
    // The other half of the split (`controls.ts`'s docblock): news gets a toast
    // under the bar *and* a line in the seat's chronicle, and both come from the
    // same entry so a player who missed the card can read exactly what it said.
    // The seat comes from `controls` rather than being asked back of it — it is
    // the authority on which chair is being played, and the one command that
    // changes chairs would otherwise file its news under the wrong one.
    onNotify: (entry, seatId) => {
      notificationLog.push(seatId, entry);
      // Only the seat actually at the keyboard gets a card. The log is written
      // for everyone, because a seat comes back to it. An age opening gets no
      // card: the age plate is its announcement (batch SS7), and the
      // chronicle keeps the line. The seat's own wonder is the same: its plate
      // announces it (stage 4 of the Council and In play board).
      if (seatId === controls.localPlayerId() && entry.mark !== 'age' && entry.mark !== 'wonder') toasts?.show(entry);
      notifications?.refresh();
    },
    // The commit funnel, straight through to the guide: a tutorial step is
    // advanced by the player's own deed, so "a `foundCity` was accepted" is the
    // whole of what it needs. It is also where the notes that ride on a
    // reducer's report are raised — the first bead, an age opening, a town going
    // hungry — because those three are differences that stop existing the
    // instant the command returns (`CommandResult`'s own docblock).
    onCommand: (command, result) => {
      // **The guide advances on the player's own deed**, so a bot's order is not
      // one of them — the driver reaches this same listener (see
      // `driveBots`' reporter below), and without this clause a rival founding
      // its capital would tick off the step asking the player to found theirs.
      // The reports underneath are not filtered: an age opening is news about
      // the world whoever caused it.
      if (!result.ok) return;
      if (command.playerId === controls.localPlayerId() && !result.greatPersonOfferRefreshed) {
        tutorial.note({ kind: 'command', command: command.type });
      }
      // What the player's own order paid plays at once. What the end of the
      // turn paid waits for the hand-over (`onTurnHandedOver`).
      if (workBulletin.pending && (game.state.winnerId !== null ||
          result.greatWorkEvents?.some(event => event.kind === 'projectionBroken'))) {
        workBulletin.checkCountdowns();
      }
      tutorial.resolved(command,result);
      if (command.playerId === controls.localPlayerId() && command.type !== 'endTurn') payoutNews?.afterOrder();
      if (game.state.players[command.playerId]?.isHuman) {
        botTwin.invalidate();
        scheduleBotPreparation();
      }
      if(result.warDeclared?.onId===controls.localPlayerId()) {
        const {byId,onId}=result.warDeclared;
        warDispatch?.enqueue({byId,onId,turn:game.state.turn,name:seatName(game.state,byId),people:seatPeople(game.state,byId)});
      }
      if (result.beadAgeOpened !== undefined) {
        tutorial.note({ kind: 'event', event: 'ageOpened' });
      }
      if (result.starved?.some((report) => report.ownerId === controls.localPlayerId())) {
        tutorial.note({ kind: 'event', event: 'starved' });
      }
      diplomacy?.refresh();
      noteMeterPain();
    },
    /**
     * **Every seat nobody is sitting in takes its turn**, immediately before
     * this one hands over.
     *
     * The whole of the AI's wiring, and it is one line because the turn model
     * already does the work: turns are simultaneous, so the seats can play in
     * any order, and the *last* `endTurn` is what resolves the turn. Letting the
     * bots go first makes the human's press the last one, so the resolution
     * happens inside the dispatch `controls.endTurn` is watching and every
     * report — raids, wonders, sieges, Triumphs, the turn card — lands exactly
     * where it did before a bot existed. See `onBeforeEndTurn` in `controls.ts`.
     *
     * Their commands go to `controls.reportCommand`, the same seam the star
     * chart and the city panel use, so anything listening for "an order was
     * accepted" hears a bot's too. Deliberately **not** `commit`: that funnel
     * carries a *seat's* after-effects — the sighting poll, the raid toasts —
     * and firing them for a rival's order would narrate another empire's turn
     * to the player.
     */
    onBeforeEndTurn: () => {
      // The End Turn press asks the gates first and sends the bots to the
      // worker only once they have passed: this throw is how the gates say so.
      // It stops `controls.endTurn` here, after the gates and before anything
      // of this seat's own `endTurn` has run. See `endTurnBehindTheBots`.
      if (botsToTheWorker && botTwin.available && botSeatsToDrive(game.state).length > 0) {
        throw BOTS_TO_THE_WORKER;
      }
      driveBots(game, { report: (command, result) => controls.reportCommand(command, result) });
    },
    // ⏎ pressed on the board is the same press as a click on the button, and
    // this is the line that makes it so: it lands in `pressEndTurn` below, which
    // raises the button and yields a frame before the drive above takes the
    // thread. Without it the key would call `endTurn` directly and freeze.
    onEndTurnPressed: (force) => pressEndTurn(force),
    // Escape's first layer: the registry's sweep, which reports whether a card
    // was open (only cards can be, when the keys are not blocked).
    closePopovers: () => screens.closeAll(),
    inputBlocked: isInputBlocked,
    onToggleTechTree: () => techTree?.toggle(),
    onToggleAbacus: () => abacus?.toggle(),
    // The fifth blocker's "there": three bars on a sheet, not a hex.
    onOfferWager: () => wagerSheet?.open(),
    // The sixth blocker's "there": a page of figures, not a hex.
    onOfferCensus: () => censusSheet?.open(),
    // `V` was the bead ledger's; the ledger joined the Abacus page (2026-11-27).
    onToggleBeads: () => abacus?.toggle(),
    // End Turn's research blocker puts the chart up; it never takes it down.
    onOpenTechTree: () => techTree?.open(),
    // And End Turn's idle-cart blocker puts the trade sheet up, on the same
    // terms (R4): it opens, it never toggles.
    onOpenTrade: () => trade?.open(),
    // End Turn's "Renew rites" prompt opens the faith screen on its Rites tab,
    // with the town whose rite ended in view (batch RT1). It only opens.
    onOpenRites: (cityId) => religion?.openRitesFor(cityId),
    onOfferDiscovery: showDiscoveryOffer,
    onToggleStatecraft: () => statecraft?.toggle(),
    // `Q` pins the empire drawer, or closes it when pinned; `L` opens the
    // leader sheet (batch UX3, `docs/flags.md` (ssssss) 2).
    onToggleEmpireDrawer: () => empireDrawer?.toggle(),
    onToggleLeader: () => leaderSheet?.toggle(),
    // End Turn's Statecraft blocker puts the offer card up, because the offer is
    // what is owed; the screen is where a *slot* is changed and is opened by the
    // player rather than at them.
    onOfferStatecraft: showStatecraftOffer,
    // The button's promise kept: the pause opens the thing that waits.
    onStatecraftPause: (kind) => openStatecraftPause(kind),
    onOfferReligion: showReligionOffer,
    onChooseMission: (unitId) => {
      screens.opening('mission');
      missionChooser.open(game.state, controls.localPlayerId(), unitId, (cityId) => {
        controls.openMission(unitId, cityId);
        updatePanel(null, renderer.getHover());
        religion?.refresh();
      });
    },
    onOfferGreatPerson: showGreatPersonOffer,
    // The local seat's own wonder (stage 4): its plate is news, and the In
    // play door's count and dot wait for the wonder to land there.
    onWonderArrived: (done, triumph) => {
      pendingWonders.push({ building: done.building, cityId: done.cityId, turn: done.turn, triumph });
      inPlayFlights += 1;
      empireDrawer?.refreshInPlay();
      pumpBeadNews();
    },
    /**
     * The spend ceremony — the card rises, the legacy counts, the deed appears,
     * the card descends into the renown figure in the top bar
     * (`greatPersonCeremony.ts`).
     *
     * Raised on the accepted command and nowhere else. It is news, so the HUD's
     * open cards close first: a breakdown left open under a card rising to
     * centre is a card the player comes back to having lost their place.
     */
    onGreatPersonSpent: (spend) => {
      screens.opening('ceremony');
      ceremony?.play(spend);
    },
    /**
     * **A town has fallen to this seat** — the capture sheet (`captureSheet.ts`,
     * the user's ruling of 2026-09-09). The three answers with the meters' own
     * figures beside them, in place of a toast that scrolled away and two
     * commands the player had to go looking for.
     *
     * Only the local seat's own blow reaches here (`onCityCaptured`'s docblock),
     * so a bot's conquest raises nothing.
     */
    onCityCaptured: (cityId) => {
      capture?.open(cityId);
    },
    /**
     * The Triumph sheet, over the awards this seat has just earned.
     *
     * The row is looked up in `raiseTriumphSheet` rather than carried on `TriumphAward`, because
     * `data/triumphs.json` is the one place a Triumph's *words* live and the
     * award carries only what happened. `art` is read the same way and is
     * absent from every row today: the sheet's plate is a slot that waits for
     * the first row that names one, and hides itself until then.
     */
    onTriumphs: (awards) => raiseTriumphSheet(awards),
    /**
     * The bead sheet, over the beads this seat has just taken.
     *
     * The rod each sheet draws is composed **here**, at the moment the award is
     * reported, and never at the moment it is shown: a batch held behind an
     * offer card while a second resolution pays another bead would otherwise
     * draw both sheets on the rod as it stands now, and the first sheet would
     * animate a bead it did not earn. `beadRodsFor` is that slicing, pure and
     * pinned, and `Player.beads` being append-only is what makes it exact.
     */
    onBeadAwards: (awards) => {
      const seat = game.state.players[controls.localPlayerId()];
      const rod = seat?.beads ?? [];
      const rods = beadRodsFor(awards, rod);
      awards.forEach((award, index) => {
        // The golden bead's announcement is the Opus close, which ends on that
        // bead sliding home (batch SS7): a bead sheet for it too would tell the
        // same moment twice.
        if (isGoldenBead(award)) return;
        pendingBeadNews.push({
          id: award.id,
          name: award.name,
          kind: award.kind,
          family: award.family,
          rod: rods[index] ?? rod,
        });
      });
      pumpBeadNews();
    },
    /**
     * The age opened: the wager's deal sheet, to every seat that still owes the
     * table an answer (batch G2).
     *
     * The age is all that is carried — the three cards are on the state, and the
     * sheet reads them when it draws. Queued behind any award sheet, which is
     * what `pumpBeadNews` is for.
     */
    onBeadAgeOpened: (age) => {
      // The plate, then the wager sheet (batch SS7). The plate is raised for
      // every seat; the wager sheet only for a seat that owes it an answer.
      pendingAgePlate = age;
      pendingBeadAge = age;
      pumpBeadNews();
    },
    /**
     * The clerks have counted: the census sheet, to every seat that has not read
     * it (batch C1).
     *
     * The **record** is carried rather than a flag, and it is carried all the
     * way to the sheet's own fold: the ranking is the one the clerks wrote down.
     * Queued behind any award sheet, which is what `pumpBeadNews` is for.
     */
    onCensusTaken: (record) => {
      pendingCensus = record;
      pumpBeadNews();
    },
    onTurnResolved: () => {
      // The turn is over and the next one has not been touched, which is the one
      // moment in a game where the log is a clean place to come back to. It is
      // taken *here* rather than with the card below because a save must never
      // wait on an animation: the hand-over is held until the marches this click
      // set off have finished (see `scheduleHandOver`), and a tab closed in that
      // second would otherwise have lost the turn.
      autosave.save(game, Date.now());
      botPreparation.cancel();
      // A Ledger left open shows the turn that just resolved.
      ledger?.refresh();
    },
    onTurnHandedOver: (_turn, research) => {
      workBulletin.handover();
      scheduleBotPreparation('turn');
      // After the turn card has left, so the cards do not stand over it.
      const payout = payoutNews?.afterHandOver(TURN_CARD_MS);
      // A discovery outranks the turn card: "your turn" happens every turn,
      // and a technology lands twenty times in a game. The upgrade tally rides
      // underneath it, because a warrior that quietly became a swordsman is
      // exactly the change a player would otherwise miss.
      // The trait tally rides beside it, and a charter technology wears one
      // eyebrow line (Scientific batch S10). See `techSplashReading`.
      const discovery = techSplashReading(research);
      if (discovery) {
        splash.announceTech(discovery.name, discovery.notes, discovery.eyebrow);
      } else {
        const local = game.state.players[controls.localPlayerId()];
        if (local) splash.announceTurn(seatName(game.state, local.id));
      }
      return payout;
    },
    onSeatAdvanced: (playerId) => {
      workBulletin.handover();
      const player = game.state.players[playerId];
      if (player) splash.announceSeat(seatName(game.state, playerId));
    },
    // The board's own account of a fight. `controls` measures these as
    // hit-point differences, so a figure that floats up is a figure the state
    // actually moved.
    onDamage: (events) => damageNumbers.show(events),
    onDefeat: () => victory?.open(),
    onVictory: (playerId) => {
      const player = game.state.players[playerId];
      if (!player) return;
      // **A game the Magnum Opus closed ends on the Opus close** (batch SS7):
      // the painted ending page, the Abacus page, and then the standings, which
      // the close raises itself. It is raised for every seat, as the sheet is,
      // and the seat reading it decides the painting: the win or the loss.
      if (opusClose && wonByOpus(game.state)) {
        opusClose.play(opusCloseReading(game.state, abacusRows(), controls.localPlayerId()));
        return;
      }
      // Any other win: two volumes, one moment, `reportTriumphs`' own split: the
      // splash is the flourish over the board and the sheet is the thing with a
      // button on it. The sheet is raised for **every** seat, not only the
      // winner — a player who lost is entitled to be told, by name, rather than
      // to find a line in the chronicle three scrolls down.
      splash.announceVictory(seatName(game.state, playerId));
      // The sheet reads the decided game itself — `state.winnerId` is already
      // written by the time this fires (`closeTheGreatWork`), and every figure
      // on the page is a reading of the same state. So nothing about the win is
      // passed down here: a news shape would be a second account of a fact the
      // sheet can check.
      victory?.open();
    },
    // The number-key hotkeys' one source of order — see `LENS_OPTIONS`'s own
    // docblock for why this is declared above rather than the menu passing it
    // down.
    lensOrder: LENS_OPTIONS.map((option) => option.mode),
  });

  /**
   * What clicking a notification's action does — the one switch, shared by the
   * toast stack and the chronicle, so a toast and its log entry can never come
   * to disagree about what the click means. Aliased-discriminant idiom, same as
   * the reducer's own exhaustiveness check (`sim/commands.ts`'s `applyCommand`):
   * switching on the aliased `kind` still narrows `action` inside each case, and
   * leaves `kind` — not `action` — as the `never` the `default` needs, so the
   * day `NotificationAction` grows a second kind this stops compiling wherever
   * it is not yet handled.
   */
  function runAction(action: NotificationAction): void {
    const kind = action.kind;
    switch (kind) {
      case 'pan':
        controls.panTo(action.cell);
        return;
      case 'openStatecraft':
        statecraft?.open();
        return;
      case 'openGreatPerson':
        showGreatPersonOffer();
        return;
      // The charter toast's door (Scientific batch S10): the star chart, centred
      // on the node, with a ring around it for a moment.
      case 'openTech':
        techTree?.openAt(action.tech);
        return;
      case 'openWorkRace':
        workBulletin.clear();
        abacus?.open();
        if (openCourtRace) openCourtRace();
        else abacus?.showWork();
        return;
      case 'openTrade':
        trade?.open();
        return;
      default: {
        const unhandled: never = kind;
        throw new Error(`Unknown notification action "${String(unhandled)}"`);
      }
    }
  }

  /**
   * The notification channel's two surfaces, built after `controls` because both
   * ask it something: the stack runs an entry's action, and the panel asks it
   * whose chronicle to show.
   */
  toasts = createToastStack({
    container: toastsEl,
    onAction: runAction,
  });

  gameDisposers.push(() => toasts?.clear());
  // **A card that pays once is shown paying** (`payoutNews.ts`): after the
  // player's own order, and all together when the player's turn begins.
  payoutNews = createPayoutNews({
    onScalerGain: tick => tutorial.receive(lesson('scalerGain',
      `${tick.name} grew from ${tick.from} to ${tick.to}. Keep it seated to grow it further.`,
      '#quick-inPlay','concept:scaler')),
    state: () => game.state,
    seat: () => controls.localPlayerId(),
    project: (col, row) => renderer.projectCell?.(col, row) ?? null,
    projectTown: (col, row) => renderer.projectCityBanner?.(col, row) ?? renderer.projectCell?.(col, row) ?? null,
    panTo: (col, row) => renderer.panToCells?.([{ col, row }], true),
    tell: (text, cell) => {
      const entry: NotificationEntry = { turn: game.state.turn, text, ...(cell === undefined ? {} : { action: { kind: 'pan', cell } }) };
      notificationLog.push(controls.localPlayerId(), entry);
      toasts?.show(entry);
      notifications?.refresh();
    },
  });
  payoutNews.reset();
  gameDisposers.push(() => {
    payoutNews?.dispose();
    payoutNews = null;
  });
  // The show's demo panel, for tuning the animation with made-up payouts.
  if (new URLSearchParams(location.search).has('payouts')) {
    const payoutDemo = mountPayoutDemo({
      towns: () => game.state.cities.filter((city) => city.ownerId === controls.localPlayerId()),
      panTo: (town) => renderer.panToCells?.([{ col: town.col, row: town.row }], true),
      project: (town) => renderer.projectCityBanner?.(town.col, town.row) ?? renderer.projectCell?.(town.col, town.row) ?? null,
    });
    gameDisposers.push(() => payoutDemo.dispose());
  }
  const workBulletin = createWorkBulletin({
    host: requireElement('work-bulletin'),
    state: () => game.state,
    seat: () => controls.localPlayerId(),
    blocked: () => isInputBlocked() || controls.handOverPending() || !cityPanelEl.hidden,
    record(seat, entry) {
      notificationLog.push(seat, entry);
      notifications?.refresh();
    },
    review: () => runAction({ kind: 'openWorkRace' }),
    onProjection: () => tutorial.rivalProjectionAnnounced(),
  });
  gameDisposers.push(workBulletin.clear);
  notifications = createNotificationsPanel({
    signal,
    panel: logPopoverEl,
    trigger: logButton,
    closeButton: requireElement('log-close'),
    list: logListEl,
    badge: logBadgeEl,
    log: notificationLog,
    localPlayerId: () => controls.localPlayerId(),
    onAction: runAction,
    // The HUD's one-card-at-a-time rule, through the registry.
    onOpenPopover: () => screens.opening('chronicle'),
  });

  /**
   * The lens menu's rows: the exclusive lens choices, built off `LENS_OPTIONS`
   * (declared above `controls`, and see that declaration for why).
   */
  gameDisposers.push(() => {
    lensOptionsEl.replaceChildren();
    lensTogglesEl.replaceChildren();
  });
  const lensButtons = LENS_OPTIONS.map(({ mode, label, hint, legend }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lens-option';
    // The row's own hotkey, spelled out where the row is. Counted the way
    // `lensForDigit` counts — over the *lenses*, with the None row struck out
    // and taking `0` — so the tooltip cannot drift from the key that fires.
    const digit = LENS_OPTIONS.slice(0, index).filter((o) => o.mode !== 'none').length + 1;
    button.title = mode === 'none' ? `${hint} (0)` : `${hint} (${digit})`;
    const name = document.createElement('span');
    name.className = 'lens-option-name';
    name.textContent = label;
    // Nothing after the name. Every row is a label and a tick, and that is the
    // whole of the row — see `LensOption` for the clause that used to hang off
    // this one and why it is gone.
    const tick = document.createElement('span');
    tick.className = 'lens-option-tick';
    tick.textContent = '✓';
    tick.setAttribute('aria-hidden', 'true');
    button.append(name, tick);
    button.addEventListener('click', () => {
      controls.setLens(mode);
      lens.close();
    });
    lensOptionsEl.append(button);
    // The key, under its own row and hidden until the lens is up
    // (`updateLensMenu`). A sibling of the button rather than a child of it:
    // it is not part of the control, and a screen reader reading a two-line
    // button would announce the key every time the row is passed.
    let key: HTMLElement | null = null;
    if (legend !== undefined) {
      key = document.createElement('p');
      key.className = 'lens-legend';
      key.textContent = legend;
      key.hidden = true;
      lensOptionsEl.append(key);
    }
    return { mode, label, button, key };
  });

  /**
   * One switch under the lens rows, as a real checkbox: these are on/off
   * settings, so they wear the control the platform already has for one, with
   * its own label, its own hit area and its own keyboard behaviour.
   *
   * The card stays open when one is flipped — unlike choosing a lens, this is a
   * switch the player may well want to flip back while looking at the same
   * board.
   */
  function addLensToggle(
    id: string,
    label: string,
    key: string,
    hint: string,
    onChange: (on: boolean) => void,
  ): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = id;
    const row = document.createElement('label');
    row.className = 'lens-toggle';
    row.htmlFor = input.id;
    row.title = hint;
    const name = document.createElement('span');
    name.className = 'lens-option-name';
    name.textContent = label;
    const kbd = document.createElement('kbd');
    kbd.className = 'lens-toggle-key';
    kbd.textContent = key;
    row.append(input, name, kbd);
    lensTogglesEl.append(row);
    input.addEventListener('change', () => onChange(input.checked));
    return input;
  }

  const yieldsToggle = addLensToggle(
    'lens-yields',
    'Yields',
    'Y',
    'Show every tile’s food, production and gold (Y)',
    (on) => controls.setYields(on),
  );
  const resourcesToggle = addLensToggle(
    'lens-resources',
    'Resources',
    'R',
    'Name what is on the ground: a roundel on every resource you know of (R)',
    (on) => controls.setResources(on),
  );

  function updateLensMenu(): void {
    const current = controls.lens();
    for (const option of lensButtons) {
      const on = option.mode === current;
      option.button.classList.toggle('is-on', on);
      option.button.setAttribute('aria-pressed', String(on));
      if (option.key) option.key.hidden = !on;
    }
    const yields = controls.yieldsShown();
    yieldsToggle.checked = yields;
    resourcesToggle.checked = controls.resourcesShown();

    // The Lens button beside End Turn says both, because both are on the
    // board: the lens by name, and the glyphs as a flag beside it. "off" is only
    // honest when neither is up.
    const visible = controls.boardLens();
    const chosen = lensButtons.find((option) => option.mode === visible);
    lensCurrentEl.textContent =
      visible === 'none' ? (yields ? '—' : 'off') : (chosen?.label ?? 'off');
    lensYieldsFlagEl.hidden = !yields;
    showLensLegend();
  }

  /**
   * The star chart, and the empire drawer's research section it is opened
   * from (it was the HUD's research card until batch UX3, and kept its ids).
   *
   * Declared after `controls` because it asks whose seat this is; reached by
   * `controls` through the `techTree` holder above, which is what breaks the
   * knot between the two.
   */
  // The bots' ranking for the suggestions: one worker for this game, asked at
  // most once a turn and after a command that changes the answer.
  const ranker = createSuggestionRanker();
  suggestionRanker = ranker;
  gameDisposers.push(() => {
    ranker.dispose();
    if (suggestionRanker === ranker) suggestionRanker = null;
  });
  function recruit(...[purchase, currency]: Parameters<import('./court/live').CourtGame['recruit']>): void {
    if (purchase) {
      const result = send({
        type: 'purchaseGreatPersonOffer',
        playerId: controls.localPlayerId(),
        buys: purchase,
        ...(currency === undefined ? {} : { currency }),
      });
      if (!result.ok) {
        controls.guide(`☞ ${result.error}`);
        reliquary?.refresh();
        return;
      }
    }
    reliquary?.close();
    showGreatPersonOffer();
  }
  liveCourt = {
    recruit,
    history: () => chronicle?.open(),
    scores: () => victory?.open(),
    abacus: () => abacus?.open(),
    doctrine: showStatecraftOffer,
    pressure: (id) => religion?.previewPressure(id),
    state: () => game.state,
    seat: () => controls.localPlayerId(),
    send,
    signal,
  };
  gameDisposers.push(() => {
    liveCourt = undefined;
  });
  techTree = createTechTree({
    signal,
    adviceStrip: requireElement('tech-advice'),
    suggestTechs: (state, seat) => (suggestionsOn ? techSuggestions(state, seat, ranker.current(state, seat)) : []),
    adviceStamp: () => (suggestionsOn ? 'on' : 'off'),
    overlay: techOverlayEl,
    chart: techChartEl,
    closeButton: requireElement('tech-close'),
    planStrip: requireElement('tech-plan'),
    hintLine: requireElement('tech-hint'),
    statusCard: researchSection,
    statusName: techCurrentEl,
    statusFigures: researchFiguresEl,
    getGame: () => game,
    localPlayerId: () => controls.localPlayerId(),
    onChanged: () => updatePanel(null, renderer.getHover()),
    // The chart sends its own `chooseResearch` (see `send` in `techTree.ts`), so
    // it reports it back into the board's funnel — otherwise everything watching
    // what the player *does* is deaf to the one command this screen exists for.
    onCommitted: (command, result) => controls.reportCommand(command, result),
    // Two full-screen screens at one z-index is one of them being invisible:
    // the registry closes every other card and screen as the chart opens.
    onOpen: () => {
      screens.opening('starChart');
      // The chart opening is the guide's fourth step, and it is an *event*
      // rather than a command: nothing about the world changed, so there is
      // nothing in the commit funnel to read. Hooked here, at the screen's one
      // open seam, so `T`, the drawer's research section and End Turn's
      // blocker all count.
      tutorial.note({ kind: 'event', event: 'techChartOpened' });
    },
    // Its twin. The guide asks the player to fold the chart away before the
    // next card appears — a city screen raised over a star chart is two screens
    // arguing (the user, 2026-08-30) — and `setOpen` is the one place all five
    // of the chart's doors arrive at, so this fires for the ×, for Escape, and
    // for a click on the ink around it alike.
    onClose: () => tutorial.note({ kind: 'event', event: 'techChartClosed' }),
  });

  /**
   * The Statecraft screen: the empire's law, laid out on the table.
   *
   * Declared after `controls` for `techTree`'s reason and reached back through
   * the `statecraft` holder above. Every write it makes is a **command** — it
   * hands a batch to `controls.sendStatecraft` and never touches the state — so
   * a slot changed here is a slot changed the same way a network peer or a
   * future AI would change one, and the sentence a refused drop shows is the
   * reducer's own.
   *
   * A *batch*, because the screen stages: placing and removing edit a local
   * arrangement and the whole diff goes over in one list when the player
   * confirms it or leaves the sheet. See `statecraftStaging.ts`.
   */
  gameDisposers.push(() => techTree?.dispose());

  statecraft = createStatecraftScreen({
    overlay: statecraftOverlayEl,
    body: statecraftBodyEl,
    closeButton: requireElement('statecraft-close'),
    // The corner panel's "Next draft" line, the sheet's one door (batch
    // SS2b): it carries the `aria-expanded` mirror and gets the keyboard back.
    trigger: draftLineButton,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    send: (commands) => controls.sendStatecraft(commands),
    adopt: () => {
      // The charter is a *card*, not a panel: the same offer surface the draft
      // and the Doctrine use, so an irreversible choice always arrives the same
      // way. The screen closes under it, because two modals is one of them
      // being invisible.
      statecraft?.close();
      showStatecraftOffer();
    },
    reform: () => {
      statecraft?.close();
      reformSeat(controls.localPlayerId());
    },
    // A refusal is guidance the player provoked, not news: the manicule line,
    // which is what `controls.guide` writes (see its docblock).
    onRefuse: (message) => controls.guide(`☞ ${message}`),
    onOpen: () => screens.opening('statecraft'),
    // The link in the head and the I key (stage 3). Opening In play closes
    // this screen through the registry, which signs the arrangement.
    inPlay: {
      count: () => inPlayDoorCount(game.state, controls.localPlayerId()),
      open: () => inPlay?.open(),
    },
  });

  // The parchment sheets share the boot's lifetime. Their capturing keyboard
  // listeners come off only when that boot is replaced, not on Restart.
  gameDisposers.push(() => statecraft?.dispose());

  /**
   * In play (stage 3 of the Council and In play board, `inPlayScreen.ts`):
   * everything in force, read only. Its doors are the corner panel's fifth
   * mark, the link in the Council screen's head and the I key. A piece in its
   * tray goes to the screen that owns it, through those screens' own doors.
   */
  inPlay = createInPlayScreen({
    overlay: inPlayOverlayEl,
    body: inPlayBodyEl,
    closeButton: requireElement('inplay-close'),
    trigger: document.getElementById('quick-inPlay'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    arrivals: inPlayArrivals,
    openCouncil: (card) => {
      if (card !== null) statecraft?.openAt(card);
      else statecraft?.open();
    },
    openCity: (cityId) => controls.setOpenCity(cityId),
    openFaith: (cityId) => {
      if (cityId !== null) religion?.openRitesFor(cityId);
      else religion?.open();
    },
    openReliquary: (person) => {
      if (person !== null) reliquary?.showPerson(person);
      reliquary?.open();
    },
    openLeader: () => leaderSheet?.open(),
    openLedger: (voice) => ledger?.open(voice),
    onOpen: () => screens.opening('inPlay'),
    // The arrivals were seen: the corner panel's dot goes.
    onSeen: () => empireDrawer?.refreshInPlay(),
  });
  gameDisposers.push(() => inPlay?.dispose());

  /**
   * The Faith sheet (`religionScreen.ts`): rites, the bonuses the religion
   * pays, and the religion, on three tabs. Every change it makes is a command
   * sent from here: a purchase, a rename, a rite started in a town (through
   * `controls.performRite`, the same path the city screen uses), and a
   * prophet's rite over the realm. A refusal shows the reducer's own sentence.
   */
  religion = createReligionScreen({
    signal,
    overlay: religionOverlayEl,
    body: religionBodyEl,
    closeButton: requireElement('religion-close'),
    // The corner panel's Faith mark, one click from rest.
    trigger: quickFaithButton,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    buy: (cityId, item, currency) => {
      send({
        type: 'purchaseItem',
        playerId: controls.localPlayerId(),
        cityId,
        item,
        currency,
      });
      religion?.refresh();
    },
    rename: (name) => {
      // The rename goes through `controls` and so through the board's own
      // funnel; only the repaint is this page's to ask for.
      controls.renameReligion(name);
      controls.repaint();
      religion?.refresh();
    },
    // The Rites tab's Start buttons: one `performRite` each, announced and
    // repainted by `controls` exactly as a start from the city screen is.
    onPreview: cells => renderer.setActionPreview?.(cells),
    performRite: (cityId, rite) => controls.performRite(cityId, rite),
    // The great rite: one rite in every town, with no prophet (2026-11-26).
    sayRiteOverRealm: (rite) => {
      send({ type: 'greatRite', playerId: controls.localPlayerId(), rite });
    },
    // Bonuses' next belief: the prophet's own `gainBelief`, sent from the sheet.
    // The belief draft is the next step, so the sheet closes and the offer
    // card opens, as it does after the same verb on the board.
    drawBelief: (unitId) => {
      const result = send({ type: 'gainBelief', playerId: controls.localPlayerId(), unitId });
      if (!result.ok) {
        controls.guide(`☞ ${result.error}`);
        return;
      }
      religion?.close();
      if (playerById(game.state, controls.localPlayerId())?.pantheon.pending !== undefined) showReligionOffer();
    },
    // A town's name on the Rites tab opens its city screen.
    openCity: (cityId) => controls.setOpenCity(cityId),
    onRefuse: (message) => controls.guide(`☞ ${message}`),
    onOpen: () => screens.opening('religion'),
    // Closing the sheet answers End Turn's "Renew rites" prompt for the rest
    // of the turn, whether or not a rite was started (batch RT1).
    onClose: () => controls.noteFaithScreenClosed(),
  });

  gameDisposers.push(() => religion?.dispose());

  /**
   * The Trade screen: every caravan on the road, and every road not yet taken.
   *
   * Religion's sibling in every respect that matters — declared here beside it,
   * reached back through the `trade` holder, and every write it makes is a
   * **command**, sent through `controls`' route verbs (`buyRouteOf`, and the two
   * by-id siblings the unit sheet calls by selection). So a route hired from
   * this screen is hired the same way a network peer or a future AI would hire
   * one, and the refusal a greyed row shows is the reducer's own.
   *
   * It is also the **only** way a route is opened now, and since batch R1
   * (`docs/flags.md` item (iii)) the only way a caravan comes into being at all:
   * the Trader row left the production menu and the purchase book, and Send here
   * spends gold rather than a piece.
   *
   * `panTo` is `controls.panTo`, which is how everything in this interface
   * reaches the camera: `MapView` is `controls.ts`'s to drive.
   */
  trade = createTradeScreen({
    compactRouteDetail: !!courtChart,
    createChart: courtChart,
    overlay: tradeOverlayEl,
    body: tradeBodyEl,
    closeButton: requireElement('trade-close'),
    // The corner panel's Routes mark, the sheet's one door (batch SS2b).
    trigger: quickRoutesButton,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    buyRoute: (fromCityId, toCityId, mode, currency) => {
      controls.buyRouteOf(fromCityId, toCityId, mode, currency);
      updatePanel(null, renderer.getHover());
    },
    // R4's half of the same button: the cart this seat already owns, sent by the
    // verb that names one. `controls.startRouteFrom` is the by-id write the unit
    // sheet used to reach, and it is unchanged.
    startRoute: (unitId, fromCityId, toCityId, mode) => {
      controls.startRouteFrom(unitId, fromCityId, toCityId, mode);
      updatePanel(null, renderer.getHover());
    },
    cancelRoute: (unitId) => {
      controls.cancelRouteOf(unitId);
      updatePanel(null, renderer.getHover());
    },
    panTo: (cell) => controls.panTo(cell),
    onOpen: () => screens.opening('trade'),
  });

  gameDisposers.push(() => trade?.dispose());

  /**
   * **The wager offer** (`wagerOffer.ts`, the design approved on 2026-11-27).
   *
   * Raised when an age deals its wagers (the news queue), by the End Turn
   * blocker, and from the Abacus page until the seat has claimed. The claim
   * goes straight through `dispatch` and the result is *checked*: a refusal is
   * the reducer's own sentence, printed on the page under Confirm and in the
   * guide, never a button that silently does nothing.
   */
  wagerSheet = createWagerOffer({
    overlay: wagerOverlayEl,
    body: wagerBodyEl,
    closeButton: requireElement('wager-close'),
    line: requireElement('wager-line'),
    beads: requireElement('wager-beads'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    claim: (index, age) => {
      const seat = controls.localPlayerId();
      const result = send({ type: 'chooseWager', playerId: seat, index, age });
      if (!result.ok) controls.guide(`☞ ${result.error}`);
      abacus?.refresh();
      return result.ok ? { ok: true } : { ok: false, error: result.error };
    },
    onOpenAbacus: () => abacus?.open(),
    onOpen: () => screens.opening('wager'),
  });

  gameDisposers.push(() => wagerSheet?.dispose());

  /**
   * **The census sheet** — the twelfth sheet on the shell.
   *
   * Raised by the End Turn blocker on the turn after the clerks have counted and
   * by nothing else (`docs/wager.md` §10): a census is read once and then it is
   * on the Abacus, so a bar control or a hotkey would be a door onto a page that
   * is already filed.
   *
   * The dismissal goes straight through `dispatch` and the result is **not**
   * announced when it is refused, which is the one place this differs from the
   * wager's stake: the sheet's every door sends it, so a seat that has already
   * closed the book — Shift-ended the turn, changed chairs and come back — would
   * otherwise be told off for shutting a window twice.
   */
  censusSheet = createCensusSheet({
    overlay: censusOverlayEl,
    closeButton: requireElement('census-close'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    dismiss: () => {
      const seat = controls.localPlayerId();
      const result = send({ type: 'dismissCensus', playerId: seat });
      abacus?.refresh();
      return result.ok;
    },
    onOpen: () => screens.opening('census'),
  });

  gameDisposers.push(() => censusSheet?.dispose());

  /**
   * The Abacus: the score, as an object on the table.
   *
   * One rod per seat, read off the live roster rather than off a snapshot, so a
   * new game re-strings it — and off `realPlayers`, for `renderSeats`' reason:
   * the reckoning is between nations, and a rod for the wild was a score line
   * for the weather. `beads` is `Player.beads` itself — the earned record, in
   * the order it was earned (design ledger Entry VI) — and the rods read it and
   * nothing else.
   */
  abacus = createAbacusScreen({
    overlay: abacusOverlayEl,
    stage: abacusStageEl,
    body: abacusBodyEl,
    veil: abacusVeilEl,
    line: requireElement('abacus-line'),
    beads: requireElement('abacus-beads'),
    game: { state: () => game.state, seat: () => controls.localPlayerId() },
    // The fifth age's Great Work controls, on the panel the page's foot opens.
    work: () => renderGreatWorkPanel(game.state, controls.localPlayerId(), command => {
      const result = send(command);
      if (result.ok) abacus?.refresh();
      return result;
    }),
    closeButton: requireElement('abacus-close'),
    // The door in the standings sheet's header (batch UX1: the Abacus left
    // the top bar). `A` opens it from anywhere.
    trigger: victoryAbacusButton,
    rows: abacusRows,
    // The registry closes the other cards and screens, the standings sheet
    // among them, which is where the Abacus's door is. That happens before the
    // Abacus remembers who had the keyboard, so closing the Abacus gives the
    // keyboard to the Standings mark rather than to a hidden sheet.
    onOpen: () => screens.opening('abacus'),
    // Back to the offer while the seat has not claimed. The offer's opening
    // closes the Abacus through the registry.
    onChooseWager: () => wagerSheet?.open(),
    // The plaque on the frame shows the world's age, as the top bar prints it.
    age: () => shownAge(game.state).age,
  });

  // The Abacus disposes more than listeners — it holds a WebGL context of its
  // own — but it joins the register for the reason every screen does: a load
  // that goes straight from a save to a board never passes the landing.
  gameDisposers.push(() => abacus?.dispose());


  /**
   * The Reliquary: every great person this empire has spent, and what their
   * legacies still pay.
   *
   * The seventh parchment sheet and the lightest — see `reliquaryScreen.ts`. It
   * is built on each open off `Player.legacies`, so a person spent while it was
   * closed is simply there the next time it is opened, and it takes the one-card-
   * at-a-time rule the other six keep.
   */
  reliquary = createReliquaryScreen({
    overlay: reliquaryOverlayEl,
    body: reliquaryBodyEl,
    closeButton: requireElement('reliquary-close'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    // **The state's own revision** (batch E2), which is what `game.log.length`
    // was standing in for: a counter that moves on every accepted command *and*
    // once per end-of-turn phase, so a resolution that changed a legacy's figure
    // without adding to the log moves it too. The sheet remembers the figures it
    // has already asked for under it (`getRevision`, batch H18), and it is now
    // the same integer every memo in the simulation is keyed on
    // (`docs/audit/evaluations.md` §2b).
    getRevision: () => game.state.revision,
    onOpen: () => screens.opening('reliquary'),
    /**
     * A call bought at the ladder — The Commonwealth's gold, The Magisterium's
     * faith, The Academy's scholars (`purchaseGreatPersonOffer`, batch H3).
     *
     * The screen names the verb and this is where the command is made, which is
     * the discipline every other sheet keeps. On acceptance the sheet **gets out
     * of the way**: what the purchase buys is a hand of names, and a hand of
     * names is a decision the game is now owed, so the pile closes and the tarot
     * offer comes up exactly as an end-of-turn trickle's would. A refusal is the
     * reducer's own sentence in the guide, and the rail redraws so its greyed
     * button says the same thing.
     */
    onCall: recruit,
  });
  gameDisposers.push(() => reliquary?.dispose());

  /**
   * The Ledger: where this turn's yield comes from, one yield at a time
   * (`ledgerScreen.ts`). Built on each open off the state; nothing on it is
   * stored. The graphs it used to keep left it on 2026-11-27.
   */
  ledger = createLedgerScreen({
    overlay: ledgerOverlayEl,
    body: ledgerBodyEl,
    closeButton: requireElement('ledger-close'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    onOpen: () => screens.opening('ledger'),
  });
  gameDisposers.push(() => ledger?.dispose());

  /**
   * The spend ceremony, raised by `controls`' `onGreatPersonSpent` and by
   * nothing else — a refused command never reaches it.
   *
   * The card descends into the **renown figure** in the bar's left group,
   * which is the Reliquary's door, so the gesture and the way back are the same
   * place. `civYields.renownChip` is asked for the element each time rather
   * than captured, because the strip outlives no game and a stale node would
   * aim the card at nowhere.
   */
  /**
   * **The capture sheet**, raised by `controls`' `onCityCaptured` and by nothing
   * else — a bot's conquest never reaches it, and neither does a refused blow.
   *
   * The ninth sheet on `modalShell.ts`, and the only one with no trigger: the
   * question is put by the board, so there is no bar control to mirror and none
   * to hand the keyboard back to. Both verbs go out as **commands** through
   * `controls`, so a town annexed from this sheet is annexed the way a network
   * peer or the bot would annex one; the third answer sends nothing, because a
   * captured town is already a puppet.
   */
  capture = createCaptureSheet({
    overlay: captureOverlayEl,
    body: captureBodyEl,
    closeButton: captureCloseEl,
    getState: () => game.state,
    localPlayerId: () => controls.localPlayerId(),
    decide: (choice, cityId) => {
      if (choice === 'annex') controls.annexCity(cityId);
      else controls.razeCity(cityId);
    },
    onOpen: () => screens.opening('capture'),
  });
  gameDisposers.push(() => capture?.dispose());

  ceremony = createGreatPersonCeremony({
    overlay: ceremonyOverlayEl,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    target: () => civYields.renownChip,
  });
  gameDisposers.push(() => ceremony?.dispose());

  /**
   * The Diplomacy screen: every empire, where this seat stands with each, and
   * the two verbs that change it.
   *
   * Trade's sibling in every respect that matters — declared here beside it,
   * reached back through the `diplomacy` holder, and every write it makes is a
   * **command**, sent through `controls`' own two diplomacy verbs. So a war
   * declared from this sheet is declared the same way a network peer or a
   * future AI would declare one, and the sentence a greyed button shows is the
   * reducer's own (`declareWarError`).
   *
   * `askConfirm` is the interface's own confirm card, handed in rather than
   * reached for: a declaration cannot be taken back for ten turns, and the
   * ruling asks for the step by name.
   */


  /**
   * The empire's per-turn totals, at the left end of the top bar. A pure sum
   * over the local seat's cities, refreshed with everything else.
   */
  const civYields: CivYieldStrip = createCivYieldStrip({
    signal,
    container: civYieldsEl,
    // The turn line at the head of the bar's right group, and renown and beads
    // at the end of its left group (batch SS2b). The strip writes both on
    // every render.
    turnLine: statusEl,
    banks: topbarBanksEl,
    getGame: () => game,
    localPlayerId: () => controls.localPlayerId(),
    happiness: {
      panel: happinessPopoverEl,
      closeButton: requireElement('happiness-close'),
      body: happinessBodyEl,
    },
    authority: {
      panel: authorityPopoverEl,
      closeButton: requireElement('authority-close'),
      body: authorityBodyEl,
    },
    // The strip's two breakdown cards join the HUD's one-card-at-a-time rule
    // through the registry, like every other card.
    onOpenPopover: () => screens.opening('meters'),
    // The doors on the bar. Each sheet's own opening closes whatever else is
    // up, so a door only has to open its sheet. Diplomacy, Trade and the
    // Standings have no door here any more: each is a mark in the corner panel.
    onOpenBeads: () => abacus?.open(),
    onOpenReliquary: () => reliquary?.open(),
    // Every yield chip's door, culture's included since batch UX1: the Ledger
    // is about all six yields, and the way in is the figure the player is
    // already looking at. The yield comes with the click so the sheet opens
    // picking out the one they asked about.
    onOpenLedger: (key) => ledger?.open(key),
  });
  // The screen registry and the landing screen reach these through this
  // holder, since the registry's list is written before any game exists.
  meterCards = civYields;

  /**
   * The corner panel (batch SS2b). See `src/ui/empireDrawer.ts` for the
   * design; this is the wiring. Each line, mark and row opens its screen, and
   * the screen's own opening folds the card through the registry. Research is
   * the one door not wired here: the star chart owns the research line's click
   * (`statusCard` above).
   */
  empireDrawer = createEmpireDrawer({
    corner: empireCornerEl,
    panel: empirePanelEl,
    drawer: empireDrawerEl,
    getGame: () => game,
    localPlayerId: () => controls.localPlayerId(),
    onOpen: () => screens.opening('drawer'),
    // The tutorial's open-the-tree step rings the panel, and the research
    // row once the card is open, so it is re-placed on every change.
    onChange: () => tutorial.refresh(),
    openStatecraft: () => statecraft?.open(),
    openLeader: () => leaderSheet?.open(),
    openWager: () => wagerSheet?.open(),
    openQuick: {
      diplomacy: () => diplomacy?.open(),
      routes: () => trade?.open(),
      faith: () => religion?.open(),
      inPlay: () => inPlay?.open(),
      standings: () => victory?.open(),
    },
    // The In play mark's count and dot (frame D1). Asked on every render of
    // the panel, which is every change of the board: the arrivals are learnt
    // here, so a wonder finished or a belief chosen lights the dot (frame A2).
    // A piece in flight is held back until it lands.
    inPlay: () => {
      const seat = controls.localPlayerId();
      const layout = inPlayLayout(game.state, seat);
      inPlayArrivals.note(seat, layout);
      return {
        count: inPlayCount(layout) - inPlayFlights,
        fresh: inPlayFlights === 0 && inPlayArrivals.fresh(seat).size > 0,
      };
    },
    // A greyed door (Faith before Divination, Routes before Currency, batch
    // SS9a) says what opens it on the guidance line, as its key does.
    onGreyed: (line) => controls.guide(`☞ ${line}.`),
  });
  gameDisposers.push(() => empireDrawer?.dispose());

  /**
   * Whether a key may open a greyed door's sheet. A greyed door's key prints
   * what opens it, the way a press on the mark does, and opens nothing.
   * Closing a sheet that is already up is never refused.
   */
  function greyedDoorRefuses(door: GatedDoor): boolean {
    const gate = doorGate(game.state, controls.localPlayerId(), door);
    if (gate === null) return false;
    controls.guide(`☞ ${stripRefs(gate.line)}.`);
    return true;
  }

  /**
   * The commission chips (batch C): one per seated commission, under the corner
   * panel, at most four and then "+N more". A chip opens the government sheet
   * at its card, and "+N more" opens Statecraft. Mounted after the corner
   * panel, so the keyboard reaches the panel first, then the chips. The open
   * panel covers them until it closes.
   */
  const previousCommissions = commissionRail;
  commissionRail = createCommissionRail({
    getGame: () => game,
    localPlayerId: () => controls.localPlayerId(),
    openAt: (card) => statecraft?.openAt(card),
    openAll: () => statecraft?.open(),
  });
  if (previousCommissions) previousCommissions.root.replaceWith(commissionRail.root);
  else empireCornerEl.after(commissionRail.root);
  gameDisposers.push(() => commissionRail?.dispose());
  const townOptions: Parameters<typeof createTownSheet>[0] = {
    container: townOverlayEl,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    declareWar: (seat, name) => {
      askConfirm(declareTownConfirm(name), () => {
        controls.declareWarOn(seat);
        controls.repaint();
      });
    },
    showTown: (col, row) => {
      diplomacy?.close();
      controls.panTo({ col, row });
    },
  };
  townSheet = createTownSheet(townOptions);
  const openTownSheet = (cityId: number): void => {
    screens.opening('town');
    townSheet?.open(cityId);
  };
  const pactOptions: Parameters<typeof createPactCard>[0] = {
    container: pactOverlayEl,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    propose: (targetId, ask) => {
      const playerId = controls.localPlayerId();
      let answer: BotDecision | null = null;
      if (controls.sendPact({ type: 'proposePact', playerId, targetId, ask })) {
        answer = answerPactAudience(game, {
          seatId: targetId,
          askerId: playerId,
          report: (command: Command, result: CommandResult) => controls.reportCommand(command, result),
        });
      }
      controls.repaint();
      diplomacy?.refresh();
      if (answer === null || answer.command.type !== 'answerPact') return null;
      return answer.command.accept ? 'We agree.' : answer.summary;
    },
    answer: (targetId, accept) => {
      controls.sendPact({ type: 'answerPact', playerId: controls.localPlayerId(), targetId, accept });
      controls.repaint();
      diplomacy?.refresh();
    },
    notice: (targetId, notice) => {
      controls.sendPact({ type: 'noticePact', playerId: controls.localPlayerId(), targetId, notice });
      controls.repaint();
      diplomacy?.refresh();
    },
  };
  pactCard = createPactCard(pactOptions);
  const openPactCard = (targetId: number): void => {
    if (diplomacy) return diplomacy.open(targetId, 'pact');
    screens.opening('pact');
    pactCard?.open(targetId);
  };
  diplomacy = createDiplomacyScreen({
    pactActions: pactOptions,
    declareTownWar: townOptions.declareWar,
    locateTown: (id) => {
      const city = game.state.cities.find(c => c.id === id);
      if (city) townOptions.showTown(city.col, city.row);
    },
    openTown: openTownSheet,
    openPact: openPactCard,
    overlay: diplomacyOverlayEl,
    body: diplomacyBodyEl,
    closeButton: requireElement('diplomacy-close'),
    // The corner panel's Diplomacy mark, the sheet's one door (batch SS2b; it
    // was the bar's Diplomacy tab and the dock's third door before that).
    trigger: quickDiplomacyButton,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    // Every verb below sends through `controls`, so the board's own funnel has
    // already told the player everything there is to tell; all this block asks
    // for is the repaint. `controls.repaint()` rather than `refresh()`: the
    // latter means "the game object was replaced", and calling it on a press of
    // Declare War emptied the skip set, dropped the selection and re-baselined
    // the news guards mid-game (`docs/flags.md` (mmmmmm)).
    declareWar: (targetId) => {
      controls.declareWarOn(targetId);
      controls.repaint();
    },
    offerPeace: (targetId, standing, offered) => {
      controls.offerPeaceTo(targetId, standing, offered);
      controls.repaint();
    },
    // The three bargain verbs, wired exactly as the two above are: the screen
    // acts on a row or a paper, `controls` owns the funnel, and every one of
    // them is an ordinary logged command.
    proposeDeal: (targetId, give, take) => {
      controls.proposeDealWith(targetId, give, take);
      controls.repaint();
    },
    answerDeal: (dealId, accept) => {
      controls.answerDealOf(dealId, accept);
      controls.repaint();
    },
    declinePeace: (targetId) => {
      controls.declinePeaceFrom(targetId);
      controls.repaint();
    },
    withdrawDeal: (dealId) => {
      controls.withdrawDealOf(dealId);
      controls.repaint();
    },
    /**
     * **The audience** (`docs/war-diplomacy.md` §12): the paper just sent is put
     * to the empire it was sent to, and the answer is that empire's own command,
     * dispatched through the driver's funnel exactly as a bot's order at its own
     * sitting is (`answerAudience`).
     *
     * This is the seam the ruling asks for, and it is here rather than in the
     * sheet for the reason every other line in this block is: the screen never
     * imports the AI, so what crosses is a sentence and its reasons. A human
     * seat across the table answers `null` and the paper stands, which is what
     * it has always done.
     */
    askAudience: (targetId, dealId) => {
      const options = {
        seatId: targetId,
        askerId: controls.localPlayerId(),
        ...(dealId === undefined ? {} : { dealId }),
        report: (command: Command, result: CommandResult) => controls.reportCommand(command, result),
      };
      const answer = (decision: BotDecision | null): EnvoyAnswer | null => {
        if (decision === null) return null;
        controls.repaint();
        return {
          accepted: decision.command.type === 'acceptDeal' || decision.command.type === 'proposePeace',
          sentence: decision.summary,
          reasons: chosenReasons(decision),
        };
      };
      // The bot builds its whole appraisal to answer, which took 66 to 636 ms
      // on this thread (audit finding 8). In the worker the sheet stays live
      // and says the envoy is considering; the answer is applied here when it
      // comes. A human seat, or a paper no longer on the table, is still `null`.
      if (!botTwin.available) return answer(answerAudience(game, options));
      const asked = game;
      return botTwin.audience(() => game, options).then((decision) => {
        if (decision === undefined || game !== asked) return null;
        scheduleBotPreparation();
        return answer(decision);
      });
    },
    /**
     * *"What would make this work?"* and its mirror — a pure read of the empire
     * across the table (`counterTerms`), against that seat's own tuning sheet.
     *
     * Nothing is dispatched and nothing is logged: the terms go back to the
     * sheet, which writes them into the player's draft. `counterRefusal` is the
     * one sentence a seat says instead of countering, and it is asked separately
     * because a refusal has no terms to carry.
     */
    askCounter: (targetId, give, take) => {
      const seat = playerById(game.state, targetId);
      if (!seat || seat.isHuman) return null;
      const ctx = valueContext(game.state, seat);
      const asker = controls.localPlayerId();
      const counter = counterTerms(game.state, targetId, asker, give, take, ctx);
      return {
        terms: counter === null ? null : { give: counter.give, take: counter.take },
        reasons: counter === null ? [] : counter.appraisal.terms.map((term) => term.label),
        refusal: counterRefusal(game.state, targetId, asker, ctx),
      };
    },
    askConfirm,
    onOpen: () => screens.opening('diplomacy'),
  });
  gameDisposers.push(() => diplomacy?.dispose());
  diplomacyOffers = createDiplomacyOffers({
    host: requireElement('hud-end-turn'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    // The offer opens on the sheet's paper (batch SS6), as "Read" does there.
    review: (id, offer) => (offer === 'pact' ? openPactCard(id) : diplomacy?.open(id, offer)),
  });
  gameDisposers.push(() => { diplomacyOffers?.dispose(); diplomacyOffers = null; });
  warDispatch=createWarDispatch({
    beforeOpen:()=>screens.opening('warDispatch'),
    canShow:()=>!newsBlocked()&&!endTurnWorking,
    relevant:notice=>notice.onId===controls.localPlayerId(),
    review:targetId=>diplomacy?.open(targetId),
    // News that came while the dispatch stood (it can rise during the marches,
    // ahead of the hand-over's sheets) was waiting for it to close.
    onClosed:()=>pumpBeadNews(),
  });
  gameDisposers.push(()=>warDispatch?.dispose());

  /**
   * **Your civ** — the thirteenth sheet on the shell (batch L2b, re-aimed at the
   * second cut in L6b): the record of what the figure at your table does.
   *
   * Its trigger is the empire drawer's Leader row (batch UX3), which opens it
   * with `L`: the row is the control that opened it, so the `aria-expanded`
   * mirror goes there and not onto the panel, whose own `aria-expanded` says
   * whether the drawer is open. The drawer has closed by the time the sheet
   * closes, so the keyboard goes back to the page rather than to a hidden row.
   * Nothing is ever owed behind this door, so the row carries no dot: a figure
   * is a known quantity from the landing screen onward, and the sheet is a
   * record of what your civ is and what it is paying you today.
   */
  leaderSheet = createLeaderSheet({
    overlay: leaderOverlayEl,
    body: leaderBodyEl,
    closeButton: requireElement('leader-close'),
    trigger: requireElement<HTMLButtonElement>('drawer-leader'),
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    onOpen: () => screens.opening('leader'),
  });

  gameDisposers.push(() => leaderSheet?.dispose());

  /**
   * **The standings** — the fifteenth sheet on the shell (`victoryScreen.ts`,
   * `docs/flags.md` item (uuuuu)), and the sheet a won game is announced on.
   *
   * Built here, after the bar, for the leader sheet's reason exactly: the
   * shell hands the keyboard back to the control that opened a sheet. That
   * control is the corner panel's Standings mark since batch SS2b.
   *
   * `toTitle` is `showLanding` itself rather than a journey of this sheet's
   * own: leaving a finished game is the same walk from anywhere else in the
   * interface, and a second one would be a second place to get it wrong.
   */
  victory = createVictoryScreen({
    overlay: victoryOverlayEl,
    body: victoryBodyEl,
    closeButton: requireElement('victory-close'),
    // The corner panel's Standings mark, the sheet's one door (batch SS2b; it
    // was the bar's Standings tab and the dock's sixth door before that).
    trigger: quickStandingsButton,
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    toTitle: () => showLanding(),
    // The Standings' door to the Chronicle, shown once the game has ended.
    openChronicle: () => chronicle?.open(),
    onOpen: () => screens.opening('standings'),
  });
  gameDisposers.push(() => victory?.dispose());

  /**
   * **The Chronicle** (`chronicleScreen.ts`, approved 2026-11-27): the game's
   * figures turn by turn, one line a leader. Offered once the game has ended,
   * from the Standings' door and from the game menu's row. Its own doors go to
   * the Standings and to the title.
   */
  chronicle = createChronicleScreen({
    overlay: chronicleOverlayEl,
    body: chronicleBodyEl,
    closeButton: requireElement('chronicle-close'),
    doors: () => [menuChronicleButton],
    getState: () => game.state,
    getPlayerId: () => controls.localPlayerId(),
    openStandings: () => victory?.open(),
    toTitle: () => showLanding(),
    onOpen: () => screens.opening('chronicleChart'),
  });
  gameDisposers.push(() => chronicle?.dispose());

  /**
   * **Report a problem** (`src/ui/problemReport.ts`), from the game menu: a
   * note and one file with a save of this game. Nothing is sent.
   *
   * `capture` runs before the registry closes anything, so the menu is still
   * listed as open. Everything it reads is the interface's own getters: the
   * open city, the selected unit, the lens, and the registry's record of what
   * opened last (the screen a player saw a fault on has usually closed by
   * then). The save is the one Export writes, and `saves.ts` reads a report as
   * the save inside it.
   */
  problemReport = createProblemReportSheet({
    overlay: reportOverlayEl,
    body: reportBodyEl,
    closeButton: requireElement('report-close'),
    capture: () => {
      const city = controls.openCity();
      const unit = controls.selectedUnit();
      return reportMoment({
        game,
        seat: controls.localPlayerId(),
        saveName: currentSaveName,
        view: {
          open: screens.surfaces().filter((surface) => surface.isOpen?.() === true).map((surface) => surface.name),
          recent: [...screens.recent()],
          city: city === null ? null : { id: city.id, name: city.name },
          unit: unit === null ? null : { id: unit.id, type: unit.type, col: unit.col, row: unit.row },
          lens: controls.lens(),
          boardLens: controls.boardLens(),
        },
        browser: {
          userAgent: navigator.userAgent,
          width: window.innerWidth,
          height: window.innerHeight,
          pixelRatio: window.devicePixelRatio,
        },
        errors: errorLog.lines(),
        now: Date.now(),
      });
    },
    download: downloadJson,
    onOpen: () => screens.opening('report'),
    returnFocus: () => menuButton,
  });
  gameDisposers.push(() => problemReport?.dispose());
  menuReportButton.addEventListener('click', () => {
    resetSaveMenu();
    problemReport?.open();
  }, { signal });

  // The board opens these screens. Each screen handles its own close keys.
  bindScreenHotkeys(window, signal, isInputBlocked, (key) => {
    switch (key) {
      case 'h': if (!greyedDoorRefuses('faith')) religion?.open(); break;
      case 'w': diplomacy?.open(); break;
      case 'e': if (!greyedDoorRefuses('routes')) trade?.open(); break;
      case 's': victory?.open(); break;
      case 'i': inPlay?.open(); break;
    }
  });

  /**
   * The two city views. Both are pure readers of the simulation plus one
   * command (the panel's `setCityProduction`), and both are declared after
   * `controls` because they ask it whose seat this is and which city is open.
   */
  /**
   * The figures that rise off the board when a blow lands. They share the
   * banner sheet, because both are DOM floating over the same canvas and both
   * must stay clear of the pointer.
   */
  const damageNumbers: DamageNumbers = createDamageNumbers({
    container: bannersEl,
    renderer,
  });
  gameDisposers.push(() => damageNumbers.dispose());

  const banners: CityBanners = createCityBanners({
    container: bannersEl,
    renderer,
    getGame: () => game,
    localPlayerId: () => controls.localPlayerId(),
    onOpenCity: (cityId) => controls.setOpenCity(cityId),
    onOpenTown: openTownSheet,
    // Read fresh every refresh, not pushed — see `cityBanners.ts`'s "The open
    // city has no banner". Whatever this returns simply drops out of the list.
    openCity: () => controls.openCity(),
    // Hovering a banner lights that city's worked tiles, exactly as hovering
    // its ground does — the label floats above the board, so the board's own
    // hover picking never sees it.
    onHoverCity: (cityId) => controls.setHoveredCity(cityId),
    onHoverPiece: (unitId) => controls.setHoveredPiece(unitId),
    // The garrison row over the plate (U8): the piece in hand is ringed there
    // the way the board rings it, and a press on a roundel picks that piece up.
    // Both are read fresh rather than pushed, exactly as the open city is —
    // `refresh()` runs on every selection and every accepted command.
    selectedUnitId: () => controls.selectedUnit()?.id ?? null,
    onSelectPiece: (unitId) => {
      controls.selectPiece(unitId);
    },
  });
  gameDisposers.push(() => banners.dispose());

  /**
   * The renderer has one frame-listener slot and two things now want the beat,
   * so the page holds it and hands the beat on. Keeping the fan-out here rather
   * than growing a subscription list on `MapView` is deliberate: composition is
   * this file's job, and the renderer stays a renderer with one callback.
   */
  /**
   * The gold price over every hex the open city could buy, while the city
   * screen's Buy Tiles mode is up. Same sheet as the banners and the damage
   * figures: all three are DOM floating over the one canvas.
   */
  const priceTags: TilePriceTags = createTilePriceTags({
    container: bannersEl,
    renderer,
    getGame: () => game,
    getCity: () => controls.openCity(),
    isActive: () => controls.isBuyMode(),
    getBank: () => controls.buyBank(),
    onBuy: (cell) => {
      controls.purchaseTileAt(cell.col, cell.row);
      updatePanel(null, renderer.getHover());
    },
  });
  gameDisposers.push(() => priceTags.dispose());
  const citizenLabels = makeCitizenLabels(bannersEl, renderer);
  gameDisposers.push(() => citizenLabels.dispose());

  /**
   * The faith lens's standing captions: which towns follow you, how many
   * citizens, and what your faith presses there — one plate per town the seat
   * knows, plus one per holy site it has explored.
   *
   * The **same layer** as the price tags, a second supplier
   * (`createMapPlates`), because the lifecycle is identical and a second
   * `<div>`-over-the-canvas overlay is exactly what that split exists to
   * prevent. `faithPlates` is pure and every figure on it is
   * `faithHoverReading`'s, so the plate and the hover card cannot disagree about
   * a town — and the fog rule that stops the leak is written once, there.
   *
   * `boardLens`, never `controls.lens()`: a prophet raises the lens without the
   * menu, and plates that read the menu would go dark in the case the pass
   * exists for. `onPick` is never called — every faith plate is `inert` — but
   * the supplier shape asks for one.
   */
  const faithMarks: MapPlates = createMapPlates({
    container: bannersEl,
    renderer,
    getPlates: () =>
      controls.boardLens() === 'faith'
        ? faithPlates(game.state, controls.localPlayerId())
        : [],
    onPick: () => {},
  });
  gameDisposers.push(() => faithMarks.dispose());
  let previewCells: readonly ActionPreviewCell[] = [];
  const previewLabels = createMapPlates({
    container: bannersEl, renderer,
    getPlates: () => previewCells.filter(cell => cell.count !== undefined).map(cell => ({
      col: cell.col, row: cell.row, text: cell.count ? cell.detail ?? String(cell.count) : '0',
      spoken: cell.detail ?? '', disabled: false, inert: true,
    })),
    onPick: () => {},
  });
  gameDisposers.push(() => previewLabels.dispose());

  /**
   * **When a tutorial note waits** (2026-11-18, `docs/flags.md`, "Age turn-over:
   * landed fix and three follow-ups", item 1). The note card stands above the
   * turn's big pages, and a note raised by the resolution (the "Bead Race" note
   * at the first age turn-over) used to open on top of the age plate.
   *
   * So a note waits while the turn is resolving, while its hand-over has beats
   * to come, while the news queue holds a page, and while any of the big pages
   * is up: the Triumph and bead sheets, the age plate, the wager and census
   * sheets, the Opus close and the standings. An offer card is not on the list:
   * its note explains that very card.
   */
  tutorialBoard = () => {
    const unit = controls.selectedUnit();
    return {history:game,state:game.state,seat:controls.localPlayerId(),selected:unit?.type ?? null,unit};
  };
  tutorialWaits = () =>
    workBulletin.pending ||
    endTurnWorking ||
    controls.handOverPending() ||
    pendingBeadNews.length > 0 ||
    pendingAgePlate !== null ||
    pendingWonders.length > 0 ||
    pendingBeadAge !== null ||
    pendingCensus !== null ||
    (triumphSheet?.isOpen ?? false) ||
    (beadSheet?.isOpen ?? false) ||
    (agePlate?.isOpen ?? false) ||
    (wonderPlate?.isOpen ?? false) ||
    (wagerSheet?.isOpen ?? false) ||
    (censusSheet?.isOpen ?? false) ||
    (opusClose?.isOpen ?? false) ||
    (victory?.isOpen ?? false);

  /**
   * The guide's ring, projected onto a piece.
   *
   * The **radius is in screen pixels around the hex's projected ground point**,
   * lifted a little because a piece stands *above* its hex — the same offset the
   * city banners take when they hang themselves off the identical point. A piece
   * the camera has scrolled away answers `null` and the ring simply goes.
   */
  tutorialBoardAnchor = (what) => {
    const project = renderer.projectCell;
    if (project === undefined) return null;
    const seat = controls.localPlayerId();
    const mine = game.state.units.filter((unit) => unit.ownerId === seat);
    // Only ring a unit that can take the movement order the guide suggests.
    const piece = what === 'mover'
      ? mine.find(unit => unit.type==='scout' && unitAwaitsOrders(unit)) ??
        mine.find(unit => unit.type!=='settler' && unitAwaitsOrders(unit))
      : mine.find(unit => unit.type===what);
    if (piece === undefined) return null;
    const garrison = document.querySelector<HTMLElement>(`.city-banner-piece[data-piece="${piece.id}"]`);
    if (garrison?.getClientRects().length) return garrison.getBoundingClientRect();
    // Projections start at the map's top edge below the HUD. The guide
    // and the garrison's DOM rect use the window as their origin.
    const mapRect = viewportEl.getBoundingClientRect();
    const badge = renderer.projectUnitBadge?.(piece.id, seat);
    if (badge) {
      const radius = Math.max(badge.radius, 11);
      if (badge.x < 0 || badge.y < 0 || badge.x > mapRect.width || badge.y > mapRect.height) return null;
      return { left: mapRect.left + badge.x - radius, top: mapRect.top + badge.y - radius, width: radius * 2, height: radius * 2 };
    }
    const point = project.call(renderer, piece.col, piece.row);
    if (point === null || !point.onScreen) return null;
    const radius = 34;
    return {
      left: mapRect.left + point.x - radius,
      top: mapRect.top + point.y - radius - 22,
      width: radius * 2,
      height: radius * 2,
    };
  };

  renderer.setFrameListener?.(() => {
    // The guide's ring, when it is hung on a *piece* rather than on a control:
    // a hex's screen position is a function of the camera, so it rides the same
    // beat as the banners. No measurements are needed while the ring is off.
    tutorial.reposition();
    banners.reposition();
    damageNumbers.reposition();
    priceTags.reposition();
    citizenLabels.reposition();
    faithMarks.reposition();
    previewLabels.reposition();
    // The faith card rides the same beat, for the same reason: its anchor is a
    // hex, and a camera that moved has moved it. `false` is the whole of the
    // difference from the hover path — the card is replaced where it stands, not
    // re-derived, so a pan costs one projection and no pressure fold.
    updateFaithCard(renderer.getHover(), false);
  });

  // The screens over the board, for the renderer's motion frames (render speed
  // pass five; `Renderer3D.setCoverCheck`). While one is up, the board's motion
  // (the sea, the smoke, the swaying trees) is not drawn.
  //
  // `opaque`: the screens that hide every pixel of the board. Each fills the
  // window with an opaque ground: the orders screen's cloth is lampblack, as
  // In play's is (stage 3), the Abacus's is the table colour, and the landing
  // is the table.
  //
  // `dimmed` (the second batch; the user accepted that the board's motion
  // stands still behind a sheet): the star chart, and every parchment sheet on
  // the shared frame (`.statecraft-overlay`, so a new sheet joins by wearing
  // the class): Religion, Trade, Diplomacy, the Ledger, the Reliquary, the
  // Bead Race, the Compendium, the wager, the standings and "A town has
  // fallen". The loading sheet wears the class too and is left out: it is up
  // while a game is built, not while one is played. The leader plate is a
  // plate on a ribbon over the board, not a sheet, and is left out with the
  // cards an event raises (an offer, a Triumph, a bead, a confirm, the age
  // plate, the census scroll, the war dispatch, the great person's ceremony);
  // so is everything the player uses while watching the
  // board (the city screen, the unit card, Buy Tiles, the lens), which is not
  // an overlay at all.
  //
  // A screen counts only after its opening fade has ended, because the board
  // shows through the fade. A finished fade that holds its last frame (`both`)
  // is still listed by `getAnimations`, so the test is its play state, not
  // whether the list is empty. A closing sheet is `hidden` at once, so the
  // board moves again under its leaving fade.
  const opaqueScreens = [statecraftOverlayEl, inPlayOverlayEl, abacusOverlayEl, landingEl];
  const dimmingScreens = [
    techOverlayEl,
    ...document.querySelectorAll<HTMLElement>('.statecraft-overlay:not(.loading-overlay)'),
  ].filter((screen) => !opaqueScreens.includes(screen));
  const settled = (screen: HTMLElement): boolean =>
    !screen.hidden && screen.getAnimations().every((fade) => fade.playState === 'finished');
  renderer.setCoverCheck?.(() =>
    opaqueScreens.some(settled) ? 'opaque' : dimmingScreens.some(settled) ? 'dimmed' : null,
  );

  const cityPanel: CityPanel = createCityPanel({
    signal,
    suggestBuilds: (state, seat, city, preview) =>
      suggestionsOn && suggestionRanker !== null
        ? townSuggestions(state, seat, city, suggestionRanker.current(state, seat), preview)
        : { builds: [], buy: null },
    adviceStamp: () => (suggestionsOn ? 'on' : 'off'),
    container: cityPanelEl,
    getGame: () => game,
    localPlayerId: () => controls.localPlayerId(),
    getCity: () => controls.openCity(),
    onClose: () => controls.setOpenCity(null),
    // The panel dispatches for itself too — the star chart's argument exactly.
    onCommitted: (command, result) => controls.reportCommand(command, result),
    isCitizenMode: () => controls.isCitizenMode(),
    isBuyMode: () => controls.isBuyMode(),
    setBuyMode: (on, bank) => controls.setBuyMode(on, bank),
    buyBank: () => controls.buyBank(),
    onOpenTrade: () => trade?.open(),
    // The ‹ › arrows beside the town's name open the previous or next town the
    // same way a banner click does (batch UX6); without this they are not drawn.
    onOpenCity: (cityId) => controls.setOpenCity(cityId),
    // The city mode prints its one board instruction while the guide is up (or
    // while Buy Tiles is armed, which the panel knows for itself). The guide is
    // this page's, exactly as the confirm card is.
    isTutorialActive: () => tutorial.enabled(),
    // The **second** verb on any sheet that asks before it acts, and the asking
    // is here for `onDisband`'s reason exactly: the card is a surface this page
    // owns, and the act underneath it must stay reachable without one. Dismissing
    // a guildsman cannot be taken back — they return to the fields and the town's
    // guild bar restarts with them — which is the whole test for this card.
    askConfirm,
    // **The rites are the city's verb** since the fewer-things pass. The panel
    // owns the rows and the board's funnel owns the dispatch, exactly as the
    // Buy Tiles button owns the mode and `controls.ts` owns the click.
    riteOptions: (cityId) => controls.riteOptions(cityId),
    onPreview: cells => renderer.setActionPreview?.(cells),
    performRite: (cityId, rite) => controls.performRite(cityId, rite),
    onOpenRites: (cityId) => religion?.openRitesFor(cityId),
    onChanged: () => {
      renderer.invalidate();
      updatePanel(null, renderer.getHover());
    },
  });
  // The suggestions switch repaints what shows suggestions: the star chart and
  // the open town, through the one refresh every other change takes.
  repaintSuggestions = () => updatePanel(null, renderer.getHover());
  gameDisposers.push(() => {
    repaintSuggestions = () => {};
  });

  /**
   * The unit sheet, in the same slot as the city screen. It reads the selection
   * from `controls` rather than from the argument `updatePanel` was handed, and
   * founding is its action rather than the context card's — the blocker string
   * is the same one the reducer decides by.
   */
  const unitPanel: UnitPanel = createUnitPanel({
    signal,
    container: unitPanelEl,
    getGame: () => game,
    getUnit: () => controls.selectedUnit(),
    foundCityBlocker: () => controls.foundCityBlocker(),
    onFoundCity: () => {
      controls.foundCity();
      updatePanel(null, renderer.getHover());
    },
    cancelOrderBlocker: () => controls.cancelOrderBlocker(),
    onCancelOrder: () => {
      controls.cancelOrder();
      updatePanel(null, renderer.getHover());
    },
    fortifyBlocker: () => controls.fortifyBlocker(),
    onFortify: () => {
      controls.fortify();
      updatePanel(null, renderer.getHover());
    },
    fortifyUntilHealedBlocker: () => controls.fortifyUntilHealedBlocker(),
    onFortifyUntilHealed: () => {
      controls.fortifyUntilHealed();
      updatePanel(null, renderer.getHover());
    },
    sleepBlocker: () => controls.sleepBlocker(),
    onSleep: () => {
      controls.sleepUnit();
      updatePanel(null, renderer.getHover());
    },
    autoExploreBlocker: () => controls.autoExploreBlocker(),
    onAutoExplore: () => {
      controls.setAutoExplore(!(controls.selectedUnit()?.autoExplore === true));
      updatePanel(null, renderer.getHover());
    },
    skipBlocker: () => controls.skipBlocker(),
    onSkip: () => {
      controls.skipUnit();
      tutorial.note({kind:'event',event:'skipUnit'});
      updatePanel(null, renderer.getHover());
    },
    isUnitSkipped: () => controls.isUnitSkipped(),
    improvementOptions: () => controls.improvementOptions(),
    onPreview: cells => {
      previewCells = cells;
      previewLabels.refresh();
      renderer.setActionPreview?.(cells);
    },
    onBuildImprovement: (id) => {
      controls.buildImprovement(id);
      updatePanel(null, renderer.getHover());
    },
    chopBlocker: () => controls.chopBlocker(),
    chopPreview: () => controls.chopPreview(),
    chopTechName: () => controls.chopTechName(),
    onChop: () => {
      controls.chop();
      updatePanel(null, renderer.getHover());
    },
    repairImprovementBlocker: () => controls.repairImprovementBlocker(),
    onRepairImprovement: () => {
      controls.repairImprovement();
      updatePanel(null, renderer.getHover());
    },
    removeImprovementBlocker: () => controls.removeImprovementBlocker(),
    removeImprovementName: () => controls.removeImprovementName(),
    onRemoveImprovement: () => {
      controls.removeImprovement();
      updatePanel(null, renderer.getHover());
    },
    pillageBlocker: () => controls.pillageBlocker(),
    onPillage: () => {
      controls.pillage();
      updatePanel(null, renderer.getHover());
    },
    prophetRows: () => controls.prophetRows(),
    onProphetAct: (verb) => {
      // Two of the four deal a hand, and the offer card is raised by
      // `controls.prophetAct` itself through the `onOfferReligion` seam — the
      // same one the End Turn blocker uses, so there is one path from "a belief
      // was drawn" to "the card is on screen".
      controls.prophetAct(verb);
      updatePanel(null, renderer.getHover());
      religion?.refresh();
    },
    greatPerson: () => controls.greatPersonView(),
    // Either verb spends the whole piece and hangs its legacy on the government,
    // so the Statecraft screen is refreshed the way the Religion screen is after
    // a rite: the collection's "in force" list has just grown a line.
    onGreatPersonAct: () => {
      controls.greatPersonAct();
      updatePanel(null, renderer.getHover());
      statecraft?.refresh();
    },
    onGreatPersonWork: () => {
      controls.greatPersonWork();
      updatePanel(null, renderer.getHover());
      statecraft?.refresh();
    },
    startRouteBlocker: () => controls.startRouteBlocker(),
    // The **fourth** door to the Trade screen, and the only one that carries a
    // chooser: the piece in hand is the caravan every Start on that screen will
    // spend, which is what makes "select a trader, choose a route" one gesture
    // rather than two unrelated ones.
    onStartRoute: () => trade?.open(controls.selectedUnit()?.id ?? null),
    routeReading: () => controls.routeReading(),
    routeSlotsLine: () => controls.routeSlotsLine(),
    onCancelRoute: () => {
      controls.cancelRoute();
      updatePanel(null, renderer.getHover());
    },
    onOpenTrade: () => trade?.open(),
    disbandBlocker: () => controls.disbandBlocker(),
    // The **only** verb on this sheet that asks before it acts, and the asking
    // is here rather than in `controls` or in the panel for the reason the
    // confirm card exists at all: the card is a surface this page owns, and the
    // act underneath it must stay reachable without one. The words are the
    // simulation's own figures through `disbandPrompt` — the same upkeep the
    // row's hint and the sheet's note quote, so the card cannot promise a
    // saving the other two do not.
    onDisband: () => {
      const unit = controls.selectedUnit();
      if (!unit) return;
      const { title, body } = disbandPrompt(unit);
      askConfirm({ title, body, confirmLabel: 'Disband', cancelLabel: 'Keep' }, () => {
        controls.disbandUnit();
        updatePanel(null, renderer.getHover());
      });
    },
    onClose: () => controls.clearSelection(),
  });

  /**
   * Puts a game on the built page: a fresh one from the landing's fields when
   * `next` is `null`, or a loaded one when it is not.
   *
   * The two are deliberately one function. "After a load the game boots exactly
   * as a fresh game does" is not a thing to remember to do — it is what happens
   * because there is no second path to get it wrong in. The only branch is the
   * seat, and the sentence at the end.
   */
  async function adoptGame(next: Game | null): Promise<void> {
    // Keep the current game intact if background construction fails. The
    // landing remains busy until the replacement board is ready to adopt.
    const replacement = next ?? (await createGameAsync(currentConfig()));
    if ('preparePaintedMap' in renderer) await (renderer as Renderer3D).preparePaintedMap(replacement.state.map, terrainBuildProgress);
    // A direct load need not visit the landing. Finish any staged arrangement
    // against the old game and clear its delayed work before swapping state.
    // The sweep closes every surface in the register: the star chart, the
    // Abacus, the standings, the Ledger and the rest of the old game's sheets,
    // and the news queued behind the dispatch, the offer and the Triumph and
    // bead sheets.
    screens.closeAll();
    suspendGame?.();
    // An announcement about the game that just ended has nothing to say about
    // the one starting, so it goes with it.
    splash.clear();
    // Nor does its chronicle, and the whole of it goes: the log is view state
    // and belongs to one game (see `notifications.ts`). Every seat's, because
    // every seat is being re-dealt. `controls.refresh` re-baselines the sighting
    // watcher against the new board a few lines down, so the first poll of the
    // new game says nothing about ground it starts already knowing.
    notificationLog.clear();
    toasts?.clear();
    // A decided game belongs to the game that decided it, and so does every
    // bead taken in it, and the bead news still queued.
    clearBeadNews();
    // The scoreboard's rods are re-strung — the new table may seat different
    // people — but not now: `refresh` only marks them stale, and the rebuild
    // happens on the next open, if there ever is one.
    abacus?.refresh();
    game = replacement;
    workBulletin.reset();
    // The turn guard is about *this* game's turns. A resumed game is very often
    // at a turn number the last one also reached, and without this its first
    // autosave would be swallowed as a duplicate.
    autosave.reset();
    renderer.setGameState(game.state);
    controls.refresh(next === null ? 0 : resumeSeat(game.state));
    // The Statecraft screen looks at the new game now, so the commissions and
    // charters it starts with are not marked "New" and the first draft is.
    statecraft?.refresh();
    // A brand-new game only — see `boot`'s matching line and the boot-camera
    // ruling (2026-08-30). A loaded save keeps the refresh's own framing.
    if (next === null) renderer.focusOpening?.(openingFocus(game.state, controls.localPlayerId()));
    updateMapInfo();
    updatePanel(null, null);
    // The guide, on the same two terms `boot` sets it on below: a fresh table
    // gets the age I plate and then the pamphlet-then-sequence opening
    // (`openNewGame`), a resumed one never does (a save carries no tutorial
    // state, so there is no way to know which of those steps were taken forty
    // turns ago — see `Tutorial.resume`).
    if (next === null) openNewGame();
    else tutorial.resume();
    backgroundPlansEnabled = true;
    scheduleBotPreparation('turn');
    report();
    // The name follows the game, so an export straight after a load offers the
    // file the player recognises rather than the house default.
    if (next !== null) {
      controls.announce(`Resumed at turn ${game.state.turn}.`);
    }
  }

  // --- the menu's save verbs ------------------------------------------------

  /** The ☰ menu's one message line: what the last press did, or why it did not. */
  function saveNote(text: string, isError: boolean): void {
    menuSaveNoteEl.textContent = text;
    menuSaveNoteEl.hidden = false;
    menuSaveNoteEl.classList.toggle('is-error', isError);
  }

  /**
   * Writes a slot and says so. The one place a save is taken from the menu, so
   * the shelf-dependent surfaces are refreshed in exactly one place too.
   *
   * `writeSave` packs the save asynchronously, but it takes the JSON before its
   * first await, so the save is the game as it is now; the turn is read now too.
   */
  function saveTo(slotId: string, name: string): void {
    const turn = game.state.turn;
    void writeSave(saveStorage, slotId, makeSavePayload(game, name, Date.now())).then((result) => {
      if (!result.ok) {
        saveNote(result.error, true);
        return;
      }
      currentSaveName = name;
      saveNote(`Saved “${name}” at turn ${turn}.`, false);
      savesPanel.refresh();
      refreshResumeRow();
    });
  }

  menuSaveButton.addEventListener('click', () => {
    resetSaveMenu();
    saveTo(QUICKSAVE_SLOT, 'Quick Save');
  }, { signal });

  menuSaveAsButton.addEventListener('click', () => {
    resetSaveMenu();
    saveAsForm.hidden = false;
    saveAsNameInput.value = currentSaveName === 'Magister Ludi' ? '' : currentSaveName;
    saveAsNameInput.focus();
    saveAsNameInput.select();
  }, { signal });

  saveAsCancelButton.addEventListener('click', () => {
    resetSaveMenu();
    menuSaveAsButton.focus();
  }, { signal });

  /**
   * Save As, with the overwrite confirm folded into the button rather than into
   * a second surface: the first submit of a name already on the shelf says so
   * and arms the confirm, and submitting *that same name* again goes through.
   * Typing a different name disarms it, so the confirm cannot be spent on a save
   * the player did not mean to answer for.
   */
  saveAsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = saveAsNameInput.value.trim();
    if (name === '') {
      saveNote('Give the save a name.', true);
      saveAsNameInput.focus();
      return;
    }
    const slotId = namedSlotId(name);
    if (pendingOverwrite !== slotId && readSlot(saveStorage, slotId) !== null) {
      pendingOverwrite = slotId;
      saveAsGoButton.textContent = 'Overwrite';
      saveNote(`A save called “${name}” already exists.`, true);
      return;
    }
    pendingOverwrite = null;
    saveAsForm.hidden = true;
    saveAsGoButton.textContent = 'Save';
    saveTo(slotId, name);
  }, { signal });

  menuLoadButton.addEventListener('click', () => {
    resetSaveMenu();
    // The menu goes as the list opens: the list is a screen, and the registry
    // closes the cards under a screen.
    openSaves();
  }, { signal });

  // Replay the introduction and reset local lessons without starting a new game.
  menuTutorialButton.addEventListener('click', () => {
    menu.close();
    tutorial.replay();
    pamphlet.show(() => tutorial.refresh());
    tutorialToggle.checked = tutorial.enabled();
  }, { signal });

  menuExportButton.addEventListener('click', () => {
    resetSaveMenu();
    // Straight off the live game rather than out of a slot: Export is "give me
    // *this*", and asking the player to save first would be an extra step whose
    // only purpose is to make the file exist somewhere else first.
    const payload = makeSavePayload(game, currentSaveName, Date.now());
    downloadJson(exportFilename(payload), JSON.stringify(payload));
    saveNote(`Exported ${exportFilename(payload)}.`, false);
  }, { signal });

  /**
   * The End Turn press, in two halves: the button raises, *then* the bots think.
   *
   * The freeze this exists to remove was never in the simulation — it was in
   * *when* the simulation ran. `controls.endTurn` plays every seat nobody is
   * sitting in before it commits this one's (`onBeforeEndTurn` above), and doing
   * that inside the click's own handler means the browser is never given a frame
   * between the mousedown that painted the button pressed and the handler's
   * return: by turn 88 the button sits visibly held for the better part of a
   * second while the rivals think (user, `docs/flags.md` note 14). So the press
   * is split —
   *
   *   · this frame: the button raises, goes quiet and says what is happening.
   *     A DOM change and nothing else, so it costs nothing to paint;
   *   · two hops later: the bots take their turns and the turn resolves, exactly
   *     as before, with the three beats behind it (marches → turn card → camera)
   *     untouched and in the same order.
   *
   * **Two hops, not one.** `requestAnimationFrame` runs *before* the paint it is
   * scheduled for, so a drive started in that callback would block the very
   * frame it was waiting on. The `setTimeout` after it is the hop that lands
   * once the frame has been committed, and it is what makes the raise visible.
   *
   * A press that is only going to bounce off a blocker keeps the old, instant
   * path: it ends no turn, drives no bot and has nothing to wait for, and a
   * working state that flashed for a frame on the way to a city screen would be
   * a lie about what the press did. The *soft* pause is the one deliberate gap:
   * whether a press is the sentence or the turn is a fact only `controls` holds
   * (it counts the acknowledgement), and reading the pause here would take the
   * instant path on the second press — the one that actually drives the bots —
   * which is the freeze back. So a pause press wears the working state for the
   * one frame it takes to put its card up, and that is the cheaper wrong.
   */
  function pressEndTurn(force: boolean): void {
    // The button is disabled while it works, but ⏎ does not go through a
    // disabled attribute (`controls.ts`'s key handler calls straight in), so the
    // guard that makes a second press a no-op lives here rather than on the DOM.
    if (endTurnWorking) return;
    if (!force && controls.endTurnBlocker() !== null) {
      controls.endTurn(force);
      updatePanel(null, renderer.getHover());
      return;
    }
    endTurnWorking = true;
    // Both arguments are ignored while the flag is up — the working branch is
    // the first thing that function answers — and they are passed as the empty
    // reading rather than looked up, because a blocker is exactly what this
    // press has just established there is none of.
    showEndTurnState(null, null);
    endTurnRaf = window.requestAnimationFrame(() => {
      endTurnRaf = 0;
      endTurnTimer = window.setTimeout(async () => {
        endTurnTimer = 0;
        const generation = endTurnGeneration;
        try {
          await endTurnBehindTheBots(force);
        } finally {
          // In a `finally` because a button stuck at "The others are moving…" is
          // a game the player cannot go on playing: whatever the resolution did,
          // the corner comes back. Unless the game was torn down while the bots
          // thought, in which case the teardown has already put it back.
          if (generation === endTurnGeneration) endTurnWorking = false;
        }
        // The repaint that ends the wait, and the same one the click always did:
        // `updatePanel` is where the button's state is recomputed, so the label
        // returns to "End Turn" (or to whatever the new turn owes) here.
        if (generation === endTurnGeneration) updatePanel(null, renderer.getHover());
      }, 0);
    });
  }

  /**
   * Ends this seat's turn with the other empires thinking in the bot worker.
   *
   * `controls.endTurn` runs the gates (puppet picks, blockers, the soft pause),
   * then the bots (`onBeforeEndTurn`), then this seat's own `endTurn`. The
   * bots now have to wait for a worker, and `controls.endTurn` cannot wait, so
   * it is called twice:
   *
   *   1. with `botsToTheWorker` up. If a gate stops the press it returns as it
   *      always did. If the gates pass and a bot still owes its turn, the hook
   *      throws `BOTS_TO_THE_WORKER` before anything else runs;
   *   2. after the worker's commands have been applied here, with `force`,
   *      because the gates were passed in step 1 and nothing has been ordered
   *      since (the board takes no orders while `endTurnWorking` is up, and the
   *      twin checks the log did not move). The hook finds every bot finished
   *      and the turn goes in, so the resolution and its three beats (marches,
   *      turn card, camera) run exactly as before.
   *
   * If the worker's commands could not be used (no worker, an error, the log
   * moved), step 2 is the ordinary press, gates and all, and the bots play on
   * this thread as they did before the worker existed.
   *
   * While the worker thinks the page keeps drawing: the button says "The others
   * are moving…", panels scroll, hovers read out, and the board takes no
   * orders (`isInputBlocked`). What is left on this thread is applying the
   * bots' commands and the turn's resolution.
   */
  async function endTurnBehindTheBots(force: boolean): Promise<void> {
    const generation = endTurnGeneration;
    botsToTheWorker = true;
    try {
      controls.endTurn(force);
      return;
    } catch (error) {
      if (error !== BOTS_TO_THE_WORKER) throw error;
    } finally {
      botsToTheWorker = false;
    }
    const outcome = await botTwin.drive(
      () => game,
      (command, result) => controls.reportCommand(command, result),
    );
    if (generation !== endTurnGeneration || outcome === 'cancelled') return;
    controls.endTurn(outcome === 'applied' ? true : force);
  }

  // Shift is the override, on the button as well as on the key it wears: a
  // keyboard activation of a focused button carries the modifier through to the
  // click, so Shift ⏎ and Shift-click are genuinely one gesture.
  endTurnButton.addEventListener('click', (event) => {
    pressEndTurn(event.shiftKey);
  }, { signal });

  /**
   * What the Statecraft pause opens: the charter card for a banked government,
   * and the screen for an Order outside its slot. A press of End Turn and the
   * pause's row in the waiting list both come here.
   */
  function openStatecraftPause(kind: StatecraftPause): void {
    if (kind === 'government') showStatecraftOffer();
    else statecraft?.open();
  }

  /**
   * End Turn's badge and waiting list (batch UX4, `src/ui/endTurnList.ts`). A
   * row goes where a press of End Turn would go for its item: the board's own
   * `goToBlocker` for a blocker, and the waiting Statecraft thing for the
   * pause. The repaint after it is the one a press makes, so the label and the
   * list catch up with whatever the row changed (a cart waved off, a city
   * opened).
   */
  endTurnList = createEndTurnList({
    button: endTurnButton,
    badge: requireElement('end-turn-more'),
    list: requireElement('end-turn-list'),
    onPick: (item: WaitingItem) => {
      if (item.kind === 'pause') openStatecraftPause(item.pause);
      else controls.goToBlocker(item.blocker);
      updatePanel(null, renderer.getHover());
    },
  });
  gameDisposers.push(() => endTurnList?.dispose());

  // Entry LVII's register, for a pair of pending hops rather than a listener: a
  // game torn down between the press and the drive would otherwise resolve a
  // turn on a board that is no longer on screen.
  function cancelPendingEndTurn(): void {
    if (endTurnRaf !== 0) window.cancelAnimationFrame(endTurnRaf);
    if (endTurnTimer !== 0) window.clearTimeout(endTurnTimer);
    endTurnRaf = 0;
    endTurnTimer = 0;
    endTurnWorking = false;
    backgroundPlansEnabled = false;
    botPreparation.cancel();
    botTwin.cancel();
    endTurnGeneration += 1;
  }
  gameDisposers.push(cancelPendingEndTurn);
  window.addEventListener('resize', () => renderer.resize(), { signal });

  updateMapInfo();
  updatePanel(null, null);
  renderer.resize();
  // After the first resize, never before: a 3D board framed against a viewport
  // that had not been laid out yet re-frames itself in `resize`, which would
  // undo the opening view of the local player's units.
  //
  // The seat is the one thing the first press can differ about: a fresh game
  // opens at seat 0, and a resumed one at whichever seat its flags imply (see
  // `resumeSeat`). Everything above this line was built the same way either way.
  controls.refresh(initial === null ? 0 : resumeSeat(game.state));
  if (initial !== null) controls.announce(`Resumed at turn ${game.state.turn}.`);
  // Said once the board is up, so the player knows why the game looks plainer.
  if (graphicsFallbackNotice !== null) controls.announce(graphicsFallbackNotice);
  // A brand-new game only: the refresh above already panned to the local
  // seat's units (see `GameControls.refresh`), and this replaces that framing
  // with a close-in start on the founder — a loaded save keeps what the
  // refresh gave it (2026-08-30, the boot-camera ruling).
  if (initial === null) renderer.focusOpening?.(openingFocus(game.state, controls.localPlayerId()));
  // Last, after the camera has framed the board: the coach card is placed
  // against elements the refresh above has just rebuilt. A brand-new game
  // opens on the age I plate, and its close begins the pamphlet and the
  // sequence (`openNewGame`).
  if (initial === null) openNewGame();
  else tutorial.resume();
  backgroundPlansEnabled = true;
  scheduleBotPreparation('turn');
  // Restart and load keep these controls and cancel work for the previous game.
  suspendGame = () => {
    workBulletin.clear();
    warDispatch?.clear();
    cancelPendingEndTurn();
    splash.clear();
    offerCard.clear();
    agePlate?.clear();
    wonderPlate?.clear();
    opusClose?.clear();
  };
  takeOverGame = adoptGame;
}
