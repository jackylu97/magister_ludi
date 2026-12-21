import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DISCOVERY_IDS, discoveryDef } from '../../src/sim/discoveryData';
import { LIVE_GREAT_PERSON_IDS } from '../../src/sim/greatPeopleData';
import { ALL_BELIEF_IDS } from '../../src/sim/religionData';
import {
  DOCTRINE_IDS,
  GOVERNMENT_TIERS,
  ORDER_IDS,
  governmentsAtTier,
  slotLayout,
} from '../../src/sim/statecraftData';
import {
  beliefPrint,
  discoveryPrint,
  doctrinePrint,
  draftFace,
  governmentPrint,
  orderPrint,
  recruitmentPrint,
} from '../../src/ui/draftFaces';
import { installFakeDocument } from './faithTabHelpers';

describe('illustrated draft cards', () => {
  let restore: () => void;
  beforeEach(() => {
    restore = installFakeDocument();
  });
  afterEach(() => restore());

  it('draws each candidate with a title, rules and a portrait or engraving', () => {
    const cards = [
      ...ORDER_IDS.map(orderPrint),
      ...DOCTRINE_IDS.map(doctrinePrint),
      ...GOVERNMENT_TIERS.flatMap((tier) =>
        governmentsAtTier(tier).map((id) => governmentPrint(id, slotLayout(id))),
      ),
      ...ALL_BELIEF_IDS.map((id) => beliefPrint(id)),
      ...LIVE_GREAT_PERSON_IDS.map(recruitmentPrint),
    ];
    for (const card of cards) {
      const { face } = draftFace(card, 2);
      expect(face.querySelector('.dh-key')?.textContent).toBe('3');
      expect(face.querySelector('.dh-name')?.textContent, card.title).toBeTruthy();
      expect(face.querySelector('.dh-rules')?.textContent, card.title).toBeTruthy();
      expect(face.textContent, card.title).not.toMatch(/undefined|\[object Object\]/);
      const art = face.querySelector<HTMLElement>('.dh-art')!;
      if (card.image) expect(art.children[0].tagName).toBe('IMG');
      else expect(art.style.backgroundImage, card.title).toMatch(/^url\(.*url\(/);
    }
  });

  it('shows a discovery’s immediate effect, including the receiving city and growth', () => {
    for (const id of DISCOVERY_IDS) {
      const card = discoveryPrint({
        id,
        name: discoveryDef(id).name,
        amount: 7,
        flavor: '',
        yield: 'food',
        cityName: 'Aldermarch',
        unitName: null,
        completes: 'size 4',
        warning: null,
      });
      expect(card.image, id).toBeTruthy();
      const { face } = draftFace(card, 0);
      expect(face.textContent).toContain('food in Aldermarch');
      expect(face.textContent).toContain('Grows to 4');
    }
  });
});
