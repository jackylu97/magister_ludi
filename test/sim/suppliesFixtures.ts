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
        "count": "buildingsSupplying",
        "voice": "science",
        "within": "city",
        "to": "food",
        "amount": 2
      }
    ]
  }
});
}
