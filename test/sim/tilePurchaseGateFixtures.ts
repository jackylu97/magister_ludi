/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "rule",
        "rule": "goldBuysFrozenTiles"
      },
      {
        "kind": "windfallRider",
        "occasion": "tilePurchase",
        "grant": {
          "timed": {
            "turns": 5,
            "renews": true,
            "effects": [
              {
                "kind": "happiness",
                "amount": 1,
                "per": "city"
              }
            ]
          }
        }
      }
    ]
  }
});
}
