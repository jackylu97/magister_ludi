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
  },
  // Money at Work's row before the ruling of 2026-12-03, which made it read the
  // town's own gold. This file tests the count over the whole empire, so it
  // keeps the old shape as a fixture.
  "moneyAtWork": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "city",
        "basis": "count",
        "count": "empireYield",
        "voice": "gold",
        "to": "science",
        "amount": 1,
        "per": 20
      }
    ]
  }
});
}
