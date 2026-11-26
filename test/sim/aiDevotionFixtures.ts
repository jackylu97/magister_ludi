/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "cityStat",
        "stat": "defense",
        "amount": 3,
        "count": "buildingsOfCategory",
        "category": "faith"
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "to": "faith",
        "amount": 1,
        "count": "frontRowTenths",
        "scope": {
          "test": "any",
          "of": [
            {
              "test": "queueHolds",
              "category": "wonder"
            },
            {
              "test": "queueHolds",
              "category": "building",
              "building": "cathedral"
            },
            {
              "test": "queueHolds",
              "category": "building",
              "building": "theMagnumOpus"
            }
          ]
        }
      },
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "to": "culture",
        "amount": 1,
        "count": "frontRowTenths",
        "scope": {
          "test": "any",
          "of": [
            {
              "test": "queueHolds",
              "category": "wonder"
            },
            {
              "test": "queueHolds",
              "category": "building",
              "building": "cathedral"
            },
            {
              "test": "queueHolds",
              "category": "building",
              "building": "theMagnumOpus"
            }
          ]
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "rule",
        "rule": "followersShareSight"
      }
    ]
  },
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "rule",
        "rule": "apostlesPlantHolySites"
      }
    ]
  }
});
}
