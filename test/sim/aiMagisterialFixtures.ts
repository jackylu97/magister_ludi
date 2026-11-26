/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "draftPassed",
        "grant": {
          "yield": "science",
          "amount": 0.5,
          "fromOccasion": "handPrice",
          "whole": true
        }
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "draftPassed",
        "paidHand": true,
        "grant": {
          "freeDraft": true
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "offerRider",
        "offer": "order",
        "extra": 1,
        "count": "wonders",
        "per": 2,
        "max": 2
      }
    ]
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "draftCost",
        "percent": -15
      }
    ]
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 4,
        "side": "both",
        "when": {
          "test": "standingOnWork"
        }
      }
    ]
  },
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "cityStat",
        "stat": "defense",
        "amount": 4,
        "count": "wonders",
        "within": "empire",
        "scope": {
          "test": "raisingOpus"
        }
      }
    ]
  }
});
}
