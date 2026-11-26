/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rule",
        "rule": "postsWaiveRouteRange"
      }
    ]
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "postEstablished",
        "grant": {
          "yield": "science",
          "amount": 20,
          "fromOccasion": "population"
        }
      },
      {
        "kind": "windfallRider",
        "occasion": "postEstablished",
        "grant": {
          "yield": "culture",
          "amount": 20,
          "fromOccasion": "population"
        }
      }
    ]
  },
  "travellersLetters": {
    "name": "Rule input 3",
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
  "thePathfindersCompany": {
    "name": "Rule input 4",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "count": "worldTradeRoutes",
        "to": "science",
        "percent": 1,
        "per": 3,
        "stage": "city",
        "max": 30
      },
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "count": "worldTradeRoutes",
        "to": "culture",
        "percent": 1,
        "per": 3,
        "stage": "city",
        "max": 30
      }
    ]
  },
  "theMineralTrade": {
    "name": "Rule input 5",
    "effects": [
      {
        "kind": "routeRider",
        "extra": 1,
        "count": "guildsmen",
        "family": "merchant",
        "per": 2
      }
    ]
  },
  "privatePatronage": {
    "name": "Rule input 6",
    "effects": [
      {
        "kind": "effectAmplifier",
        "target": "lentLuxuryCopies",
        "percent": 50
      }
    ]
  },
  "provisioningContracts": {
    "name": "Rule input 7",
    "effects": [],
    "commission": {
      "goals": [
        {
          "kind": "reached",
          "figure": "citiesAdmitted",
          "count": 4,
          "admits": {
            "test": "routeEndsHere",
            "crossing": "domestic"
          }
        }
      ],
      "reward": [
        {
          "lasting": [
            {
              "kind": "routeRider",
              "extra": 2
            }
          ]
        }
      ]
    }
  }
});
}
