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
        "count": "empireYield",
        "voice": "gold",
        "to": "production",
        "percent": 1,
        "per": 10,
        "stage": "city",
        "max": 30
      }
    ]
  }
});
}
