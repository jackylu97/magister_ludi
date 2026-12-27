# In-game 3D model inventory

Snapshot of `4b0c643a` with the Tier III small-deck Polder unlock checked against the v302 review build. [Download the item-by-item inventory](model-inventory/coverage.csv) for names, IDs, unlocks, source files, normal models and alternate render paths. The 479 rows include both people and the figures they use. Several rows can point to the same mesh.

**The two missing bespoke models visible in new games are Mill Pond and Waystation.** Both currently reuse older board props. All 64 unit types resolve to models. The largest opportunity beyond the two placeholders is distinguishing wonders on the map. All 34 share three age-based landmarks.

## Art queue

| Priority | Object | How it appears | Current model | Suggested silhouette |
| --- | --- | --- | --- | --- |
| First | Mill Pond `millPond` | Small decks, Expansionist, The Mill Ponds `theMillPonds`. Flat land on a river. | The plain Polder dyke `polderDyke` in river blue. | A low dam holding a still pool, with a vertical mill wheel on one bank. Let the river edge set the direction. |
| First | Waystation `waystation` | Small decks, Commerce, The Waystations `theWaystations`. Built on a road. | The plain Outpost hut and flag `outpostFlag` in timber. | A long open stable, trough and tied horse. Leave a clear lane for the existing road. |
| Only if reintroduced | Forest Garden `forestGarden` | A tended work with no current card in either card set. | The plain Plantation's `trellisRows`. | Fruit trees with a low understory that reads through forest. |
| Only if reintroduced | Burned Country `burnedCountry` | A tended work with no current card in either card set. | The plain Farm's `furrowRows` in dark timber. | Charred stumps and new shoots, visually distinct from pillage ash. |
| Old saves only | Floating Gardens `floatingGardens` | Explicitly retired. | The plain Farm's `furrowRows` on water. | Keep the compatibility prop unless this mechanic returns. |

The first two reuse the **old** shapes. The painted Polder and Outpost already have dedicated exports. The difference matters when comparing screenshots. The [painted works list](../../src/render3d/paintedWorks.ts) claims 32 of 37 rows. [The renderer](../../src/render3d/renderer3d.ts) passes the rest to [the plain layer](../../src/render3d/improvements3d.ts). Its [prop table](../../src/render3d/board3d.ts) and [palette](../../data/view3d.json) determine those five results.

I checked the [improvement definitions](../../data/improvements.json), [small cards](../../data/smallSet.json) and [full decks](../../data/decks/) through `isCardOpenedWork` and `cardThatOpensImprovement`. A null card on a tended work means the normal worker action has no current unlock, even though the row still exists. See [improvementCardError](../../src/sim/improvements.ts).

**To add the two new pieces**, follow the [charter export instructions](../../art/terrain-study/charter-studies/README.md), add the two IDs to [APPROVED_WORKS](../../src/render3d/approvedWorkCatalog.ts), and refresh contact lighting. Add fixture views and test the pieces at a river and on a road, including resource overlap, fog and pillage. Keep the old props available to the plain renderer. Check route visibility through Waystation at the normal play zoom.

## Coverage on the painted board

| Roster | Verified result |
| --- | --- |
| 51 non-naval unit IDs | 55 distinct Court figures. One ID, `greatPerson`, selects five profession models. |
| 13 naval unit IDs | 13 procedurally generated ships with distinct geometry, including Cleopatra's Alexandrian Galley. |
| 20 unique improvements | 18 dedicated models, including both leader works. Only Mill Pond and Waystation still use placeholders. |
| 17 other improvement rows | 14 dedicated pieces or compositions. Two inaccessible tended works and one retired row reuse props. |
| 45 resources | Every ID has a recipe. Nine share silhouettes in three groups with different pigments. |
| 4 discovery kinds and barbarian camps | Five compositions from nine site props. |
| 34 wonders | One landmark per town with a wonder, chosen by the owner's age. No wonder-specific world model. |
| 94 non-retired, non-wonder buildings | Six IDs affect specific town features. The other 88 have no separate world prop, including all 14 leader buildings. |
| 10 independent towns | Ten miniature compositions in Diplomacy. World-map towns use the common settlement system. |
| 16 leaders | Distinct portrait relief outlines for Diplomacy and Relations. All 16 signature units have models. |

