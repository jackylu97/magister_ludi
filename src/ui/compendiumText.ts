/**
 * The Compendium's written shelves — the Introduction and the Concepts.
 *
 * Every other shelf in the Compendium is *generated*: a row of the data and the
 * sim's own describer, so a number on the page is a number the game is actually
 * using. These two shelves are the exception, and they are kept in their own
 * module so the exception is legible: **prose about how the game is played, and
 * never about a number.** Nothing here names a cost, a rung or a percentage;
 * where a figure matters the sentence points at the shelf that prints it. That
 * is what lets `compendium.ts` keep its digit-free rule and what keeps this file
 * true after every balance edit.
 *
 * Voice and shape (user rulings, 2026-08-27): plain and matter-of-fact, written
 * for someone who has never played a game like this. Every entry runs in the
 * same order — what the thing is and why it matters, then what you actually do,
 * then the precise rules last, under a paragraph that begins "Details:". Terms
 * are explained before they are used.
 */

import type { CompendiumEntry } from './compendium';
import { pamphletEntry } from './pamphlet';

/** A shelf entry with nothing but prose — the two written shelves' shape. */
function written(
  section: 'intro' | 'concept',
  id: string,
  name: string,
  eyebrow: string,
  glyph: string,
  paragraphs: readonly (string | { heading: string; text: string })[],
  flavor: string | null = null,
): CompendiumEntry {
  return {
    id: `${section}:${id}`,
    section,
    name,
    eyebrow,
    mark: { kind: 'glyph', glyph },
    rows: [],
    clauses: paragraphs.map((p) => typeof p === 'string' ? { text: p } : p),
    flavor,
    written: true,
  };
}

// --- the Introduction --------------------------------------------------------

export const INTRO_ENTRIES: readonly CompendiumEntry[] = [
  // The printed pamphlet, first on the shelf: the leaflet a new player is
  // handed before the tutorial's first step lives here forever after
  // (`pamphlet.ts` — one table, and this page is its second mount). The book
  // still *opens* on How to play (`DEFAULT_ENTRY`); the pamphlet is where the
  // overlay's dismissal note and the tutorial's last card point back to.
  pamphletEntry(),
  written(
    'intro',
    'howToPlay',
    'How to play',
    'start here',
    '❧',
    [
      'Select your [[unit:settler|Settler]] and choose Found City. The marked starting tile is a good place for your capital. Build a Scout to explore or a Warrior to protect your borders. You can open your city again by clicking its banner.',
      { heading: 'Growing your city', text: 'Citizens work tiles automatically. Spare food grows the city. Production goes to the first build in the queue. A [[unit:worker|Worker]] can improve tiles.' },
      { heading: 'Choosing research', text: 'Close the city. Click Choose research at the top left. Hover to see what each technology unlocks, then pick one to receive your science.' },
      { heading: 'Exploring and ending a turn', text: 'Select a unit and right-click to move, or press M and click. The bottom right button finds unfinished tasks. When it says End Turn, press Enter.' },
      { heading: 'Your first draft', text: 'Culture earns cards. Check the countdown beside Statecraft. In Council, give your [[concept:playingOrder|Order]] a matching chair and confirm.' },
      'See [[intro:pamphlet|First steps]] and [[intro:goal|How to win]].',
    ],
  ),
  written(
    'intro',
    'goal',
    'How to win',
    'the Great Work or conquest',
    '✶',
    [
      'Win by completing [[concept:projection|Projection]] or by being the last empire in the game. Score ranks the empires. The highest score alone does not win.',
      { heading: 'Wagers and beads', text: 'Complete [[wager:about|wagers]] to earn beads. The [[project:greatWork|Great Work]] opens for everyone when any empire learns Alchemy or takes a Tier V Order. You can begin with no beads. Each [[bead:about|bead]] increases the points you earn.' },
      { heading: 'Building and defending', text: 'Open the Abacus and select the Great Work. Fund each stage, choose its boon and defend the city you choose for Projection until the deadline.' },
      { heading: 'Conquest', text: 'For conquest, take the last city of each rival empire. You do not need to defeat the barbarians. A game that started with only one empire has no winner.' },
    ],
  ),
  written(
    'intro',
    'aTurn',
    'A turn, in order',
    'what happens when you press End Turn',
    '⟳',
    [
      'A turn is the game\'s unit of time. During your turn you can do as much or as little as you like, in any order: move units, change what cities build, pick research, answer choices. Nothing happens in the world until you press End Turn.',
      { heading: 'Between turns', text: 'When every player has pressed End Turn, the game resolves the turn: units carry out their orders, cities produce, grow and build, research advances, and so on. Then a new turn starts and your units can move again.' },
      { heading: 'Unfinished actions', text: 'If something still needs your decision, End Turn will not proceed and the button will say why — for example a city with nothing in its build queue, or no technology chosen. Deal with it, or skip it if you really want to.' },
      'Details: the resolution always runs in the same fixed order — standing orders move; cities collect yields, grow and complete every item in their queue that their production pays for; research completes every queued technology that your science pays for; culture accumulates toward the next card draft; borders expand; barbarian camps spawn units; every unit\'s movement is refilled. Because all players move at once, two units can be ordered onto the same hex in one turn; orders are resolved in the order they were given, and a unit that could not finish its move keeps its orders.',
    ],
  ),
  written(
    'intro',
    'readingTheSheet',
    'Reading the numbers',
    'hover to see where a number comes from',
    '▤',
    [
      'The game shows a lot of numbers — how much food a city makes, what a unit costs, how strong it is in a fight. You never have to take one on trust: hover the mouse over almost any number and a breakdown appears, listing each thing that contributed and how much.',
      { heading: 'Checking a number', text: 'This is the fastest way to learn the game. If a city is not growing, hover its food figure and see what is eating it. If an attack looks weak, hover the strength and see which bonuses apply.' },
      'Details: each breakdown lists its sources with their amounts and shows the total under a double line; there is no hidden arithmetic beside the list. On a card, a struck-through line is an effect that is designed but not yet implemented, and a line in lighter text is a note; everything else on the card is in effect.',
    ],
  ),
];

