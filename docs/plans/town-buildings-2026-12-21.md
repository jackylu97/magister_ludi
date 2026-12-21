# Town buildings for each age (2026-12-21)

The spec of record for the build. The user's rulings are in `docs/flags.md`,
section "A science building for each age (2026-12-21, not built)" and the notes
after it. If this file and the user's words disagree, the user's words win.

Ages: age 1 is before bronze, age 2 is the bronze age, age 3 is classical,
age 4 is medieval.

## 1. The buildings

Cost is the standard price for the size and the technology's column. No row
carries a `cost`.

| Building | id | Kind | Size | Technology | Yields and effects |
|---|---|---|---|---|---|
| Well (new) | `well` | public work | small | Mining | +2 happiness |
| Kiln (new) | `kiln` | production | small | Pottery | +2 production |
| Monument (moved) | `monument` | culture | small | Calendar (was Pottery) | no change |
| Tablet House (new) | `tabletHouse` | science | small | Writing | +2 science; +1 scholar renown a turn |
| Library (moved) | `library` | science | medium (was small) | Chronology (was Writing) | +3 science; +1 science for every 4 citizens; +1 scholar renown a turn |
| Altar (the Temple row, renamed) | `altar` | faith | medium | The High Temple | no change: +2 faith, one free reroll on completion |
| Watermill (moved) | `watermill` | public work | medium | Irrigation (was Engineering) | no change |
| Theater (new) | `theater` | culture | medium | Rhetoric | +3 culture; +1 culture for every 4 citizens; +1 artist renown a turn |
| Workshop (moved) | `workshop` | production | medium | State Workforce (was Guildhalls) | no change |
| Gymnasium (new) | `gymnasium` | science and military | medium | Mathematics | +3 science; +2 production; +1 scholar renown and +1 general renown a turn |
| Public Bath (moved) | `publicBath` | public work | medium | Engineering (was State Workforce) | no change |
| Guild Hall (new) | `guildHall` | gold | medium | Guildhalls | +2 gold; +2 production; +1 merchant renown a turn |
| Temple (new row) | `temple` | faith | medium | Theology | +3 faith; +1 culture |
| Armoury (moved) | `armoury` | military | medium | Machinery (was Mathematics) | no change |
| Cathedral (moved) | `cathedral` | faith | large | Castellany (was Theology) | no change; see section 4 |
| Bimaristan (new) | `bimaristan` | public work | medium | Natural Philosophy | +2 food; +2 science; +2 happiness |

- The Well and the Bimaristan are public works (`publicWork: true`). Give each
  the engineer renown line that the Granary and the Aqueduct carry.
- The age 2 culture building is the **Festival Court** (the user, 2026-12-21:
  *"Festival Court sounds good to me"*). Today's `amphitheater` row takes the
  id `festivalCourt` and the name "Festival Court". Its technology and yields
  do not change. Every row, test and doc that names `amphitheater` follows.
- The Shrine is unchanged apart from section 3.

## 2. No building needs another building

The user: *"the building cost scaling is already prohibitive enough, lets just
make every building have no build requirements."*

- Remove `requiresBuilding` from every row in `data/buildings.json`, wonders
  and leader buildings included.
- `requiresSite` stays where it is a condition on the place. The three alchemy
  empire buildings that used it to name another building (The Alembic,
  Uraniborg, The Book of Fires) lose it (the user, 2026-12-21).
- The Observatory is removed (the user, 2026-12-21). Copernicus's legacy reads
  the University, and Euclid's loses its Observatory line.
- Keep the code that reads `requiresBuilding` only if a test or a card still
  needs it. If nothing does, remove the field and its readers.

## 3. A building of two kinds

The user: the Gymnasium is a science building and a military building. The
Shrine is a faith building and a science building.

- A row has one `category` today. Add a second kind to the row (the builder
  chooses the field's shape; one optional field is enough).
- Every reader that asks "is this a building of kind X" answers yes for both
  kinds: card selectors and counts, renown feeds, the bots' readings, the
  Compendium's filters.
- A reader that needs one place for the row (the production list's group, the
  city panel's group) uses `category`: faith for the Shrine, science for the
  Gymnasium.
- One reading function, in `buildingData.ts`, and a source test that no other
  module compares `category` with a kind for a "counts as" question.

## 4. The Cathedral

The user: *"cathedrals can be built if the city is following a religion, does
not need the owner to have founded the religion."*

- Today the Cathedral has no religion condition. Add one: the town can queue,
  build or buy a Cathedral only while it follows a religion (`cityReligion`
  is not empty). The founder may be any empire.
- A Cathedral that stands stays if the town later loses its religion.
- The refusal names the reason in plain words.

## 5. Cards and other rows that name a Temple

The user: *"Lets change all instances to altar for now."*

- Every card, belief, rite, leader row, wonder row and bot reading that names
  the building `temple` names `altar` after this build. Hand-written `text`
  fields change with them.
- The new Temple row is named by no card in this build.

## 6. Technologies

Only the `unlocks` lists change, as the table says. No technology is added,
moved or repriced. `docs/tech-tree.md` and any synced table follow.

## 7. What the build touches

- `data/buildings.json`, `data/techs.json`, the deck files and
  `data/smallSet.json` (section 5), `data/religion.json` and
  `data/leaders.json` if they name the Temple or the Library's technology.
- `src/sim/buildingData.ts`, `src/sim/cities.ts` (`buildError`,
  `purchaseError` path for section 4), the evaluator's building selectors.
- The bots: any reading that names `library`, `temple`, `amphitheater`,
  `armoury`, `watermill`, `workshop` or `publicBath` by id, or that assumes a
  required building.
- UI: the city panel, the star chart, the Compendium and the suggestions read
  the data. A new building uses the existing fallback mark. No new art in this
  build; list what lacks art in the report.
- Docs: `docs/README.md`, `docs/tech-tree.md`, `docs/production-costs.md`,
  `docs/city-screen.md`, `docs/bot-priorities.md` where they name these rows.
- `SCHEMA_VERSION` rises by one.

## 8. Not in this build

- The recorded test games. The orchestrator records them after the build.
- Any change to card numbers. Cards that count science buildings will count
  Shrines and Gymnasiums; the user checks them in the playtest.