### Units

[The game uses the painted look](../../src/main.ts). [Court figures](../../src/render3d/courtFigures.ts) supply the land models to [PaintedUnitKit.resolve](../../src/render3d/paintedUnits.ts). [View the land lineup](../../art/terrain-study/court-figures/roster.html). Each of the 68 normal unit variants has a distinct position and index buffer. A shared class or a matching older thumbnail is insufficient evidence for a missing model.

- **Leader units.** The CSV connects each leader to their unit and other unique. Fifteen are land figures. The [Alexandrian Galley](../../src/terrainStudy/navalUnitModels.js) adds its own fittings to the galley hull. Despite the filenames, `archer` is the Slinger, `bowman` is the Archer and `slinger` is the Highland Slinger.
- **Cards and beliefs.** Conscript `conscript`, Company Guard `companyGuard`, Numidian Cavalry `numidianCavalry` and Knights Templar `knightsTemplar` each have their own figure. Holy Order opens the Knights Templar through [beliefs](../../data/religion.json).
- **Great People.** The 157 names share Scholar (31), Artist (33), Engineer (31), Merchant (30) and General (32) models by design. The CSV maps every person to their profession. An absent or unknown person ID resolves to Scholar.
- **Travel.** All land units on water use the same transport. Warships keep their own hulls. Trader and Rihla Caravan have different figures on land. The painted model key ignores loaded versus idle trade state.
- **If the Court download fails**, the [procedural roster](../../src/terrainStudy/rosterUnitModels.js) still covers the land roster. Three late pieces then duplicate existing geometry. Basilisk `basilisk` uses Trebuchet, Arquebusier `arquebusier` uses Fire Lance and Leonardo's Knight `leonardosKnight` uses Knight. Ballista Elephant uses the study's siege elephant in this path. The standalone `siegeElephant` ID belongs to the study, with no matching playable unit. The [North Star unit overrides](../../src/terrainStudy/northStarAssets.js) are switched off.
- The **plain renderer** shares many bodies through its `sculptFor` class lookup and overrides. The CSV shows that lookup separately. It is not the automatic fallback for a failed Court download.

### Improvements and resources

The [catalogue](../../src/render3d/approvedWorkCatalog.ts) and [loader](../../src/render3d/approvedWorkArt.ts) select 16 models from `charter-studies`, Cyrus's Paradise Garden from `improvement-studies`, plus Camp, Mine, Quarry, Vineyard and Cotton from `countryside-studies`. The two crops replace the generic Plantation where their resources are visible. Earlier versions of charter pieces in `improvement-studies` and the experimental countryside mountain are outside this lookup.

Pachacuti's [Terraces](../../src/render3d/terraceFarmGeometry.ts) keep the Farm rule and have their own stepped surface and farmstead. The [age-specific kit](../../src/terrainStudy/northStarAssets.js) and [settlement recipes](../../src/terrainStudy/settlementArt.js) cover Farm, Pasture, Fishing Boat, Plantation and Lumbermill. Academy, Landmark, Manufactory, Customs House, Citadel and Holy Site each have a dedicated `ns-*` sculpt. Together these account for all 32 painted rows.

**Loading risk.** The 17 special exports in `APPROVED_WORKS` have no equivalent procedural work drawn while their file is unavailable. The plain layer already skips them. A failed request can leave the ground or resource visible without the improvement. The assets all parsed locally. A future load-error test should force one missing GLB and check for a temporary prop. Damaged works have a separate [ash and ember treatment](../../src/render3d/paintedPillage.ts).