// --- the Concepts ---------------------------------------------------------------

export const CONCEPT_ENTRIES: readonly CompendiumEntry[] = [
  written('concept', 'playingOrder', 'Playing an Order', 'from your hand to Council', '❧', [
    'Taking a card adds it to your collection. Open Statecraft to see Council. Select the Order, then a chair of its type or a Wildcard chair. You can also drag the card.',
    { heading: 'Confirming a seat', text: 'Confirm applies your changes. Closing Council also applies a valid arrangement. Use Revert before leaving to discard it. The seal shows how long a new Order must stay.' },
    { heading: 'The Palace School', text: 'For example, The Palace School gives your capital science and culture while seated. Check the research and draft estimates after you confirm. In play lists active effects.' },
    { heading: 'Other card types', text: 'A [[concept:scaler|Scaler]] grows while seated. A [[concept:commission|Commission]], [[concept:charter|Charter]] or [[concept:boon|Boon]] needs no chair. See [[concept:statecraft|Statecraft]] for upgrades and governments.' },
  ]),
  written('concept', 'projection', 'Projection', 'the final defence', '✶', [
    'After you finish the [[project:greatWork|Great Work]] stages and choose each boon, open the Abacus and choose a city you own to defend. Starting Projection ends all your friendships.',
    { heading: 'Holding the city', text: 'Hold that city until the turn shown on the Abacus to win. If it changes hands, the countdown stops, even if you immediately take it back. You keep your stages and can begin a new Projection.' },
    { heading: 'Stopping a rival', text: 'If a rival begins Projection, check the Abacus for their city and deadline. Capturing that city in time stops their attempt. See [[intro:goal|How to win]].' },
  ]),
  written('concept', 'diplomacy', 'Diplomacy and relations', 'empires and independent towns', '⚑', [
    'Open Diplomacy and select a leader in Relations to see their ties to the empires you know. To propose an agreement, choose the leader under Trade.',
    'For example, if two empires are friends, their units may cross each other’s borders. See [[concept:friendship|Friendship and alliances]] for terms and renewal.',
    'Choose [[town:about|Independent towns]] for quests, envoys and patrons. To hire a caravan instead, open [[concept:trade|Routes]] on the map.',
  ]),
  written(
    'concept',
    'yields',
    'Yields',
    'what your cities produce',
    '⚙',
    [
      'A "yield" is anything a city produces each turn. There are six: food, production, gold, science, culture and faith. Food makes the city grow. Production builds units and buildings. Gold goes into your treasury to buy things. Science researches technologies. Culture earns you cards and expands your borders. Faith earns your empire its gods, and pays for rites and for prophets and the other clergy.',
      'Where yields come from: each of your citizens works one hex near the city, and that hex pays whatever its terrain, resource and improvement are worth — a grassland hex gives food, a hill gives production, a farm adds more food, a mine adds more production. Buildings add more on top. So a city grows by getting more citizens, working better hexes, and building.',
      { heading: 'Reading yields', text: 'You can see a city\'s yields on its screen, and every hex\'s yield by hovering it — or all at once with the yields lens, which paints each hex\'s pay straight onto the map. Citizens are placed automatically, and every yield counts when the city chooses their hexes. Food counts the most in the first age and less in each age after it, until it counts the same as production. If that choice would leave a city hungry, it moves citizens onto food until its people are fed. You can lock a citizen to a hex you want worked. You can also point a whole city at food, production or gold from its screen, or tell it to avoid growing, in which case it works the ground that feeds it and no more — a focus never starves a town, and a hex you have locked is worked whatever the focus says.' },
      'Details: if a hex has both hills and a feature such as forest, the feature\'s yield is what counts. The city\'s own hex is always worked. Bonuses from cards, luxuries and the happiness and authority meters are percentages, applied in two stages — city-level bonuses first, then empire-level — with all the percentages in one stage added together before they are applied. A city that is building a settler puts its citizens on production rather than food until it is done.',
    ],
  ),
  // Batch R2d: "supplies" is a game term, and every card clause that means it
  // links here (`suppliesWord` in `src/sim/statecraft/describers.ts`). The
  // first paragraph is the definition a keyword's hover card shows.
  written(
    'concept',
    'supplies',
    'Supplies',
    'which buildings give which yields',
    '⊕',
    [
      'A building supplies a yield if it is one of that yield\'s buildings, or if the building itself, a card or a luxury puts that yield on it.',
      { heading: 'Building types', text: 'Most buildings belong to the buildings of one yield, named at the top of their page: a Temple is a faith building and a Library is a science building, so a Temple always supplies faith and a Library always supplies science. A building can supply other yields as well. A Library that one of your cards gives faith supplies faith too, for as long as the card gives it. Cards that count the buildings that supply a yield, or raise what those buildings pay, mean exactly these buildings.' },
      'Details: a card here is anything you hold as a card: your Orders, Doctrines and government, your gods and beliefs, your wonders and technologies, your great people\'s legacies, and your leader\'s own lines. A rite is not a card. What a rite pays goes to its town and not to any one building, so a rite never makes a building supply a yield. A yield that a card gives only under a condition counts only while the condition holds. A building you have not built yet supplies only what its kind and its own yields say. A military building supplies nothing by its kind alone.',
    ],
  ),
  written(
    'concept',
    'cities',
    'Cities and borders',
    'founding, growing, expanding',
    '⌂',
    [
      'A city claims land, feeds citizens and builds units and buildings. Found another city with a Settler when you can support it. Check [[concept:meters|Happiness and authority]] before expanding.',
      { heading: 'Choosing a site', text: 'Look for food, production and fresh water. A river, lake or oasis gives full growth. Away from fresh water, growth slows until you build an aqueduct.' },
      { heading: 'Reading the banner', text: 'The number is the population. The ring shows progress toward the next citizen. The banner also names the current build and the turns left. Click the banner to open the city.' },
      { heading: 'Citizens and borders', text: 'Surplus food fills the growth bar. A Granary saves some food after growth. Each new citizen can work another tile. Click a tile to pin a citizen there, then click again to release them. Culture expands your borders one tile at a time. Buy tiles lets you claim a particular tile for gold.' },
      { heading: 'The build queue', text: 'Production goes to the first item. Moving it down the queue keeps its progress. Leftover production goes straight to the next item, so a city can finish several builds in one turn.' },
      { heading: 'Guilds and specialists', text: 'As a city\'s buildings earn renown, some of its people leave the fields for the trades. A guild forms on its own, needs nothing from you, and takes one citizen off the land in exchange for what that trade pays — scholars study, merchants trade, engineers build, artists compose. Only a fraction of a city\'s people ever join one, and if you would rather have the hex back you can dismiss a guildsman from the city panel.' },
      { heading: 'Defending your city', text: 'Cities can be captured. Beat a city\'s defence down by attacking it, then deal with whoever is holding the gate: a melee (close-combat) unit that kills the last defender takes the city with the same blow, and an undefended city is taken by a melee unit simply attacking into it. Protect your own cities with walls and a unit stationed inside.' },
      'A captured city keeps its buildings and uses authority. Your oldest city is your capital. If you lose it, the next oldest becomes your capital.',
    ],
  ),
  // The Expansionist build of 2026-12-18: "connected" is a game term, and
  // every card clause that means the `connected` scope links here
  // (`connectedWord` in `src/sim/statecraft/describers.ts`). The first
  // paragraph is the definition a keyword's hover card shows.
  written(
    'concept',
    'connected',
    'Connected',
    'your capital and your towns with a trading post',
    '⊶',
    [
      'A connected town is your capital, or one of your towns that holds your established trading post.',
      { heading: 'Making a connection', text: 'To connect a town, send a trade route to or from it, by land or by sea. The route opens your trading post there. The post is established after some turns, and then the town stays connected, even when the caravan leaves. If the route ends before that, the post is lost. Your capital is always a connected town. Cards that name connected towns pay or count only these towns.' },
      'Pay: each connected town except your capital pays gold every turn, and its trading post pays gold too. A war or a blockade stops the gold of a trading post, but the town stays connected. A captured town that already holds your established trading post is connected at once. Roads do not connect a town.',
      'Details: a card can make other towns count as connected for your cards. The Pilgrim Roads does this for your towns that follow your religion.',
    ],
  ),
  written(
    'concept',
    'meters',
    'Happiness and authority',
    'the two limits on expansion',
    '☺',
    [
      'Two empire-wide meters, shown on the top bar, stop you from growing without limit. Happiness is about the size of your cities: every citizen demands some, and if you run out, growth slows down. Run far short and your cities stop growing, and your gold, science, culture and faith fall. Authority is about the number of your cities: each one costs some, and if you use more than you have, your borders stop growing and you cannot buy land. Go further over and your production, science and culture fall too.',
      { heading: 'Going over the limit', text: 'Neither is a hard wall — you can go over, you just pay for it. Keep happiness up with luxury resources, buildings such as Funeral Games, and cards. Keep authority up by building the right buildings and advancing through the ages, and by not founding cities faster than you can support them.' },
      'Details: a happiness surplus gives bonuses in steps. A happiness deficit slows growth, and a deep deficit stops growth and reduces gold, science, culture and faith by a percentage. Any authority deficit freezes your borders; a deep one reduces production, science and culture by a percentage. Hover a meter on the top bar for its sources and click it for the full breakdown. Each city\'s own buildings are combined into that city\'s demand line, so every city shows a single net figure.',
    ],
  ),
  written(
    'concept',
    'technology',
    'Technology',
    'research and the ages',
    '✦',
    [
      'Technologies unlock new things: units, buildings, improvements, and abilities. Your science yield researches them one at a time. Open the research screen to see the tree — later technologies require earlier ones, and they are grouped into ages that mark the game\'s progress from the earliest era onward.',
      { heading: 'Choosing a technology', text: 'To research something, click it. If it needs other technologies first, the game queues those first automatically. Hold Shift and click to add more to the queue, and the numbers on the tree show the order. When a technology is finished, the science left over goes to the next one in the queue at once, so one turn can finish several.' },
      'Details: your science goes into whichever technology you are researching, and it stays there. Aim somewhere else and the new one starts from nothing while the old one keeps what you had put into it, waiting for you to come back. Some technologies reveal a resource that was on the map all along — you cannot see or use it until then. Your empire moves into the next age when it holds enough of the current age\'s technologies. The age affects unit costs, how your cities look, and which great people can be recruited. A charter technology is one that only an empire holding its charter card may research. When you draft the charter, the technology appears on a shelf of its own at the foot of the research screen. It has a lower base research price than an ordinary technology in the same column. Its cost breakdown shows the discount. It does not count toward your age. The Technologies shelf lists them under their own heading.',
    ],
  ),
  written(
    'concept',
    'statecraft',
    'Statecraft',
    'cards that shape your empire',
    '♠',
    [
      'Statecraft is the game\'s policy system. Your culture yield earns you cards called Orders, which give your empire bonuses — more production toward units, cheaper land, extra happiness, and so on. You choose which Orders to use by placing them in your government\'s chairs.',
      { heading: 'Drafts', text: 'Each time you earn a hand, take one Order or choose Upgrade decks. You can spend faith to redraw. The price rises with each redraw. In Council, put an Order in a matching Military, Economic or Civic chair. A Wildcard chair accepts any type.' },
      { heading: 'Upgrading your decks', text: 'An upgrade gives up this pick for stronger Orders. You keep the cards you already own. Drafts cost more through Tier IV. Your decks can go one tier above your research age.' },
      { heading: 'Paying for an upgrade', text: 'Each tier has a fixed cost in culture. Banked culture counts toward it. Until you finish paying, culture earns no new drafts and the new government stays locked. You cannot cancel. Check Statecraft on the map for the time remaining.' },
      { heading: 'Governments and Doctrines', text: 'The first four upgrades offer a government. Compare the chairs before you choose. You can decide later. Adopting a government gives you one Doctrine draft. Take a permanent effect or pass to give it up. Tier V opens Orders only.' },
      { heading: 'Card effects', text: 'Some Orders carry a keyword, printed first on the card: [[concept:commission|Commission]], [[concept:charter|Charter]], [[concept:scaler|Scaler]] or [[concept:boon|Boon]]. Point at the keyword to read its rule. Commissions, charters and boons take no chair.' },
      'Details: a newly placed Order is locked for a few turns before it can be removed. Adopting a government keeps each placed Order in its chair where that chair still fits it, moves the rest to free chairs that fit them, clears every lock, and keeps your draft progress. The Orders shelf in this Compendium shows every card\'s exact effect.',
    ],
  ),
  written(
    'concept',
    'grantedUnit',
    'Granted unit',
    'unit selection',
    '⚔',
    ['When a grant names a unit class, you receive the strongest unit of that class you can currently build.'],
  ),
  // Batch DS8: the four card keywords. Each Order of one of these kinds prints
  // its keyword as its first clause (`describeCard`), and the keyword links
  // here. The first paragraph of each page is the rule the keyword's tooltip
  // shows, so it must stay true and short.
  written(
    'concept',
    'commission',
    'Commission',
    'a card keyword: a goal and a reward',
    '◎',
    [
      'A Commission starts when you draft it. You can work on every open commission at the same time.',
      'The card shows its goal, your progress and the reward. It takes no chair.',
      'At the end of each turn, a commission whose goal you have met pays its reward once. If the reward needs a target, it waits until one is available. The completed commission stays in your collection.',
    ],
  ),
  written(
    'concept',
    'charter',
    'Charter',
    'a card keyword: it opens a new thing',
    '◇',
    [
      'A Charter takes no chair. When you draft it, it opens something new for your empire, and that thing has its own page with its own rules.',
      { heading: 'Unlocks', text: 'What a Charter opens can be a technology to research, a building, a unit, a work for your workers or a rite. The card names it, and you can point at the name to read its page. The Charter stays in your collection, and you can never seat it, so it never takes the place of another card.' },
      'Details: a technology that a Charter opens is a charter technology. Only an empire that holds the Charter may research it.',
    ],
  ),
  written(
    'concept',
    'scaler',
    'Scaler',
    'a card keyword: it grows while it is seated',
    '△',
    [
      'A Scaler gains a little each time a thing happens while it is seated. The figure on the card shows what it gives now.',
      { heading: 'Tracking progress', text: 'The card says what it gains and when: "Gains … each time …". Before the first gain, the figure shows what the card gives at the start. If you take a Scaler out of its chair, it keeps what it has gained, and it gains again when you seat it again.' },
      'Details: a Scaler counts only the things that happen while it is seated. Some Scalers stop at a cap, and the card says the cap. A card that counts something over the whole game, seated or not, is not a Scaler.',
    ],
  ),
  written(
    'concept',
    'boon',
    'Boon',
    'a card keyword: it pays once, when you draft it',
    '✧',
    [
      'A Boon pays once, when you draft it. It takes no chair.',
      'The card says what it gives: "On draft: …". It pays at once, and then it stays in your collection. You can never seat a Boon, so it never takes the place of another card.',
    ],
  ),
  // Batch B1: the belief keyword. A follower belief that opens a faith house
  // prints it as its first clause (`describeCard`, read off `beliefKeyword`),
  // and the keyword links here. The first paragraph is the tooltip's rule.
  written(
    'concept',
    'faithHouse',
    'Faith house',
    'a belief keyword: a building bought with faith',
    '∩',
    [
      'A faith house is a building you buy with faith. You can never build it with production, and it can stand only in a town that follows the religion that opened it.',
      'A follower belief that carries this keyword opens one faith house, and the belief says what the house gives. Whoever owns a town that follows the religion may buy the house there, a rival included. If the town turns to another faith, no new house can be bought there, and a house already standing stays.',
    ],
  ),
  written(
    'concept',
    'religion',
    'Faith and religion',
    'gods, prophets, beliefs, followers',
    '🕯',
    [
      'Faith is a yield. [[building:shrine|Shrines]], [[building:altar|Altars]], [[building:temple|Temples]] and [[improvement:holySite|holy sites]] make it. You spend it on gods, on [[rite:about|rites]] and on religious units.',
      'Gods: when you have saved enough faith, the game offers you a hand of gods for your pantheon. A god you take is a bonus in every city you own for the rest of the game. Each god costs more faith than the last. The gods are on the [[belief:about|Beliefs]] shelf.',
      { heading: 'Founding a religion', text: 'A religion is a faith of your own, with a name. A [[unit:prophet|Prophet]] founds it; see [[concept:foundingReligion|Founding a religion]]. A world holds fewer religions than players, so founding one is a race.' },
      'Spread: a religion spreads to people, not to places. Each turn, holy sites, nearby cities that follow, cities that follow and are joined to the city by road (more weakly, unless a belief says otherwise), and trade routes press on each city in reach, and a [[concept:mission|mission]] presses on the city it is in. A capital that follows presses twice as hard as another city. When enough pressure is saved, one citizen of that city changes religion. A city follows a religion when more than half its citizens do. A new citizen follows nothing, so a large city converts slowly.',
      'Temple: in a city with a Temple, the religion the city follows presses harder. Other religions press at full strength.',
      'Beliefs: a religion holds beliefs, which a prophet draws. A follower belief works in every city that follows the religion, and it pays the owner of that city, a rival included. An enhancer belief changes how the religion spreads, and it pays the empire that holds the holy city. The holy city is the city whose land holds the first holy site. An empire that captures it gets what the religion pays. Your pantheon stays yours.',
      'Faith house: some follower beliefs carry the keyword [[concept:faithHouse|Faith house]], printed first on the belief. Each opens a building you buy with faith in a city that follows.',
      'A building that supplies faith is a faith building or a building with a positive faith yield, including effects that add faith to that building.',
      'Devout: a devout city is a city of yours that follows a religion whose holy city you hold. A city of a rival is never devout, even when it follows your religion.',
      'Religious units: the Prophet, the [[unit:apostle|Apostle]] and the [[unit:inquisitor|Inquisitor]] are bought with faith in a city. Each has charges, and its entry gives what each act costs. A card can change what an act costs.',
      'Details: each prophet and each apostle costs more faith than the last, and an inquisitor always costs the same. A rite costs the same each time you start one, and the price rises with each age. An enemy can take a holy site by capturing its hex or pillaging it. A captured city keeps its followers. The Faith screen shows your religion, its beliefs, what the holy city is paid and every city that follows.',
    ],
  ),
  // The pass of 2026-11-21: the Prophet's and the Apostle's entries link each
  // act to a page (the user: "could we add compendium links for 'founding a
  // religion' 'rites' 'proclaim' and 'holy sites'"). These two acts had no
  // page. The first paragraph of each is what the keyword's hover card shows.
  written(
    'concept',
    'foundingReligion',
    'Founding a religion',
    'an act of a prophet',
    '🕯',
    [
      'A prophet founds a religion on the hex where it stands. It builds a [[improvement:holySite|holy site]] there, and the religion is made from the gods your pantheon holds.',
      'Founding spends every charge of the prophet. You then draft beliefs for the religion. A world holds only a limited number of religions, so an empire that waits can find none left to found.',
      'See [[concept:religion|Faith and religion]] for how a religion spreads and what its beliefs pay.',
    ],
  ),
  written(
    'concept',
    'mission',
    'Missions',
    'an act of a prophet or an apostle',
    '✝',
    [
      'A mission presses one religion on the town it is in, every turn, for the rest of the game. A [[unit:prophet|Prophet]] or an [[unit:apostle|Apostle]] opens it: you choose a town you have found, and the unit walks there by itself.',
      { heading: 'Opening a mission', text: 'A mission opens some turns after the unit arrives. A town holds one mission of each religion. You cannot open one in a town of an empire you are at war with.' },
      { heading: 'Effects', text: 'A mission in the town of another empire pays you faith and culture each turn while the town follows your religion, and more faith from a larger town. War with that empire stops the pay until peace.' },
      'A mission stays when the town changes hands. It ends only when the town is destroyed.',
      'See [[concept:religion|Faith and religion]] for how conversion works.',
    ],
  ),
  written(
    'concept',
    'friendship',
    'Friendship and alliances',
    'pacts between two empires',
    '⚭',
    [
      'Two empires at peace can agree to be friends. Friends cannot declare war on each other, and each may cross the borders of the other. Open Diplomacy, choose an empire under Trade and select Declare friendship. Once eligible, select View alliances. Use Manage alliance to review an agreement.',
      { heading: 'Duration and renewal', text: 'A friendship runs for a fixed term and then renews by itself. Either side can give notice, and the friendship then ends when the term is over. Until then the notice can be taken back.' },
      { heading: 'Alliances', text: 'Two empires that have been friends for some turns can agree to one alliance. There are five types: trade, learning, culture, faith and defence. You can hold one of each type, each with a different empire. The card in Diplomacy shows what an alliance would pay both sides today.' },
      'A defence alliance answers an attack only. If another empire declares war on your ally, you are at war with it too. You stay out if your ally starts the war, or if you are friends with the attacker or have a truce with it. You also see what your ally sees.',
      { heading: 'Projection', text: 'An empire that begins the Projection loses all its friendships at once.' },
    ],
  ),
  written(
    'concept',
    'trade',
    'Trade and roads',
    'traders, routes, city connections',
    '⇄',
    [
      'Once you have researched [[tech:currency|Currency]], you can hire trade routes with gold on the Trade screen. Open it with Routes. Land routes lay roads. Sea routes do not.',
      { heading: 'Sending a caravan', text: 'Choose a home town and a destination. You can also trade with an independent town or a foreign empire. The caravan appears in the origin city and travels on its own. A [[unit:trader|Trader]] is its own kind of unit.' },
      { heading: 'Who benefits', text: 'Compare You and They in the preview to see what each side earns. Check the travel time and hiring cost before sending.' },
      'Slots: each route needs a free slot. A [[building:market|Market]], a [[building:lighthouse|Lighthouse]] and a [[building:caravanserai|Caravanserai]] give slots, and their entries give how many. With no free slot, the Trade screen reads "Not enough trade route capacity".',
      'An empire you trade with: a route of yours reaches it, or you hold an active deal with it. Cards that use this count include each empire once, even if you have several routes and deals with it.',
      'Price: each route you have running raises the price of the next.',
      'End: a route runs until you cancel it, and you can cancel it only after its caravan has reached the destination. A war between the two empires, a plundered caravan or a lost city also ends it. The caravan of an ended route stays idle, and the next route you send uses an idle caravan first.',
      'Roads: a route by land lays road on every hex the caravan crosses. A route by sea lays no road and pays more. A road stays, and every unit can use it: a step between two road hexes costs a fraction of a movement point. The roads you built cost upkeep.',
      'Trading posts: a route opens your trading post at both of its towns. When the post is established, it stays and pays gold every turn. One of your own towns with your trading post is [[concept:connected|connected]].',
      'Plunder: an enemy melee unit that attacks a caravan destroys it and takes its cargo.',
    ],
  ),
  written(
    'concept',
    'wonders',
    'Wonders',
    'unique buildings, one per game',
    '✶',
    [
      'Wonders are powerful buildings that only one player in the whole game can build. They cost a lot of production but give effects that ordinary buildings do not — extra cards in every draft, cheaper units, a free technology, and so on.',
      { heading: 'Racing a rival', text: 'Because only one copy exists, building a wonder is a race. Pick wonders that suit your plan, start them early in a city with strong production, and check what your rivals are building. Some wonders can only be built in certain places, such as a coastal city.' },
      'Details: a wonder\'s effect belongs to the city that holds it, so if that city is captured, the effect changes owner too. Completing a wonder awards renown and sometimes an immediate bonus. If another player finishes a wonder you were building at the front of your queue, the production you had invested is refunded as gold at a reduced rate.',
    ],
  ),
  // The user, 2026-11-19: "lets label these as empire buildings everywhere in
  // the game. That name makes it clearer that it's one per empire. Make sure
  // the tech tree and compendium note this and it's easy to tell what they
  // are." The building's own page and the technology chart's unlock lines link
  // here, and the first paragraph is what the keyword's tooltip shows. Which
  // buildings count is the row's own mark (`BuildingDef.empireBuilding`).
  written(
    'concept',
    'empireBuilding',
    'Empire buildings',
    'one of each for every empire',
    '▣',
    [
      'An empire building is a building your empire may normally have only one of. You build it in one of your towns, as you build anything else. It is not a wonder: every other empire may build its own.',
      { heading: 'Changing hands', text: 'If you lose the town that holds an empire building, you lose the building too. A captured town keeps its buildings, so whoever takes the town holds it. An empire building costs more production the more towns you hold.' },
      'Cards that say "empire building" mean these buildings, and a few cards let you build more than one. The technology chart marks each one where it is unlocked, and its own page in this book says so.',
    ],
  ),
  written(
    'concept',
    'greatPeople',
    'Great people and Triumphs',
    'renown and the people it attracts',
    '✦',
    [
      'Great people are famous individuals who join your civilisation and give it a lasting advantage. Each [[greatPerson:families|great-person family]] offers a different action and work. You attract them with renown, a kind of prestige earned from certain buildings, from wonders, and from Triumphs.',
      { heading: 'Triumphs', text: 'Triumphs are achievements: the first player to do something notable — found a certain number of cities, win a battle, raise a wonder — is credited with it and gains renown. When you have enough renown, the game offers you a choice of great people; pick one and they appear in your capital. Then either use them once for an immediate effect, or have them build a special improvement on a hex.' },
      'Details: the offer is drawn from the current age and weighted toward the kinds of renown you have earned. Each great person can be recruited by only one player per game. Your empire keeps the legacy of a great person for the rest of the game, whichever way you use them. The [[improvement:setGreatPersonWorks|great-person works]] list includes the Holy Site that a prophet founds. A work gives access to a resource on its hex, and every card that counts works counts it.',
    ],
  ),
  written(
    'concept',
    'combat',
    'Combat and movement',
    'moving units and fighting',
    '⚔',
    [
      'Units move a limited number of hexes each turn, and rough ground such as hills and forest slows them down. To attack, move a unit onto an enemy. Each unit has a strength, and the stronger side does more damage. Before you attack, the game shows a forecast of the result.',
      { heading: 'Terrain and position', text: 'Terrain and position matter. A unit on a hill or inside a city defends better, and a unit that fortifies defends better still. Ranged units such as archers attack from a distance without being hit back. Wounded units heal by staying still, faster in your own territory. A fortified soldier stays dug in, but it asks for orders again when an enemy comes into its sight or attacks it. A wounded soldier can fortify until healed: it also asks for orders again when its health is full. A great general of yours left standing on the map makes every soldier of yours near it fight harder. Units that survive fights gain experience and can earn a rank; see Unit ranks.' },
      { heading: 'Barbarian camps', text: 'Barbarians appear from camps in unexplored land, and a new camp is never empty. Now and then a camp raises another unit. A camp keeps a few units at home: one dug in on the camp itself and another close by. It sends every other unit to attack the towns, improvements and units near the camp, but never ones far from it. Clearing a camp with a military unit gives a reward to your nearest city. Keep soldiers near your cities, even late in the game.' },
      'Details: enemy units and cities have a zone of control over the hexes next to them: moving from one hex next to an enemy to another hex next to the same enemy costs one extra movement point. A step between land and water spends all the movement a unit has left, so a landing always costs a turn. A ship enters and leaves a coastal city freely.',
      'Strength: combat is a single attack. Hills and forests add to a defender’s strength, and fortifying adds a fixed amount from the first turn. Cards and wonders can add to either side. A melee unit that attacks across a river loses a fixed amount of strength, and a ranged attack across a river loses nothing. The bonus of a great general reaches a short distance, applies to your military units only, and does not stack with a second general. A melee unit that destroys the defender moves into its hex.',
      'Cities: a city gets nothing from the ground it stands on. It defends with the strength of the best unit its owner could build, plus its walls. A city with every land hex next to it controlled by enemies is under siege, if the enemy has learned Siegecraft; see [[concept:siege|Siege]]. A city under siege cannot heal and loses a little health each turn, but only an attack can capture it. When the defence of a city is beaten down, a melee unit that kills the last defender in it takes the city with the same attack. A ranged unit that kills the defender leaves the city for a melee unit to walk into.',
      'Water: a melee unit on land cannot attack anything on a water hex. A land unit at sea cannot attack a ship, but it can attack the shore. A land archer that shoots at a ship loses a fixed amount of strength, and a land siege engine gains a fixed amount. A ship that attacks a land unit at sea takes no damage back. A land unit at sea defends with less strength, unless a light ship shares its hex.',
      'Civilians: a melee attack captures a civilian unit that is alone on a hex. A trader is not captured: it is destroyed and its cargo is taken. A barbarian camp you have seen stays on your map until you see the hex again without it.',
    ],
  ),
  // Batch TT3: Siegecraft prints its verb as the keyword "Siege" alone, and the
  // keyword links here (`AbilityDef.concept`). The first paragraph is the rule
  // the keyword's hover card shows. The same rule is told in the Details of
  // Combat and movement above.
  written(
    'concept',
    'siege',
    'Siege',
    'cutting a city off',
    '⛺',
    [
      'A city is under siege when enemy soldiers close every hex around it and the enemy has learned Siegecraft. A city under siege cannot heal and loses health each turn. Only an attack can capture it.',
      'Details: a land hex next to the city is closed when an enemy combat unit or an enemy city stands on it or next to it. A mountain is always closed, but a city ringed only by mountains is not under siege. A water hex is closed only when an enemy ship stands on it, so a port with one clear hex of water cannot be besieged. A ship that blockades closes the water on each side of it as well. Before Siegecraft, war is raids, and a surrounded city still heals. When two empires surround a city together, each hex must be closed by an empire that knows Siegecraft. Barbarians never lay a siege.',
    ],
  ),
  written(
    'concept',
    'fog',
    'Fog of war',
    'what you can and cannot see',
    '🧭',
    [
      'You do not see the whole map. Hexes you have never explored are blank. Hexes you have explored but cannot see right now still show the land, roads and improvements, and the towns and borders as they are now, so a town founded there appears on your map. Units show only where you can see them. Explore with scouts and warriors to reveal more.',
      'Details: each player has their own view of the map. A resource is not shown until you have researched the technology that reveals it; when you do, its icon, its model and its yield all appear at once.',
    ],
  ),
  written(
    'concept',
    'resources',
    'Resources and improvements',
    'what the land gives you',
    '◆',
    [
      'Some hexes carry a resource. Bonus resources such as wheat or fish add yields. Luxury resources such as silk or gems make your whole empire happier. Strategic resources such as iron or horses let you build certain units. Improvements are things a worker builds on a hex — a farm, a mine, a pasture — to increase its yield or to work its resource.',
      { heading: 'Connecting a resource', text: 'To use a resource, build the improvement it asks for on it (the hex will tell you which) and own the hex. Workers have a limited number of uses, so spend them on your best hexes first. Clearing a forest gives a one-time production boost to the nearby city, and that boost grows with every technology you learn — though more slowly than the price of a soldier or a settler climbs, so it is not a substitute for a good mine. A worker can also take an improvement back off a hex you own, which costs it the turn but none of its uses and leaves the ground bare.' },
      'Details: you need three things to use a resource — the technology that reveals it, the right improvement on it (or a city built on it), and ownership of the hex. A hex with a resource only accepts the improvement that resource requires. Luxuries count once per type, except silver and gold, where every copy counts. Clearing forest or jungle is not allowed on a hex with a resource you could otherwise work. Improvements built by great people can go on any land hex and give access to any resource on it.',
    ],
  ),
  // Batch WC1 (`docs/flags.md` (rrrrrr) part 1): what happens to a city taken by
  // force. Plain words and no figures — the city screen and the capture sheet
  // print how long and why.
  // Since the user's ruling of 2026-11-23 (`docs/flags.md`), unrest lasts the
  // same number of turns in every city, and only a card shortens it.
  written(
    'concept',
    'unrest',
    'Conquered cities and unrest',
    'what happens to a city you take',
    '⚑',
    [
      'When you take a city by force, you decide what becomes of it. You can annex it and govern it like any city of your own, hold it as a puppet that chooses its own production and asks less of your empire, or raze it to the ground.',
      { heading: 'Captured cities', text: 'A city taken by force is in unrest, whichever of the first two you choose. While it is in unrest it makes no production, science or culture, and its borders do not grow; its food, gold and faith are untouched. The unrest lasts a few turns and then ends by itself.' },
      'Details: unrest lasts the same number of turns in every city, whatever its size. Only an Order or a Doctrine can end it sooner. The city screen shows how far it has settled and the turns left, and the city\'s banner carries a torch until it is over. Annexing a puppet neither restarts nor ends its unrest. A city taken back by the empire that founded it is in unrest too, and a city taken again while still in unrest starts over for its new owner. A razed city leaves nothing to settle. Buying things in a city in unrest works as it always does.',
    ],
  ),
  // Batch WC3 (`docs/flags.md` (rrrrrr) part 3): how a unit earns a rank and
  // what a rank is worth. Plain words and no figures; the combat forecast and
  // the unit panel print how much.
  written(
    'concept',
    'ranks',
    'Unit ranks',
    'how units grow stronger by fighting',
    '⌃',
    [
      'Units that fight and live gain experience, and with enough of it a unit earns a rank. The first rank is Veteran and the second is Elite. A unit that starts with a rank counts as having earned it. A rank makes a unit stronger in every fight, attacking or defending, and it does nothing else: a Veteran moves and heals like any other unit.',
      { heading: 'Gaining experience', text: 'A unit gains experience each time it survives a fight, and more when it destroys the unit it was fighting. Experienced units are worth keeping alive: pull a wounded Veteran back to heal rather than sending it into a fight it could lose, and let fresh units take the riskiest attacks.' },
      'Details: a ranged unit gains experience from its attacks even though nothing strikes back, and a unit that is attacked and survives gains experience too. Fighting barbarians can take a unit as far as Veteran and no further; only fights against other empires make a unit Elite. Barbarian units never gain experience, and cities do not either. A unit keeps its experience and its rank when it is upgraded to a better unit, and when it changes hands. A rank adds the same strength in every age. The unit panel shows a unit\'s rank and its experience toward the next one, its badge on the map carries a chevron for a Veteran and a double chevron for an Elite, and the combat forecast shows the strength the rank adds.',
    ],
  ),
];
