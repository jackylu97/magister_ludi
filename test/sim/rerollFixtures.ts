/** Controlled effect inputs for current mechanics. */
import { useCardEffectFixtures } from './cardEffectFixtures';
export function useFixtures(): void {
  useCardEffectFixtures({
  "commerceOpenMarket": {
    "name": "Rule input 1",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "amount": 2,
        "count": "slottedOrders"
      }
    ],
    "type": "wildcard"
  },
  "commerceSaltTithes": {
    "name": "Rule input 2",
    "effects": [
      {
        "kind": "pays",
        "where": "empire",
        "basis": "count",
        "to": "culture",
        "amount": 3,
        "count": "unslottedOrders"
      }
    ],
    "type": "wildcard"
  }
});
}
