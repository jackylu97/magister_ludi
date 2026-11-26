/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "counted",
          "occasion": "techCompleted",
          "count": 1,
          "tech": "alchemy"
        }
      ],
      "reward": [
        {
          "yield": "production",
          "amount": 0.1,
          "fromFigure": "opusCost",
          "toOpus": true
        }
      ]
    }
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "charterTechCost",
        "percent": -15
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "charterPremium",
        "percent": -100
      }
    ]
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "rulePercent",
        "rule": "scholarLadderStep",
        "percent": -50
      }
    ]
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "food": 1,
        "scope": {
          "test": "capital"
        }
      }
    ]
  },
  "landSpeculation": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "metaRule",
        "rule": "techCountsTwice",
        "value": 2
      }
    ]
  },
  "privatePatronage": {
    "name": "Rule input 7",
    "effects": [
      {
        "kind": "rule",
        "rule": "prototypes",
        "percent": 100
      }
    ]
  },
  "civicReceipts": {
    "name": "Rule input 8",
    "effects": [
      {
        "kind": "rule",
        "rule": "worksCountAs",
        "improvement": "academy"
      }
    ]
  },
  "provisioningContracts": {
    "name": "Rule input 9",
    "effects": [
      {
        "kind": "effectAmplifier",
        "target": "depositWorkCopies",
        "improvement": "academy",
        "amount": 1
      }
    ]
  },
  "theCommonRoad": {
    "name": "Rule input 10",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 1,
        "side": "both",
        "when": {
          "test": "always"
        },
        "scaled": {
          "count": "techLead",
          "per": 1,
          "max": 8
        }
      }
    ]
  },
  "theReturnLeg": {
    "name": "Rule input 11",
    "effects": [
      {
        "kind": "productionBonus",
        "category": "wonder",
        "percent": 30,
        "aheadOfMet": true
      }
    ]
  }
});
}
