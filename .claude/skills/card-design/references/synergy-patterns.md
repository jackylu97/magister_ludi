# What a card can read in the code

## What cards can read today

These lists are a snapshot (2026-10-13). Check the source before relying on one; a member can be added or retired.

**Moments a card can pay on** (`WindfallOccasion`, `src/sim/statecraftData.ts`): chop, camp (cleared), growth, found (a city), completion, buildingCompletion, unitCompletion, capture, discovery, death, kill, pillage, improvementBuilt, veinFound, prospect, pillageTrader, tech, tilePurchase, rite, purchase, declareWar, periodic, greatPersonAct.

**Moments counted while a card is seated** (`TallyOccasion`, for growers and commissions): barbarianKill, wonderAnywhere, greatPersonSpent, unitLost, goldSpent, unitKilled, unitTrained, campCleared, cityCaptured, wonderOrCapitalCaptured, hexBought, buildingBoughtWithGold, riteStarted, foreignCityConverted, faithPerTurn, capitalFaithPerTurn.

**Moments the world announces** (`Occasion`, `src/sim/occasions.ts`; used by beads and Triumphs, not all of them wired to card pay): ageEntered, wonderCompleted, cityFounded, cityCaptured, governmentAdopted, beliefConsecrated, discoveryClaimed, campCleared, battleWonAgainstStronger, cityOnOtherContinent, religionFounded, capitalCaptured, greatPersonRecruited, navalUnitBuilt, ageClosed, wagerClaimed, maliceSeated, censusTaken. A card paying on one of these that is not a `WindfallOccasion` needs a new shape.

**Quantities a card can count** (`CountKind`; the list continues past this snapshot): cities, population, capitalPopulation, garrison, workedHills, bankedFaith, bankedGold, visibleCamps, scienceBuildings, buildingsOfKind, buildingsInCity, workedTilesInCity, workedUnimprovedTiles, wonders, revealedTiles, sightedCities, luxury and resource counts, tilesInBorders (with a tile test), and others.

**Empire conditions** (`EmpireCondition`): cityCountAtMost / AtLeast, authorityNegative / Positive, happinessNegative, atWar, atPeace, keepingRite, atWarWithOpusBuilder, noReligionFounded. Combat conditions: vsBarbarians, ownTerritory, foreignTerritory, onHills, vsCity, targetBelowHalf, capitalTerritory, inCity, capturedCity.

**A unit gained** (the user's ruling, 2026-10-13): cards that pay on a new unit read "a unit gained", whatever its source: produced, bought with gold or faith, granted free (musters, commission rewards, on-draft boons) or raised by a levy. Write "gaining a unit" or "each time you gain a unit", never "trained" or "mustered". Today the game pays this moment as `unitCompletion` (and counts `unitTrained`); whether every source reaches it is an implementation check. Open: whether a unit taken from someone else counts.

**The deck keywords** the user wants more cards to share (ruling, 2026-10-13): **levies** (a town spends a citizen), **tended works** (managed wild land), **commissions** (a goal that pays and leaves its chair), **charters** (a card that unlocks something and needs no chair).

## Design rules

The patterns from other games and the traps that stood here are now in `docs/card-design.md`.
