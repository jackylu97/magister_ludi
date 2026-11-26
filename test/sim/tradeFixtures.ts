/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "foundingRider",
        "roads": true
      },
      {
        "kind": "pays",
        "where": "city",
        "culture": 1
      }
    ]
  },
  "commerceOpenMarket": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "route",
        "science": 1,
        "culture": 1,
        "origin": {
          "test": "hasBuilding",
          "building": "market"
        }
      },
      {
        "kind": "routeRider",
        "extra": 1
      }
    ],
    "type": "economic"
  },
  "commerceSaltTithes": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "routeRider",
        "extra": 1,
        "count": "buildingsOfKind",
        "building": "harbour",
        "per": 2,
        "max": 4
      },
      {
        "kind": "rulePercent",
        "rule": "seaRouteRange",
        "percent": 30
      },
      {
        "kind": "pays",
        "where": "route",
        "basis": "count",
        "count": "routeLength",
        "per": 4,
        "gold": 1,
        "mode": "sea"
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "rule",
        "rule": "postsWaiveRouteRange"
      }
    ]
  }
});
}
