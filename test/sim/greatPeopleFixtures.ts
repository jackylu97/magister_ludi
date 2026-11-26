/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "hex",
        "production": 1,
        "on": {
          "test": "greatWork"
        }
      }
    ],
    "onAdopt": [
      {
        "grant": "greatPerson"
      }
    ]
  }
});
}
