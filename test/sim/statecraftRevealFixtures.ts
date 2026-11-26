/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "gold": 1
      }
    ],
    "type": "economic"
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "slotPosition",
        "slot": "military",
        "position": 1,
        "factor": 2
      }
    ],
    "type": "military"
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "slotPosition",
        "slot": "economic",
        "position": 1,
        "factor": 2
      }
    ],
    "type": "economic"
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "slotPosition",
        "slot": "wildcard",
        "position": 1,
        "factor": 2
      }
    ],
    "type": "wildcard"
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "slotPosition",
        "slot": "military",
        "position": 1,
        "factor": 2
      },
      {
        "kind": "slotPosition",
        "slot": "economic",
        "position": 1,
        "factor": 2
      },
      {
        "kind": "slotPosition",
        "slot": "wildcard",
        "position": 1,
        "factor": 2
      }
    ],
    "type": "wildcard"
  }
});
}
