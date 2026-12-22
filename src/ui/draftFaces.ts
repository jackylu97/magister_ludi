import { type CardClause, describeCard } from '../sim/statecraft';
import {
  type OrderId,
  type ChairType,
  type GovernmentId,
  type DoctrineId,
  orderDef,
  orderType,
  doctrineDef,
  governmentDef,
} from '../sim/statecraftData';
import { type BeliefId, type ReligionBeliefPool, beliefDef } from '../sim/religionData';
import type { GreatPersonId } from '../sim/greatPeopleData';
import type { explainDiscoveryOffer } from '../sim/discoveries';
import { chairMixOfLayout, chairMixWords } from './chairs';
import { element } from './dom';
import { setDescriptorText } from './keywords';
import { plateFor } from './orderPrints';
import type { DressedFace } from './offerCard';
import { YIELD_GLYPH } from './figures';
import { greatPersonCard } from './greatPersonFace';
import { greatPersonPaintingUrl } from './greatPersonPaintings';
import { fitGovernmentHand, governmentOfferFace, GOVERNMENT_HAND_SHAPE } from './offerFaces';
import { beliefPictureUrl } from './beliefPictures';
import { deckWord, RARITY_WORD, TYPE_WORD, BAND_NUMERAL } from './deckBadges';

interface DraftPrint {
  title: string;
  label: string;
  image?: string | null;
  ink?: string;
  print?: string;
  deck?: string;
  rarity?: string;
  footer?: string;
  lines: readonly CardClause[];
}

const discoveryArt: Record<string, string> = {
  grainCache: 'harvestBlessing',
  masonsHoard: 'godOfTheForge',
  starTablets: 'starReaders',
  forgottenHymns: 'choirs',
  relicsOfTheOldFaith: 'reliquaries',
  aGuideOffersService: 'theLongRoad',
  laborersJoinYou: 'guildOfTheFaithful',
  tradersHoard: 'patronOfMerchants',
  derelictHull: 'lordOfTheSea',
  drownedTemple: 'templeSpires',
  pilotsCharts: 'oracleOfTheCrossroads',
};

export function recruitmentPrint(id: GreatPersonId): DraftPrint {
  const person = greatPersonCard(id);
  return {
    title: person.name,
    image: greatPersonPaintingUrl(id),
    print: id,
    label: person.eyebrow,
    footer: person.deed.replace(/^Spent as a [^:]+: /, '').replace(/, or /, ' or '),
    ink: person.tier,
    lines: person.legacy,
  };
}

export function discoveryPrint(gift: ReturnType<typeof explainDiscoveryOffer>[number]): DraftPrint {
  const value = gift.yield
    ? '+' +
      gift.amount +
      ' ' +
      YIELD_GLYPH[gift.yield] +
      ' ' +
      gift.yield +
      (gift.cityName ? ' in ' + gift.cityName : '')
    : 'A free ' + gift.unitName;
  return {
    title: gift.name,
    label: gift.yield ?? 'Unit',
    image: beliefPictureUrl(discoveryArt[gift.id]),
    lines: [
      { text: value },
      ...(gift.completes
        ? [
            {
              text: gift.completes.startsWith('size ')
                ? 'Grows to ' + gift.completes.slice(5)
                : 'Completes ' + gift.completes,
            },
          ]
        : []),
    ],
    footer: gift.flavor,
  };
}

export const governmentHand = {
  stacked: true,
  shape: GOVERNMENT_HAND_SHAPE,
  fitHand: fitGovernmentHand,
};

/** The picture and the accessible summary use the same seat-specific layout. */
export function governmentPrint(id: GovernmentId, chairs: readonly ChairType[]) {
  const def = governmentDef(id);
  return {
    title: def.name,
    payoff: chairMixWords(chairMixOfLayout(chairs)),
    flavor: def.flavor,
    dress: () => governmentOfferFace(id, chairs),
  };
}

export function beliefPrint(id: BeliefId, pool?: ReligionBeliefPool): DraftPrint {
  const def = beliefDef(id);
  return {
    title: def.name,
    image: beliefPictureUrl(id),
    label: pool === 'follower' ? 'Follower' : pool === 'enhancer' ? 'Enhancer' : 'Pantheon',
    lines: describeCard(id),
    footer: def.flavor,
  };
}

