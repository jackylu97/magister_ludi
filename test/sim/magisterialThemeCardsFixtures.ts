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
        "basis": "count",
        "to": "culture",
        "amount": 1,
        "count": "buildingsOfCategory",
        "category": "culture",
        "within": "city"
      }
    ]
  }
});
}
