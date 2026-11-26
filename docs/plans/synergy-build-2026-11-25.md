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
  active. The commission rail reads open quests. Claude's `003f0eeb` adds the
  approved Orders, Commissions and Charters tabs to this release.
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
when allowed, gold from the same reroll reading as the command. Claude built the new collection tabs in `003f0eeb`. The reward text also
exports through `commissionRewardText` in `src/sim/statecraft.ts`. H7 keeps
the existing quest list.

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

The build was committed before its follow-up tests, as requested, so Claude
could start the UX. Validation then used a fixed checkout to avoid reading
unfinished UX edits. The final integration includes Claude's `003f0eeb`.

- Typecheck passed on the final integration.
- The full core and slow run on `5f17901f` executed 13,365 tests in 641 files.
  Its only failures were the two old bot-state baselines. All four card-value
  consistency checks passed. This run took about 61 minutes while another
  test run also used the machine.
- Both measured games had no rejected commands or stalled turns. Their saved
  command logs replayed to identical states. The approved card pool and bot
  appraisal changes account for the new baselines.
- After adding the UI commit, all 13,220 core tests in 592 files passed.
- After updating the baselines, both fresh six-seat games reproduced their
  measured states and replayed exactly. This rerun selected the two digest
  tests; it did not repeat the four card-value checks that had already passed.
- Across the final core tests and the slow tests, 13,392 checks in 642 files
  are covered. No gameplay failure remains.
- The final production build passed. Vite still reports large output chunks
  and the existing static/dynamic import overlap for the city renderer.

| Board | Turns played | Result | Commands | State digest |
|---|---:|---|---:|---|
| Duel | 120 | No winner yet | 7,358 | `647cd3af:442481` |
| Standard | 110 | Seat zero won | 7,013 | `b9b82b24:1058857` |

The logs and recorded games are in
`/private/tmp/webciv-synergy-checks-2026-11-25`. The final checks are
`final-typecheck.log`, `final-core.json`, `final-digests.log` and
`final-build.log`. The full run is `isolated-all.json`.

The release target is the existing playtest on port 5199. Save version 269
requires a new game. The previous playtest commit is `831c0087`. The source
branch remains `decks`; this release does not update `main`. The handoff's
Qin Shi Huang comparison remains with Claude after this release.
