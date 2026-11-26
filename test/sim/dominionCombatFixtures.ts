/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "theApoikia": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rule",
        "rule": "moveAfterKill"
      },
      {
        "kind": "rule",
        "rule": "noFortify"
      }
    ]
  }
});
}
