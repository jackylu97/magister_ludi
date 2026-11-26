# Synergy build, 2026-11-25

Source: `synergy-changes-for-astra-2026-11-25.md`. The user's S, T, H, U, V and W rulings
in `synergy-pass-2026-11-25.md` take precedence. The work starts at `aa484aba`
on `decks`. The playtest stays unchanged until validation finishes.

## Build groups

- Data only: the numerical, band, rarity and existing-scope changes in all
  six decks; the six charter buildings; the two charter technologies. The
  deck sheets change with the rows.
- Shared rules without a new choice: commissions from the collection; per-hand
  reroll prices; citizen-spend events; bank levy sums; counted work goals;
  scoped commission payouts; holy-site and Academy equivalence; route scopes,
  recipients and doubling; rank retirement yields; technology experience;
  purchase event coverage; free reroll grants and spare happiness counts.
- Existing controls: each draft screen offers gold rerolls when its rule is
  active. The existing commission rail reads open quests. No quest layout or
  collection layout redesign is included; those remain with Claude.
- Follow-up: part H and the Conscript were approved during validation and
  committed in `90c9c3d3` before their tests, at the user's request. The latest
  rulings exclude gold rerolls from The Votive Accounts and keep The Host
  Restored healing in any owned town.

The source index lists each row and its effect shape. The implementation
report is `../audit/synergy-implementation-2026-11-25.md`.

## UI handoff to Claude

All three readings are exported from `src/sim/commissions.ts`:

- `openCommissions(sc)` returns unfulfilled commissions in collection order.
- `commissionProgress(state, playerId, card)` returns each goal's current
  amount, target and completion status.
- `commissionCollection(sc)` returns `seatable`, `charters`, `open` and
  `fulfilled` lists. Boons have already paid and are not seatable.

The existing rail uses the open list. Each draft screen now quotes faith and,
when allowed, gold from the same reroll reading as the command. The new quest
collection layout remains Claude's work. H7 keeps the existing quest list.

## Corrections found during validation

- A Great Person reroll with no eligible candidates now fails before spending
  currency or a free reroll. Selecting a stale name still clears the hand.
- A non-scholar commission waits while its Great Person reward cannot pay.
  Two completed goals with person rewards cannot silently consume one reward.
- Bot tile-purchase values include the new hex-claim rewards.
- Removed the unused gold-only building-purchase tally and captured-town
  works scan. The shared purchase tally and lifetime statistics remain.
- The Kontor's temporary buying power belongs to the player who spent the
  citizen. Capture makes it inactive; recapture restores it until its original
  expiry. The Temporary list follows the same rule.
- Bot reroll previews price fixed rewards without reading or advancing RNG.
- Restricted buying power has no bot value when no unlocked building qualifies.
- The levy menu reads the active cooldown, payout and return for its chosen use.
- The stress fixture researches before it adds its deliberately oversized
  empire. It still builds forty improvements and keeps its timing bounds.

## Validation

All agents left execution to the parent. Run typecheck, core and slow tests,
then the production build on the combined tree. Record new bot digests only
from successful games with exact saved-log replay. Update the card-text and
technology reference fixtures deliberately and inspect their changes.

The initial batch completed validation on November 25. These results precede
the new H and U rulings; the final release will validate their additions too:

- `npm run typecheck`: passed.
- `npm run test:all -- --maxWorkers=2 --minWorkers=1`: all 13,350 tests in
  639 files passed. The final combined run took thirty minutes.
- `npm run build`: passed. Vite still reports large output chunks.
- Both six-seat games completed without rejected commands or stalled turns.
  Both saved command logs replayed to identical states. Repeated runs matched
  the new baselines.

| Board | Turns played | Result | Commands | State digest |
|---|---:|---|---:|---|
| Duel | 120 | No winner yet | 7,381 | `53960c30:468439` |
| Standard | 110 | Seat zero won | 6,677 | `437a3642:1088030` |

The release target is the existing playtest on port 5199. Save version 269
requires a new game. The previous playtest commit is `831c0087`. The source
branch remains `decks`; this release does not update `main`.
