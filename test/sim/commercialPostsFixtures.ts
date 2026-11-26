/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "count": "postCitizens",
        "perTown": 4,
        "to": "science",
        "amount": 1
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "count": "postCitizens",
        "perTown": 4,
        "to": "culture",
        "amount": 1
      },
      {
        "kind": "pays",
        "where": "city",
        "payee": "host",
        "gold": 2
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "combatLine",
        "amount": 3,
        "side": "both",
        "when": {
          "test": "inCityWithPost"
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
    "effects": [
      {
        "kind": "happiness",
        "amount": 2,
        "per": "city",
        "scope": {
          "test": "all",
          "of": [
            {
              "test": "routeEndsHere",
              "crossing": "domestic"
            },
            {
              "test": "holdsPost"
            }
          ]
        }
      },
      {
        "kind": "meterRule",
        "rule": "cityCost",
        "delta": -1,
        "scope": {
          "test": "all",
          "of": [
            {
              "test": "routeEndsHere",
              "crossing": "domestic"
            },
            {
              "test": "holdsPost"
            }
          ]
        }
      }
    ]
  }
});
}
