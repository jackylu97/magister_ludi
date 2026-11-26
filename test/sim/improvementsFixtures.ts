/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "percent": 100
      },
      {
        "kind": "windfallRider",
        "occasion": "chop",
        "grant": {
          "yield": "culture",
          "amount": 10
        }
      }
    ]
  }
});
}