The [resource catalogue](../../src/terrainStudy/resourceCatalog.js) has seven animals, four crops, twelve shrubs, sixteen ores and six marine resources. Six animal types use the newer herds. Furs retains the original beaver. [Crops](../../src/terrainStudy/cropModels.js) and [other generated resources](../../src/terrainStudy/resourceModels.js) have geometry for every registered ID. Three groups differ by colour alone within the group.

| Shared shape | IDs | Optional improvement |
| --- | --- | --- |
| Fruiting tree | `silk`, `incense`, `olives`, `honey` | Add a hive for Honey and distinct hanging pods for Silk. |
| Low bush | `spices`, `dyes`, `coffee` | Vary leaf shape or fruit clusters for readability at low zoom. |
| Shell | `pearls`, `tyrian` | Give Tyrian a spiral shell and keep the open shell for Pearls. |

[Site layouts](../../src/terrainStudy/siteLayout.js) cover ruins, villages, antiquities, wrecks and barbarian camps. Ruins and antiquities share some fragments. Roads and river crossings have [procedural paving and bridge details](../../src/render3d/roadDetails.ts).

### Towns, wonders and other screens

[cityLook](../../src/render3d/cities3d.ts) reduces all wonders to `hasWonder`. The [town builder](../../src/render3d/paintedCities.ts) tries to fit one [shared landmark](../../src/render3d/wonderLandmarks.ts) even when a city has multiple wonders. The owner's age selects Sun Gate in I and II, Lantern Tower in III and Meridian Dial in IV and later. The CSV lists all 34 names and IDs. To support individual wonder art, first choose which wonder a city with several should show, then pass its ID into the placement and cache logic. A new mesh alone would have no selector.

Great Archive (`greatArchive`) and Glasshouse (`specularium`) have their own GLBs. Palisade triggers stakes from tier II and stone walls from tier III. Stone Walls and Castle do not each add another structure. Shrine can raise an obelisk from II. Altar and Temple share one ziggurat from III, with an obelisk in tight spaces. Capital status can add an armillary when there is no wonder. These are placement opportunities, subject to space. The 88 other buildings, six projects including the Great Work, and retired Magnum Opus have no individual world piece. Treat these as scope decisions before commissioning art.

[Independent Towns](../../src/court/townModels.js) has an architecture case for every town. Kilwa and Khiva share a dome motif but differ in towers, coast and supporting buildings. [Diplomacy](../../src/ui/diplomacyPortraits.ts) supplies 16 distinct cutouts to the [leader pieces](../../src/court/treatyTable.js). The [leader selector](../../mockups/court-rooms/leaderWheel.js) uses six deck symbols. Other court surfaces use common objects such as frames, cards and banners with different images. This audit covers models, while portrait and splash-image reuse belongs to the UI art audit.

## Validation and limits

- Resolved the unit IDs in the game kit with and without the decompressed Court bundle and compared geometry buffers, including the embarked path. Decoded the 28-entry settlement and 11-entry vegetation bundles. Parsed the 99 settlement GLBs requested by [the painted look](../../src/render3d/paintedLook.js), 22 additional work GLBs and 11 vegetation sources. No missing, empty or non-finite position data appeared in these 132 files.
- The stock Court byte check exited 137. A separate in-memory comparison of the shipped bundle with the [builder](../../scripts/terrain-study/build_court_bundle.mjs) found matching mesh attributes and indices for all 55 figures. The stored visual height differs for **46 figures**. The CSV gives both values under Notes. Review badge clearance, health bars and click targets before refreshing the bundle. No shipped binary changed.
- **78 tests passed** across the `approvedWorks`, `paintedUnitMotion`, `paintedUnitCatalog`, `paintedAssetSync`, `paintedCities`, `paintedWorks` and `paintedAssetBundle` suites under [test/render](../../test/render/).
- This is a registry, code and geometry audit. It does not certify the visual quality of every pose, lighting condition or placement in play. Visibility, suppression under a city, available building space and pillage state can hide an otherwise valid model. The CSV is a snapshot of this revision.
