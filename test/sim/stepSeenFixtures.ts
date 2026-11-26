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
        "to": "happiness",
        "amount": 1,
        "count": "garrison",
        "class": {
          "fieldSoldier": true
        }
      },
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "happiness",
        "amount": 1,
        "count": "defensiveBuildings"
      }
    ],
    "type": "military"
  }
});
}
