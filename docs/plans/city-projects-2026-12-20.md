# City projects that complete (2026-12-20)

The user's rulings are in `docs/flags.md`, section "City projects complete (2026-12-20)". This file is the build list. All numbers are first guesses for the playtest, so every one of them lives in data.

## 1. The rule

- A town builds a project like a building. The project has a production cost. When the town has paid the cost, the project completes and leaves the queue.
- A town may build the same project again later.
- On completion the project gives three things:
  1. a burst of its yield;
  2. renown toward one family of great people;
  3. a temporary effect on the town, for ten turns.
- The old rule ends: a project no longer stays at the head of the queue and no longer converts production each turn.
- The Great Work project does not change.

## 2. The five projects

Tithes, Scholarship and Pageants are replaced. Food and faith are new.

| Project | Yield | Opened by | Burst | Renown toward | Effect for ten turns |
|---|---|---|---|---|---|
| The Harvest Feast | food | Pottery (`earthenware`) | 1 × cost, to this town | great engineers | +3 happiness, +1 food for every two citizens |
| The Fair | gold | Calendar (`calendar`) | 2 × cost | great merchants | +3 happiness, +1 gold for each citizen |
| The Symposium | science | Writing (`letters`) | ½ × cost | great scholars | +3 happiness, +1 science for every two citizens |
| The Festival | culture | Code of Laws (`kingship`) | ½ × cost | great artists | +3 happiness, +1 culture for every two citizens |
| The Procession | faith | Divination (`divination`) | 1 × cost | none | +3 happiness, +1 faith for every two citizens |

## 3. Numbers

- **Cost** depends on the owner's research age only: 40, 70, 120, 200, 320 for ages 1 to 5. No card or building changes it in this build.
- **Burst** is the cost the town paid, times the project's multiple, floored once.
- **Renown** is 0.2 × the cost, floored once.
- **The effect** lasts ten turns. Its end is an absolute turn, like every timed effect.
- The citizen count for the effect is read each turn, so the effect grows when the town grows.

## 4. Readings Claude took

- **The same project does not stack in one town.** If a town completes a project while that project's effect still runs, the ten turns start again. Different projects in one town add up. There is no cap.
- **The burst is a one-time grant.** Percentages and card riders do not change it. Food goes to the town through the growth path. Science, culture and renown go through their own one-time grant paths (`settleResearchWindfall`, `settleCultureWindfall`, `settleRenownWindfall`).
- **The completion is visible.** The ruling "One-time payouts must be visible (2026-12-16)" applies: the player sees what the project paid.
- **The artist's act holds a Festival.** "Hold a Festival" keeps its eight turns of culture. In place of its own +2 happiness for ten turns, it gives its town The Festival's temporary effect. That effect is the same one a built Festival gives, so the two do not stack. The act gives no project burst and no project renown.
- **The effect is explainable.** Its happiness and its yield each appear as a labelled line with the project's name, as rule 5 of `CLAUDE.md` asks.
- **Cards do not read projects yet.** The Magisterial rework will add cards that read "completing a city project" and "a town holding a festival". Do not add a card shape that no card uses, because the register test fails on it. Leave a clear place to announce the completion.
- **The bots** must be able to choose a project. A simple rule is enough for this build: a bot values the burst, the renown and the effect, and builds a project when nothing in its queue is worth more. Long bot runs are not part of the build.

## 5. What the build touches

- Data: the project rows in `data/buildings.json`, the unlocks in `data/techs.json` (this file does not survive a JSON round trip, so edit it as text), the numbers in `data/rules.json`.
- Sim: `src/sim/projectData.ts`, the production settlement in `src/sim/cities.ts`, the artist's act in `src/sim/greatPeople.ts`, the happiness and yield folds.
- Bots: `src/ai/`.
- UI: the city panel's project rows, the completion notice, the Compendium, the technology tree.
- Docs: `docs/README.md`, `docs/production-costs.md`, `docs/great-people.md`, and any doc that a sync test reads.
- Tests, the saved-game schema if the repository's rule asks for a bump, and all recorded test games.
