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
        "basis": "share",
        "to": "culture",
        "percent": 15,
        "from": "food"
      }
    ],
    "type": "wildcard"
  }
});
}
