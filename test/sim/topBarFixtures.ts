/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "rate",
        "to": "culture",
        "amount": 1,
        "fromRate": "faithPerTurn",
        "per": 3
      }
    ]
  }
});
}