export function doctrinePrint(id: DoctrineId): DraftPrint {
  const def = doctrineDef(id);
  return {
    title: def.name,
    print: id,
    deck: def.decks[0],
    ink: 'doctrine',
    label: def.decks.map(deckWord).join(' · ') || 'Generic',
    lines: describeCard(id),
    footer: 'Permanent · Tier ' + BAND_NUMERAL[def.band],
  };
}

export function orderPrint(id: OrderId): DraftPrint {
  const def = orderDef(id);
  const type = orderType(id);
  const decks = def.decks.map(deckWord).join(' · ') || 'Generic';
  return {
    title: def.name.replace(/^Commission: /, ''),
    print: id,
    deck: def.decks[0],
    rarity: def.rarity,
    ink: type,
    label: TYPE_WORD[type] + ' · ' + RARITY_WORD[def.rarity],
    lines: describeCard(id),
    footer: decks + ' · Tier ' + BAND_NUMERAL[def.band],
  };
}

// Prints without a bespoke engraving keep their deck's scenery and a
// subject drawn from the title or suit. No artwork consumes the game RNG.
const subjects: [RegExp, string][] = [
  [/sword|arm(s|y|ies)|war|battle|knight|legion|soldier|guard|cavalry|phalanx|fire|raider|spear/i, 'blades'],
  [/ship|sea|coast|voyage|harbo[u]?r|port |sail|lighthouse/i, 'beacon'],
  [/road|pilgrim|expedition|explor|path|journey|caravan|steppe/i, 'road'],
  [/bridge|canal|aqua|bath|engineer|infrastructure/i, 'arches'],
  [/fort|castle|citadel|garrison|city|wall|tower|town/i, 'keep'],
  [/farm|field|harvest|soil|plough|bread|grain|crop|land|seed/i, 'grain'],
  [/water|river|wine|well|pottery/i, 'pitcher'],
  [/coin|bank|tax|market|merchant|trade|guild|treasur|tithe/i, 'scales'],
  [/court|charter|code|edict|law|pact|decree|contract|council/i, 'scroll'],
  [/worship|church|cathedral|saint|priest|shrine|divine|martyr|chapel/i, 'dome'],
  [/universit|school|academy|librar|book|theolog|teach|scholar/i, 'book'],
  [/poet|writ|letter|ink|script|art\b|clerk|scribe/i, 'quill'],
  [/temple|palace|monument|forum|senate/i, 'temple'],
  [/star|science|compass|astronom|observatory|alchemy/i, 'armillary'],
  [/peace|treaty|mercy|friend|union|alliance/i, 'dove'],
  [/feast|festival|banquet|celebration|revel/i, 'cup'],
  [/king|empire|royal|crown|prince|emperor/i, 'banner'],
];
const suits: Record<string, string> = {
  dominion: 'banner',
  expansionist: 'road',
  commerce: 'scales',
  scientific: 'armillary',
  magisterial: 'quill',
  devotion: 'dome',
  military: 'blades',
  economic: 'grain',
  civic: 'temple',
  wildcard: 'sun',
  doctrine: 'scroll',
};
function illustration(option: DraftPrint) {
  const art = element('div', 'dh-art');
  art.setAttribute('aria-hidden', 'true');
  if (option.image) {
    const img = element('img');
    img.alt = '';
    img.src = option.image;
    art.append(img);
  } else {
    const motif =
      subjects.find(([keyword]) => keyword.test(option.title))?.[1] ??
      suits[option.deck ?? option.ink ?? ''] ??
      'sun';
    const plate = plateFor(option.print ?? '', option.deck ?? null, true, option.rarity, motif);
    art.style.backgroundImage = plate.mark + ', ' + plate.land;
  }
  return art;
}
export function draftFace(option: DraftPrint, index: number): DressedFace {
  const face = element('div', 'dh-card');
  face.dataset.ink = option.ink ?? 'ochre';
  const label = element('span', 'dh-class', option.label);
  const name = element('strong', 'dh-name', option.title);
  const rules = element('div', 'dh-rules');
  for (const line of option.lines) {
    const clause = element(line.deferred ? 's' : 'span', line.keyword ? 'dh-keyword' : 'dh-effect');
    setDescriptorText(clause, line.text, { linked: false });
    rules.append(clause);
  }
  const seat = element('div', 'dh-seat');
  face.append(element('span', 'dh-key', String(index + 1)), illustration(option), label, name, rules, seat);
  if (option.footer) face.append(element('div', 'dh-footer', option.footer));
  return { face, seat };
}
