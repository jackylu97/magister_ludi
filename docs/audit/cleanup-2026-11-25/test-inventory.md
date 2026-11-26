# Test coverage inventory

Each file has one primary bucket. A file can also cover rules in other buckets.
Counts use the supplied Vitest reports where available. A moved or new file has no prior timing.
Reported file intervals can omit setup hooks. Concurrent file times do not add up to suite wall time.

| Bucket | Core files | Slow files | Reported cases | Main checks |
|---|---:|---:|---:|---|
| Bots | 58 | 10 | 1144 | Decisions, card values, research, production, combat tactics, worker plans, cached planning, spectator parity and reproducible games. |
| Map generation | 11 | 9 | 307 | Terrain, rivers, starts, resources, fairness and map determinism across seeds and sizes. |
| Rendering | 110 | 3 | 1602 | Geometry, models, materials, instancing, fog, selection, animation, overlays and render-resource cleanup. |
| Interface | 172 | 5 | 3525 | Screens, input, commands, tooltips, displayed totals, accessibility contracts, worker messages and local saves. |
| Economy | 25 | 6 | 888 | City and tile yields, citizens, growth, production, purchases, trade, maintenance and cached calculations. |
| Cards and decks | 106 | 1 | 2162 | Orders, Doctrines, chairs, drafts, rerolls, commissions, amplifiers and deck-specific rules. |
| Movement and combat | 10 | 3 | 553 | Movement costs, paths, visibility, battles, city captures, barbarians and diplomacy. |
| Progression | 24 | 2 | 822 | Research, religion, leaders, Great People, wonders, wagers, beads, ages and victory. |
| State and replay | 59 | 8 | 1226 | Commands, rejected mutations, state construction, simultaneous turns, configuration and replay. |
| Architecture and data | 14 | 0 | 210 | Import cycles, effect coverage, single-writer rules, schema consistency and documentation matching data. |
| Stress and scaling | 0 | 1 | 21 | Large boards, long sequences, performance limits and memory/resource bounds. |

## File list

Retired references are review candidates, not instructions to delete a test. A fixture can use an old row to test a current mechanic.

| File | Bucket | Tier | Prior cases | Prior seconds | Retired IDs referenced |
|---|---|---|---:|---:|---:|
| test/mapgen/forests.slow.test.ts | Map generation | slow | 3 | 3.5 | 0 |
| test/mapgen/forests.test.ts | Map generation | core | 10 | 7.7 | 0 |
| test/mapgen/leaderRosterStarts.slow.test.ts | Map generation | slow | 1 | 7.2 | 0 |
| test/mapgen/leaderStarts.test.ts | Map generation | core | 17 | 8.4 | 0 |
| test/mapgen/mapReport.slow.test.ts | Map generation | slow | 2 | 3.8 | 0 |
| test/mapgen/mapReport.test.ts | Map generation | core | 22 | 2.6 | 0 |
| test/mapgen/mapgen.slow.test.ts | Map generation | slow | 15 | 18.7 | 0 |
| test/mapgen/mapgen.test.ts | Map generation | core | 34 | 2.9 | 0 |
| test/mapgen/mapgenDocSync.test.ts | Architecture and data | core | 6 | 0 | 0 |
| test/mapgen/mapgenOverrides.test.ts | Map generation | core | 18 | 3 | 0 |
| test/mapgen/moduleCycles.test.ts | Architecture and data | core | 101 | 47.9 | 0 |
| test/mapgen/pangaea.slow.test.ts | Map generation | slow | 4 | 12.4 | 0 |
| test/mapgen/pangaea.test.ts | Map generation | core | 12 | 5.7 | 0 |
| test/mapgen/resources.slow.test.ts | Map generation | slow | 22 | 51.7 | 0 |
| test/mapgen/resources.test.ts | Map generation | core | 57 | 4.9 | 0 |
| test/mapgen/startPositions.slow.test.ts | Map generation | slow | 7 | 6.9 | 0 |
| test/mapgen/startPositions.test.ts | Map generation | core | 20 | 4.3 | 0 |
| test/mapgen/startStrategics.slow.test.ts | Map generation | slow | 1 | 5.5 | 0 |
| test/mapgen/startStrategics.test.ts | Map generation | core | 7 | 2.1 | 0 |
| test/mapgen/veins.test.ts | Map generation | core | 9 | 1.8 | 0 |
| test/mapgen/water.slow.test.ts | Map generation | slow | 9 | 5.9 | 0 |
| test/mapgen/water.test.ts | Map generation | core | 37 | 6.7 | 0 |
| test/render/abacus3d.test.ts | Rendering | core | 35 | 0.1 | 0 |
| test/render/adviceMarks.test.ts | Rendering | core | 8 | 0.8 | 0 |
| test/render/animation3d.test.ts | Rendering | core | 14 | 0 | 0 |
| test/render/approvedWorks.test.ts | Rendering | core | 2 | 1 | 0 |
| test/render/badges3d.test.ts | Rendering | core | 70 | 1.5 | 1 |
| test/render/boardTileYields.test.ts | Rendering | core | 6 | 1 | 0 |
| test/render/camera3d.test.ts | Rendering | core | 23 | 0 | 0 |
| test/render/canvasSetup.test.ts | Rendering | core | 14 | 0 | 0 |
| test/render/cities3d.test.ts | Rendering | core | 42 | 1.7 | 0 |
| test/render/citizenMarks.test.ts | Rendering | core | 6 | 0.2 | 0 |
| test/render/contextLoss.test.ts | Rendering | core | 15 | 0 | 0 |
| test/render/copyCulling.test.ts | Rendering | core | 9 | 0.1 | 0 |
| test/render/disposeSoon.test.ts | Rendering | core | 3 | 0 | 0 |
| test/render/dressing3d.slow.test.ts | Rendering | slow | 1 | 0.4 | 0 |
| test/render/dressing3d.test.ts | Rendering | core | 15 | 1.5 | 0 |
| test/render/fog3d.test.ts | Rendering | core | 44 | 2.8 | 0 |
| test/render/frameDirty.test.ts | Rendering | core | 17 | 0.3 | 0 |
| test/render/freeCoast.test.ts | Rendering | core | 12 | 0.2 | 0 |
| test/render/heraldry.test.ts | Rendering | core | 10 | 0.3 | 0 |
| test/render/improvements3d.test.ts | Rendering | core | 53 | 0.5 | 0 |
| test/render/indexGeometry.test.ts | Rendering | core | 2 | 0.4 | 0 |
| test/render/leaderBanners.test.ts | Rendering | core | 35 | 0 | 0 |
| test/render/lens3d.test.ts | Rendering | core | 44 | 0.4 | 0 |
| test/render/lookData.test.ts | Rendering | core | 6 | 0.2 | 0 |
| test/render/lumbermillGeometry.test.ts | Rendering | core | 2 | 0.1 | 0 |
| test/render/mapEnds.test.ts | Rendering | core | 14 | 0.5 | 0 |
| test/render/meterMarks.test.ts | Rendering | core | 13 | 0 | 0 |
| test/render/mirrorChoices.test.ts | Rendering | core | 5 | 0.1 | 0 |
| test/render/motionRest.test.ts | Rendering | core | 12 | 0.3 | 0 |
| test/render/movementBoundary.test.ts | Rendering | core | 13 | 0.1 | 0 |
| test/render/northStarTown.test.ts | Rendering | core | 12 | 0.6 | 0 |
| test/render/northStarUnits.test.ts | Rendering | core | 9 | 0.4 | 0 |
| test/render/overlays3d.test.ts | Rendering | core | 34 | 0.3 | 0 |
| test/render/paintedAssetBundle.test.ts | Rendering | core | 16 | 0.3 | 0 |
| test/render/paintedAssetGrains.test.ts | Rendering | core | 4 | 0.1 | 0 |
| test/render/paintedAssetSync.test.ts | Rendering | core | 2 | 1.5 | 0 |
| test/render/paintedBenchmark.test.ts | Rendering | core | 15 | 0 | 0 |
| test/render/paintedBenchmarkFixture.test.ts | Rendering | core | 5 | 1.1 | 0 |
| test/render/paintedBoard.test.ts | Rendering | core | 20 | 5.1 | 1 |
| test/render/paintedBorderPlan.test.ts | Rendering | core | 18 | 36.8 | 0 |
| test/render/paintedCities.test.ts | Rendering | core | 11 | 2.4 | 0 |
| test/render/paintedCitiesCache.test.ts | Rendering | core | 9 | 2.8 | 0 |
| test/render/paintedFarLod.test.ts | Rendering | core | 11 | 9 | 0 |
| test/render/paintedFog.test.ts | Rendering | core | 16 | 1.3 | 0 |
| test/render/paintedFounding.test.ts | Rendering | core | 10 | 0.2 | 0 |
| test/render/paintedGeometryBuild.test.ts | Rendering | core | 3 | 0.4 | 0 |
| test/render/paintedGroundCache.test.ts | Rendering | core | 12 | 3.8 | 1 |
| test/render/paintedGroundPaint.test.ts | Rendering | core | 28 | 12.5 | 0 |
| test/render/paintedInfantryGeometry.test.ts | Rendering | core | 5 | 1.8 | 0 |
| test/render/paintedInkOrder.test.ts | Rendering | core | 2 | 1.4 | 0 |
| test/render/paintedKnobs.test.ts | Rendering | core | 4 | 0 | 0 |
| test/render/paintedLifecycle.test.ts | Rendering | core | 8 | 0.2 | 0 |
| test/render/paintedMountedGeometry.test.ts | Rendering | core | 1 | 0.4 | 0 |
| test/render/paintedNavalGeometry.test.ts | Rendering | core | 1 | 0.2 | 0 |
| test/render/paintedPillage.test.ts | Rendering | core | 1 | 0.3 | 0 |
| test/render/paintedRichness.test.ts | Rendering | core | 4 | 0 | 0 |
| test/render/paintedRoadPlan.test.ts | Rendering | core | 4 | 8 | 0 |
| test/render/paintedSceneNames.test.ts | Rendering | core | 3 | 0 | 0 |
| test/render/paintedSeams.test.ts | Rendering | core | 4 | 0 | 0 |
| test/render/paintedShadowBakes.test.ts | Rendering | core | 9 | 3.1 | 0 |
| test/render/paintedShadowDetail.test.ts | Rendering | core | 9 | 15.9 | 0 |
| test/render/paintedShadowTargets.test.ts | Rendering | core | 10 | 0 | 0 |
| test/render/paintedShadowWrap.test.ts | Rendering | core | 12 | 0.1 | 0 |
| test/render/paintedShadows.test.ts | Rendering | core | 32 | 0.1 | 0 |
| test/render/paintedSurface.test.ts | Rendering | core | 18 | 1.4 | 0 |
| test/render/paintedTileSurface.test.ts | Rendering | core | 1 | 1.2 | 0 |
| test/render/paintedUnitCatalog.test.ts | Rendering | core | 5 | 0 | 0 |
| test/render/paintedUnitLayer.test.ts | Rendering | core | 17 | 4.8 | 0 |
| test/render/paintedUnitMotion.test.ts | Rendering | core | 6 | 3.3 | 0 |
| test/render/paintedUnits.test.ts | Rendering | core | 11 | 13.5 | 0 |
| test/render/paintedUnitsFixture.test.ts | Rendering | core | 25 | 4 | 0 |
| test/render/paintedUpdateScope.test.ts | Rendering | core | 14 | 1.5 | 0 |
| test/render/paintedUploadRelease.test.ts | Rendering | core | 5 | 4.3 | 0 |
| test/render/paintedWarmup.test.ts | Rendering | core | 8 | 0 | 0 |
| test/render/paintedWorkAges.test.ts | Rendering | core | 6 | 1.8 | 0 |
| test/render/paintedWorker.test.ts | Rendering | core | 17 | 19.3 | 0 |
| test/render/paintedWorkerLifecycle.test.ts | Rendering | core | 3 | 0 | 0 |
| test/render/paintedWorks.test.ts | Rendering | core | 28 | 8.1 | 0 |
| test/render/paintedWorksFixture.test.ts | Rendering | core | 5 | 1.3 | 1 |
| test/render/paintedWorld.test.ts | Rendering | core | 6 | 2.6 | 0 |
| test/render/paintedYieldLight.test.ts | Rendering | core | 17 | 0.3 | 0 |
| test/render/pantheonMarks.test.ts | Rendering | core | 11 | 0 | 0 |
| test/render/picking3d.slow.test.ts | Rendering | slow | 1 | 0.9 | 0 |
| test/render/picking3d.test.ts | Rendering | core | 22 | 0.2 | 0 |
| test/render/pieces3d.test.ts | Rendering | core | 107 | 2.8 | 0 |
| test/render/plaqueVariants.test.ts | Rendering | core | 5 | 0 | 0 |
| test/render/projection.test.ts | Rendering | core | 12 | 0.2 | 0 |
| test/render/rankMarks.test.ts | Rendering | core | 7 | 0.3 | 0 |
| test/render/resources3d.test.ts | Rendering | core | 76 | 1.2 | 0 |
| test/render/reveal3d.test.ts | Rendering | core | 17 | 1.4 | 0 |
| test/render/roads3d.test.ts | Rendering | core | 17 | 0.2 | 0 |
| test/render/seaMirrorTwins.test.ts | Rendering | core | 4 | 0 | 0 |
| test/render/seatInks.test.ts | Rendering | core | 22 | 1.1 | 0 |
| test/render/settleMarkers.test.ts | Rendering | core | 5 | 0.2 | 0 |
| test/render/singlePass.test.ts | Rendering | core | 2 | 0 | 0 |
| test/render/sites3d.test.ts | Rendering | core | 31 | 1.4 | 0 |
| test/render/specialWorkGeometry.test.ts | Rendering | core | 5 | 0.7 | 0 |
| test/render/spriteManifest.test.ts | Rendering | core | 15 | 0 | 0 |
| test/render/sprites3d.test.ts | Rendering | core | 20 | 0.1 | 0 |
| test/render/surfacePatch.test.ts | Rendering | core | 2 | 0.2 | 0 |
| test/render/territoryGapLine.test.ts | Rendering | core | 2 | 0.6 | 0 |
| test/render/tilePickGround.test.ts | Rendering | core | 4 | 0.3 | 0 |
| test/render/traitGlow.test.ts | Rendering | core | 18 | 0 | 0 |
| test/render/unitBars.slow.test.ts | Rendering | slow | 2 | 15.7 | 0 |
| test/render/unitBars.test.ts | Rendering | core | 16 | 0.7 | 0 |
| test/render/unitBodyStencil.test.ts | Rendering | core | 5 | 1 | 0 |
| test/render/unitModelPicking.test.ts | Rendering | core | 24 | 0.1 | 0 |
| test/render/vignette3d.test.ts | Rendering | core | 18 | 0.2 | 0 |
| test/render/visualTest.test.ts | Rendering | core | 24 | 0.1 | 0 |
| test/render/walkerPrograms.test.ts | Rendering | core | 2 | 0 | 0 |
| test/render/workedOutline.test.ts | Rendering | core | 6 | 0.3 | 0 |
| test/render/wrapCulling.test.ts | Rendering | core | 3 | 0.1 | 0 |
| test/render/yieldMarks.test.ts | Rendering | core | 16 | 0 | 0 |
| test/sim/ageStamp.test.ts | State and replay | core | 10 | 0.1 | 0 |
| test/sim/aiAppraisal.test.ts | Bots | core | 146 | 8.1 | 0 |
| test/sim/aiBeelineTable.slow.test.ts | Bots | slow | 1 | 2.3 | 0 |
| test/sim/aiBeelineTable.test.ts | Bots | core | 1 | 0.1 | 0 |
| test/sim/aiBeliefChoice.test.ts | Bots | core | 7 | 1.4 | 0 |
| test/sim/aiBot.slow.test.ts | Bots | slow | 5 | 373.7 | 0 |
| test/sim/aiBot.test.ts | Bots | core | 44 | 23.7 | 1 |
| test/sim/aiBounds.test.ts | Bots | core | 8 | 1.4 | 0 |
| test/sim/aiCampHunt.test.ts | Bots | core | 16 | 1.9 | 0 |
| test/sim/aiCardStamp.slow.test.ts | Bots | slow | 5 | 757.3 | 0 |
| test/sim/aiCardStamp.test.ts | Bots | core | 10 | 8.1 | 0 |
| test/sim/aiCombatPlan.test.ts | Bots | core | 15 | 1.1 | 0 |
| test/sim/aiCommerce.test.ts | Bots | core | 46 | 4.2 | 0 |
| test/sim/aiCommissionChair.test.ts | Bots | core | 6 | 0.8 | 0 |
| test/sim/aiCommissions.test.ts | Bots | core | 21 | 0.9 | 0 |
| test/sim/aiDecision.slow.test.ts | Bots | slow | 6 | 324.2 | 0 |
| test/sim/aiDecision.test.ts | Bots | core | 6 | 3.5 | 0 |
| test/sim/aiDecisionMemo.slow.test.ts | Bots | slow | 1 | 18 | 0 |
| test/sim/aiDecisionMemo.test.ts | Bots | core | 5 | 8.5 | 0 |
| test/sim/aiDeckTerms.test.ts | Bots | core | 8 | 1.8 | 0 |
| test/sim/aiDeficitPrice.test.ts | Bots | core | 12 | 0.5 | 0 |
| test/sim/aiDevotion.test.ts | Bots | core | 35 | 2.6 | 0 |
| test/sim/aiDigest.slow.test.ts | Bots | slow | 1 | 503.1 | 0 |
| test/sim/aiDiplomacy.test.ts | Bots | core | 33 | 2.4 | 0 |
| test/sim/aiDriver.slow.test.ts | Bots | slow | 3 | 58.7 | 0 |
| test/sim/aiDriverEliminated.test.ts | Bots | core | 3 | 0.2 | 0 |
| test/sim/aiDriverRepeat.test.ts | Bots | core | 9 | 0.5 | 0 |
| test/sim/aiEndCheckLoops.test.ts | Bots | core | 28 | 8.8 | 0 |
| test/sim/aiEscorts.test.ts | Bots | core | 14 | 1.2 | 0 |
| test/sim/aiExpansionist.test.ts | Bots | core | 22 | 1.1 | 0 |
| test/sim/aiFrozenBoard.test.ts | Bots | core | 12 | 21.4 | 0 |
| test/sim/aiGarrison.slow.test.ts | Bots | slow | 2 | 3.8 | 0 |
| test/sim/aiGarrison.test.ts | Bots | core | 4 | 0.8 | 0 |
| test/sim/aiGreatPersonGate.test.ts | Bots | core | 3 | 0.4 | 0 |
| test/sim/aiHappinessHold.test.ts | Bots | core | 10 | 0.5 | 0 |
| test/sim/aiLevy.test.ts | Bots | core | 20 | 19.7 | 1 |
| test/sim/aiMagisterial.test.ts | Bots | core | 57 | 6.5 | 0 |
| test/sim/aiModuleCycles.test.ts | Architecture and data | core | 33 | 28 | 0 |
| test/sim/aiPersona.test.ts | Bots | core | 26 | 26.5 | 0 |
| test/sim/aiPrices.test.ts | Bots | core | 34 | 3.9 | 0 |
| test/sim/aiProductionQueue.test.ts | Bots | core | 7 | 0.1 | 0 |
| test/sim/aiPuppet.test.ts | Bots | core | 11 | 2.3 | 1 |
| test/sim/aiRiderRates.test.ts | Bots | core | 9 | 1.5 | 0 |
| test/sim/aiRiteTown.test.ts | Bots | core | 5 | 0.4 | 0 |
| test/sim/aiRouteMemo.test.ts | Bots | core | 5 | 5.6 | 0 |
| test/sim/aiRouteRun.test.ts | Bots | core | 2 | 3.9 | 0 |
| test/sim/aiRows.test.ts | Bots | core | 4 | 1.1 | 0 |
| test/sim/aiScientific.test.ts | Bots | core | 50 | 3 | 0 |
| test/sim/aiSeatable.test.ts | Bots | core | 4 | 0.5 | 0 |
| test/sim/aiSittingMemos.test.ts | Bots | core | 10 | 1.1 | 0 |
| test/sim/aiSittingPhases.test.ts | Bots | core | 5 | 40.9 | 0 |
| test/sim/aiSittingStamps.test.ts | Bots | core | 3 | 13.4 | 0 |
| test/sim/aiSmallReadings.test.ts | Bots | core | 16 | 1.1 | 0 |
| test/sim/aiStrategicSwaps.test.ts | Bots | core | 8 | 0.8 | 0 |
| test/sim/aiSynergyValues.test.ts | Bots | core | 2 | 0 | 0 |
| test/sim/aiTactics.test.ts | Bots | core | 32 | 0.6 | 0 |
| test/sim/aiThreatUpkeep.test.ts | Bots | core | 12 | 1.5 | 0 |
| test/sim/aiTradeValue.test.ts | Bots | core | 11 | 0.4 | 0 |
| test/sim/aiUnitTactics.test.ts | Bots | core | 18 | 0.4 | 1 |
| test/sim/aiUnitsGained.test.ts | Bots | core | 4 | 0.1 | 0 |
| test/sim/aiWants.slow.test.ts | Bots | slow | 8 | 13.4 | 0 |
| test/sim/aiWants.test.ts | Bots | core | 93 | 16.1 | 0 |
| test/sim/aiWar.slow.test.ts | Bots | slow | 5 | 2.5 | 0 |
| test/sim/aiWar.test.ts | Bots | core | 88 | 5.6 | 0 |
| test/sim/aiWonderRewards.test.ts | Bots | core | 8 | 0.5 | 0 |
| test/sim/aiWorkerClaims.test.ts | Bots | core | 17 | 1.2 | 0 |
| test/sim/aiWorkerGuards.test.ts | Bots | core | 5 | 0.4 | 0 |
| test/sim/aiWorkerHold.test.ts | Bots | core | 12 | 3 | 0 |
| test/sim/aiWorkerHome.test.ts | Bots | core | 4 | 1 | 0 |
| test/sim/armoury.test.ts | State and replay | core | 8 | 0.7 | 0 |
| test/sim/barbarians.slow.test.ts | Movement and combat | slow | 1 | 0.3 | 0 |
| test/sim/barbarians.test.ts | Movement and combat | core | 119 | 2.8 | 0 |
| test/sim/beads.test.ts | Progression | core | 15 | 1 | 1 |
| test/sim/beliefUpdate.test.ts | Progression | core | 12 | 0.3 | 0 |
| test/sim/beliefsDocSync.test.ts | Architecture and data | core | 4 | 0 | 0 |
| test/sim/benches.test.ts | Architecture and data | core | 2 | 0.6 | 0 |
| test/sim/borrowedLuxury.test.ts | State and replay | core | 6 | 4.6 | 0 |
| test/sim/botAuditReadings.test.ts | Bots | core | 1 | 0 | 0 |
| test/sim/buildSinks.slow.test.ts | State and replay | slow | 1 | 8.2 | 0 |
| test/sim/buildSinks.test.ts | State and replay | core | 33 | 0.3 | 0 |
| test/sim/buildingChains.test.ts | Economy | core | 15 | 0.2 | 1 |
| test/sim/buildingPackage.test.ts | Economy | core | 14 | 0.1 | 0 |
| test/sim/cardIdleReason.test.ts | State and replay | core | 13 | 0 | 0 |
| test/sim/cardImpact.test.ts | State and replay | core | 47 | 0.5 | 0 |
| test/sim/cardKeywords.test.ts | State and replay | core | 17 | 1 | 0 |
| test/sim/cardTextSnapshot.test.ts | State and replay | core | 2 | 0.4 | 0 |
| test/sim/cardsR1.test.ts | State and replay | core | 13 | 0.2 | 0 |
| test/sim/cathedral.test.ts | State and replay | core | 30 | 0.8 | 0 |
| test/sim/census.test.ts | State and replay | core | 25 | 0.8 | 0 |
| test/sim/charterTechs.test.ts | Cards and decks | core | 16 | 0.3 | 0 |
| test/sim/charters.test.ts | Cards and decks | core | 13 | 0.2 | 0 |
| test/sim/cities.slow.test.ts | Economy | slow | 2 | 1.3 | 0 |
| test/sim/cities.test.ts | Economy | core | 194 | 1.5 | 0 |
| test/sim/citizenWeights.test.ts | Economy | core | 15 | 0.2 | 0 |
| test/sim/cityNames.test.ts | Economy | core | 10 | 5.7 | 0 |
| test/sim/cityRoads.test.ts | Economy | core | 6 | 0 | 0 |
| test/sim/combat.test.ts | Movement and combat | core | 152 | 1.7 | 0 |
| test/sim/commercialPosts.test.ts | State and replay | core | 10 | 0.2 | 0 |
| test/sim/commissionQuests.test.ts | Cards and decks | core | 4 | 0.1 | 0 |
| test/sim/commissions.test.ts | Cards and decks | core | 12 | 0.3 | 0 |
| test/sim/deals.slow.test.ts | State and replay | slow | 2 | 0.2 | 0 |
| test/sim/deals.test.ts | State and replay | core | 41 | 0.8 | 0 |
| test/sim/decks.test.ts | State and replay | core | 50 | 1.4 | 0 |
| test/sim/decks/commerce.test.ts | Cards and decks | core | 57 | 1.3 | 3 |
| test/sim/decks/commerceClosedPass.test.ts | Cards and decks | core | 9 | 0.3 | 0 |
| test/sim/decks/commerceCommissions.test.ts | Cards and decks | core | 5 | 0.4 | 0 |
| test/sim/decks/commerceDoctrines.test.ts | Cards and decks | core | 102 | 3.9 | 0 |
| test/sim/decks/commerceGoods.test.ts | Cards and decks | core | 19 | 0.2 | 0 |
| test/sim/decks/commerceNovemberReview.test.ts | Cards and decks | core | 2 | 0.7 | 0 |
| test/sim/decks/commercePairs.test.ts | Cards and decks | core | 18 | 0.4 | 0 |
| test/sim/decks/commercePurse.test.ts | Cards and decks | core | 28 | 0.3 | 0 |
| test/sim/decks/commerceRoutes.test.ts | Cards and decks | core | 11 | 0.2 | 0 |
| test/sim/decks/commerceSheet.test.ts | Cards and decks | core | 12 | 0.2 | 1 |
| test/sim/decks/commerceThemeCards.test.ts | Cards and decks | core | 16 | 0.3 | 1 |
| test/sim/decks/common.test.ts | Cards and decks | core | 14 | 0.3 | 0 |
| test/sim/decks/devotion.test.ts | Cards and decks | core | 37 | 0.6 | 1 |
| test/sim/decks/devotionConversions.test.ts | Cards and decks | core | 15 | 0.4 | 0 |
| test/sim/decks/devotionDoctrines.test.ts | Cards and decks | core | 121 | 2.7 | 2 |
| test/sim/decks/devotionEngine.test.ts | Cards and decks | core | 18 | 0.5 | 3 |
| test/sim/decks/devotionFaith.test.ts | Cards and decks | core | 12 | 0.2 | 1 |
| test/sim/decks/devotionHolySites.test.ts | Cards and decks | core | 14 | 0.5 | 1 |
| test/sim/decks/devotionReview.test.ts | Cards and decks | core | 11 | 0.4 | 0 |
| test/sim/decks/devotionRites.test.ts | Cards and decks | core | 21 | 0.3 | 0 |
| test/sim/decks/devotionRuleBreakers.test.ts | Cards and decks | core | 18 | 0.3 | 0 |
| test/sim/decks/devotionThemeCards.test.ts | Cards and decks | core | 21 | 0.2 | 0 |
| test/sim/decks/dominion.test.ts | Cards and decks | core | 18 | 0.7 | 1 |
| test/sim/decks/dominionCards.test.ts | Cards and decks | core | 5 | 0.1 | 0 |
| test/sim/decks/dominionCombat.test.ts | Cards and decks | core | 8 | 0.4 | 0 |
| test/sim/decks/dominionCommissions.test.ts | Cards and decks | core | 5 | 0.4 | 0 |
| test/sim/decks/dominionDoctrines.test.ts | Cards and decks | core | 33 | 0.9 | 2 |
| test/sim/decks/dominionDrafts.test.ts | Cards and decks | core | 9 | 0.3 | 0 |
| test/sim/decks/dominionEconomy.test.ts | Cards and decks | core | 11 | 0.3 | 0 |
| test/sim/decks/dominionLimitanei.test.ts | Cards and decks | core | 15 | 0.3 | 0 |
| test/sim/decks/dominionPillage.test.ts | Cards and decks | core | 9 | 0.4 | 0 |
| test/sim/decks/dominionRanks.test.ts | Cards and decks | core | 14 | 0.1 | 0 |
| test/sim/decks/dominionRivals.test.ts | Cards and decks | core | 5 | 0.2 | 0 |
| test/sim/decks/dominionRules.test.ts | Cards and decks | core | 3 | 0.1 | 0 |
| test/sim/decks/dominionThemeCards.test.ts | Cards and decks | core | 10 | 0.3 | 0 |
| test/sim/decks/dominionUnits.test.ts | Cards and decks | core | 13 | 1.8 | 0 |
| test/sim/decks/dominionUnrest.test.ts | Cards and decks | core | 14 | 0.4 | 1 |
| test/sim/decks/dominionWars.test.ts | Cards and decks | core | 13 | 0.4 | 0 |
| test/sim/decks/expansionist.test.ts | Cards and decks | core | 26 | 0.9 | 0 |
| test/sim/decks/expansionistCards.test.ts | Cards and decks | core | 2 | 0 | 0 |
| test/sim/decks/expansionistCharters.test.ts | Cards and decks | core | 8 | 0.2 | 1 |
| test/sim/decks/expansionistCura.test.ts | Cards and decks | core | 12 | 0.8 | 0 |
| test/sim/decks/expansionistDoctrines.test.ts | Cards and decks | core | 117 | 2.3 | 1 |
| test/sim/decks/expansionistLand.test.ts | Cards and decks | core | 7 | 0.9 | 0 |
| test/sim/decks/expansionistLevies.test.ts | Cards and decks | core | 6 | 0.3 | 0 |
| test/sim/decks/expansionistMeters.test.ts | Cards and decks | core | 8 | 0.1 | 0 |
| test/sim/decks/expansionistMilitia.test.ts | Cards and decks | core | 5 | 0.1 | 0 |
| test/sim/decks/expansionistMoments.test.ts | Cards and decks | core | 9 | 0.2 | 0 |
| test/sim/decks/expansionistPublicWorks.test.ts | Cards and decks | core | 7 | 0.1 | 1 |
| test/sim/decks/expansionistSurplus.test.ts | Cards and decks | core | 11 | 0.5 | 0 |
| test/sim/decks/expansionistThemeCards.test.ts | Cards and decks | core | 13 | 0.2 | 0 |
| test/sim/decks/expansionistThemeLand.test.ts | Cards and decks | core | 6 | 0.2 | 0 |
| test/sim/decks/expansionistWorks.test.ts | Cards and decks | core | 12 | 0.2 | 0 |
| test/sim/decks/genericAdvancedOrders.test.ts | Cards and decks | core | 5 | 1.2 | 0 |
| test/sim/decks/genericAmplifiers.test.ts | Cards and decks | core | 6 | 1.5 | 0 |
| test/sim/decks/genericBuildingModifiers.test.ts | Cards and decks | core | 4 | 1.5 | 0 |
| test/sim/decks/genericBuildingOrders.test.ts | Cards and decks | core | 3 | 0.4 | 0 |
| test/sim/decks/genericDraftGrants.test.ts | Cards and decks | core | 4 | 0.1 | 0 |
| test/sim/decks/genericOrders.test.ts | Cards and decks | core | 11 | 1.1 | 0 |
| test/sim/decks/magisterial.test.ts | Cards and decks | core | 18 | 1.1 | 0 |
| test/sim/decks/magisterialArrangements.test.ts | Cards and decks | core | 19 | 0.1 | 0 |
| test/sim/decks/magisterialBoons.test.ts | Cards and decks | core | 23 | 0.7 | 0 |
| test/sim/decks/magisterialCapstones.test.ts | Cards and decks | core | 18 | 0.3 | 1 |
| test/sim/decks/magisterialCollection.test.ts | Cards and decks | core | 11 | 0.1 | 0 |
| test/sim/decks/magisterialConstitution.test.ts | Cards and decks | core | 19 | 0.5 | 0 |
| test/sim/decks/magisterialCouncil.test.ts | Cards and decks | core | 18 | 0.6 | 0 |
| test/sim/decks/magisterialDoctrines.test.ts | Cards and decks | core | 159 | 9.7 | 0 |
| test/sim/decks/magisterialDraft.test.ts | Cards and decks | core | 10 | 0.8 | 3 |
| test/sim/decks/magisterialGenius.test.ts | Cards and decks | core | 15 | 0.3 | 0 |
| test/sim/decks/magisterialHands.test.ts | Cards and decks | core | 14 | 0.3 | 2 |
| test/sim/decks/magisterialLand.test.ts | Cards and decks | core | 19 | 0.2 | 1 |
| test/sim/decks/magisterialMagnificence.test.ts | Cards and decks | core | 19 | 0.2 | 0 |
| test/sim/decks/magisterialNovemberReview.test.ts | Cards and decks | core | 8 | 0.3 | 0 |
| test/sim/decks/magisterialPatrons.test.ts | Cards and decks | core | 20 | 0.9 | 0 |
| test/sim/decks/magisterialPull.test.ts | Cards and decks | core | 21 | 0.2 | 0 |
| test/sim/decks/magisterialSpiritWay.test.ts | Cards and decks | core | 9 | 0.2 | 0 |
| test/sim/decks/magisterialThemeCards.test.ts | Cards and decks | core | 26 | 0.4 | 0 |
| test/sim/decks/partHLevies.test.ts | Cards and decks | core | 3 | 0.1 | 0 |
| test/sim/decks/scientific.test.ts | Cards and decks | core | 30 | 1 | 3 |
| test/sim/decks/scientificArmy.test.ts | Cards and decks | core | 11 | 0.2 | 0 |
| test/sim/decks/scientificCards.test.ts | Cards and decks | core | 10 | 0.2 | 1 |
| test/sim/decks/scientificCharters.test.ts | Cards and decks | core | 20 | 0.3 | 0 |
| test/sim/decks/scientificDoctrines.test.ts | Cards and decks | core | 141 | 4.6 | 0 |
| test/sim/decks/scientificEventGrants.test.ts | Cards and decks | core | 8 | 0.2 | 0 |
| test/sim/decks/scientificGreatCities.test.ts | Cards and decks | core | 4 | 0 | 0 |
| test/sim/decks/scientificGuilds.test.ts | Cards and decks | core | 2 | 0 | 0 |
| test/sim/decks/scientificHouses.test.ts | Cards and decks | core | 15 | 0.2 | 0 |
| test/sim/decks/scientificLand.test.ts | Cards and decks | core | 19 | 0.5 | 0 |
| test/sim/decks/scientificMapRewards.test.ts | Cards and decks | core | 5 | 0 | 0 |
| test/sim/decks/scientificResearch.test.ts | Cards and decks | core | 17 | 0.4 | 0 |
| test/sim/decks/scientificReview.test.ts | Cards and decks | core | 7 | 0.1 | 0 |
| test/sim/decks/scientificRivals.test.ts | Cards and decks | core | 14 | 0.1 | 0 |
| test/sim/decks/scientificTraits.test.ts | Cards and decks | core | 21 | 0.9 | 1 |
| test/sim/decks/shared.test.ts | Cards and decks | core | 13 | 0.1 | 1 |
| test/sim/decksDS9.test.ts | State and replay | core | 7 | 0.3 | 0 |
| test/sim/difficulty.test.ts | State and replay | core | 8 | 1.9 | 0 |
| test/sim/disband.test.ts | State and replay | core | 12 | 0.4 | 0 |
| test/sim/discoveries.slow.test.ts | State and replay | slow | 4 | 5.6 | 0 |
| test/sim/discoveries.test.ts | State and replay | core | 41 | 2.1 | 0 |
| test/sim/doctrineOffer.test.ts | Cards and decks | core | 38 | 4 | 2 |
| test/sim/doctrinePriceLines.test.ts | Cards and decks | core | 7 | 6.8 | 0 |
| test/sim/empireLinesAtRest.slow.test.ts | Economy | slow | 1 | 12.6 | 0 |
| test/sim/empireLinesAtRest.test.ts | Economy | core | 2 | 0.1 | 0 |
| test/sim/empireYieldAtRest.test.ts | Economy | core | 4 | 14.4 | 0 |
| test/sim/endgame.test.ts | Progression | core | 37 | 0.9 | 0 |
| test/sim/exactYields.test.ts | Economy | core | 15 | 0.3 | 0 |
| test/sim/explore.test.ts | State and replay | core | 28 | 1.5 | 0 |
| test/sim/faithLadder.test.ts | Progression | core | 13 | 0.6 | 0 |
| test/sim/forbiddenCityChair.test.ts | Economy | core | 9 | 0.5 | 0 |
| test/sim/fortifyUntilHealed.test.ts | State and replay | core | 32 | 0.5 | 0 |
| test/sim/game.test.ts | State and replay | core | 26 | 3.8 | 0 |
| test/sim/governmentsG1.test.ts | State and replay | core | 17 | 0.4 | 0 |
| test/sim/greatPeople.test.ts | Progression | core | 86 | 6.4 | 0 |
| test/sim/greatPeopleDocSync.test.ts | Architecture and data | core | 6 | 0.1 | 0 |
| test/sim/greatPeopleRoster.test.ts | Progression | core | 7 | 0.3 | 0 |
| test/sim/greatPeopleShapes.test.ts | Progression | core | 34 | 0.2 | 0 |
| test/sim/greatPersonGrants.test.ts | Progression | core | 4 | 0.3 | 0 |
| test/sim/greatPersonOdds.test.ts | Progression | core | 9 | 1.3 | 0 |
| test/sim/gridObjective.test.ts | State and replay | core | 5 | 4.5 | 0 |
| test/sim/growingOrders.test.ts | Cards and decks | core | 17 | 0.5 | 0 |
| test/sim/guilds.test.ts | State and replay | core | 37 | 0.4 | 0 |
| test/sim/hex.test.ts | State and replay | core | 14 | 1.7 | 0 |
| test/sim/homeHealing.test.ts | State and replay | core | 10 | 0 | 0 |
| test/sim/improvementPreview.test.ts | Economy | core | 6 | 0.2 | 0 |
| test/sim/improvements.slow.test.ts | Economy | slow | 1 | 0.1 | 0 |
| test/sim/improvements.test.ts | Economy | core | 135 | 3 | 1 |
| test/sim/leaderGround.test.ts | Progression | core | 17 | 1.2 | 1 |
| test/sim/leaderUnits.test.ts | Movement and combat | core | 8 | 0.7 | 0 |
| test/sim/leaders.test.ts | Progression | core | 57 | 3.7 | 1 |
| test/sim/ledgerFold.slow.test.ts | State and replay | slow | 1 | 8.9 | 0 |
| test/sim/ledgerFold.test.ts | State and replay | core | 12 | 0.3 | 0 |
| test/sim/levies.test.ts | State and replay | core | 17 | 0.5 | 0 |
| test/sim/map.test.ts | State and replay | core | 27 | 0.2 | 0 |
| test/sim/meterCards.test.ts | Economy | core | 3 | 0.3 | 0 |
| test/sim/meters.test.ts | Economy | core | 49 | 0.7 | 0 |
| test/sim/momentsR1.test.ts | State and replay | core | 18 | 0.4 | 0 |
| test/sim/movement.test.ts | Movement and combat | core | 11 | 0.4 | 0 |
| test/sim/naval.test.ts | State and replay | core | 45 | 1.1 | 0 |
| test/sim/occasionRiders.test.ts | State and replay | core | 20 | 0.9 | 0 |
| test/sim/offers.test.ts | State and replay | core | 21 | 0.7 | 0 |
| test/sim/partHPurchases.test.ts | Economy | core | 7 | 0 | 0 |
| test/sim/pathfind.test.ts | Movement and combat | core | 64 | 1.3 | 0 |
| test/sim/patronage.test.ts | State and replay | core | 6 | 0.5 | 0 |
| test/sim/playedGameFixture.test.ts | State and replay | core | 1 | 0.2 | 0 |
| test/sim/productionCosts.test.ts | Economy | core | 15 | 0.2 | 0 |
| test/sim/prospect.test.ts | State and replay | core | 33 | 3 | 0 |
| test/sim/purchase.slow.test.ts | Economy | slow | 1 | 0.1 | 0 |
| test/sim/purchase.test.ts | Economy | core | 52 | 0.7 | 0 |
| test/sim/ranks.test.ts | State and replay | core | 43 | 2.2 | 0 |
| test/sim/readings.test.ts | Economy | core | 50 | 2.8 | 0 |
| test/sim/religion.slow.test.ts | Progression | slow | 3 | 9.5 | 0 |
| test/sim/religion.test.ts | Progression | core | 201 | 3.1 | 3 |
| test/sim/religionLedger.test.ts | Progression | core | 12 | 0.9 | 0 |
| test/sim/renown.test.ts | Progression | core | 24 | 0.1 | 0 |
| test/sim/reroll.test.ts | Cards and decks | core | 35 | 0.7 | 0 |
| test/sim/resourceBonuses.slow.test.ts | Economy | slow | 2 | 0.4 | 0 |
| test/sim/resourceBonuses.test.ts | Economy | core | 34 | 1.9 | 0 |
| test/sim/resourceCopies.test.ts | Economy | core | 56 | 1.7 | 0 |
| test/sim/resourceEffects.slow.test.ts | Economy | slow | 2 | 0.7 | 0 |
| test/sim/resourceEffects.test.ts | Economy | core | 50 | 2 | 0 |
| test/sim/ritePreview.test.ts | Progression | core | 8 | 0.3 | 0 |
| test/sim/rng.slow.test.ts | State and replay | slow | 1 | 0.2 | 0 |
| test/sim/rng.test.ts | State and replay | core | 11 | 0.5 | 0 |
| test/sim/routeTally.test.ts | Economy | core | 6 | 0.3 | 0 |
| test/sim/score.test.ts | Progression | core | 11 | 0.1 | 0 |
| test/sim/shoreAndDetour.test.ts | State and replay | core | 16 | 0.3 | 0 |
| test/sim/sites.test.ts | State and replay | core | 12 | 0.1 | 0 |
| test/sim/slateRegister.test.ts | Architecture and data | core | 15 | 1.3 | 0 |
| test/sim/sleep.test.ts | State and replay | core | 31 | 1.1 | 0 |
| test/sim/spawnRoom.slow.test.ts | State and replay | slow | 1 | 0.6 | 0 |
| test/sim/spawnRoom.test.ts | State and replay | core | 14 | 0.1 | 0 |
| test/sim/stages.test.ts | State and replay | core | 20 | 0.3 | 0 |
| test/sim/state.test.ts | State and replay | core | 34 | 1.7 | 0 |
| test/sim/statecraft.slow.test.ts | Cards and decks | slow | 2 | 0.2 | 0 |
| test/sim/statecraft.test.ts | Cards and decks | core | 171 | 3.6 | 0 |
| test/sim/statecraftDocSync.test.ts | Architecture and data | core | 7 | 0.2 | 0 |
| test/sim/statecraftDraftPass.test.ts | Cards and decks | core | 3 | 0.3 | 0 |
| test/sim/statecraftPacing.test.ts | Cards and decks | core | 1 | 0 | 0 |
| test/sim/stepSeen.test.ts | State and replay | core | 38 | 1.6 | 0 |
| test/sim/sunkProgress.test.ts | State and replay | core | 16 | 0.2 | 0 |
| test/sim/supplies.test.ts | State and replay | core | 13 | 0.3 | 0 |
| test/sim/synergyInteractions.test.ts | State and replay | core | 5 | 0 | 0 |
| test/sim/tech.slow.test.ts | Progression | slow | 4 | 5.1 | 0 |
| test/sim/tech.test.ts | Progression | core | 98 | 1.5 | 1 |
| test/sim/techDocSync.test.ts | Architecture and data | core | 3 | 0.1 | 0 |
| test/sim/techUnlocks.test.ts | Progression | core | 20 | 0.1 | 1 |
| test/sim/territory.slow.test.ts | State and replay | slow | 2 | 0.4 | 0 |
| test/sim/territory.test.ts | State and replay | core | 39 | 0.9 | 0 |
| test/sim/tilePurchaseGate.test.ts | Economy | core | 7 | 0.2 | 0 |
| test/sim/tileTakes.test.ts | State and replay | core | 8 | 0.4 | 0 |
| test/sim/trade.test.ts | Economy | core | 113 | 1.4 | 0 |
| test/sim/traderMarker.test.ts | Economy | core | 12 | 0.2 | 0 |
| test/sim/treePass.test.ts | State and replay | core | 18 | 0.5 | 1 |
| test/sim/triumphs.test.ts | Progression | core | 29 | 0.2 | 0 |
| test/sim/typedChairs.test.ts | State and replay | core | 23 | 0.1 | 0 |
| test/sim/uniqueUpkeep.test.ts | State and replay | core | 9 | 0 | 0 |
| test/sim/units.test.ts | Movement and combat | core | 57 | 0.5 | 0 |
| test/sim/unitsDocSync.test.ts | Architecture and data | core | 3 | 0 | 0 |
| test/sim/unrest.test.ts | State and replay | core | 30 | 2.2 | 0 |
| test/sim/upkeep.slow.test.ts | State and replay | slow | 1 | 1.5 | 0 |
| test/sim/upkeep.test.ts | State and replay | core | 29 | 0.6 | 1 |
| test/sim/verbs.test.ts | Architecture and data | core | 5 | 1.2 | 0 |
| test/sim/visibility.test.ts | Movement and combat | core | 45 | 1 | 0 |
| test/sim/viziersHall.test.ts | State and replay | core | 14 | 1.2 | 0 |
| test/sim/wagerCalibration.test.ts | Progression | core | 4 | 0.5 | 0 |
| test/sim/wagerMilestoneDocSync.test.ts | Architecture and data | core | 2 | 0 | 0 |
| test/sim/wagerMilestones.test.ts | Progression | core | 14 | 4.2 | 0 |
| test/sim/war.slow.test.ts | Movement and combat | slow | 2 | 0.1 | 0 |
| test/sim/war.test.ts | Movement and combat | core | 50 | 0.8 | 0 |
| test/sim/warLosses.test.ts | Movement and combat | core | 20 | 1.6 | 0 |
| test/sim/water.test.ts | State and replay | core | 37 | 0.6 | 0 |
| test/sim/whatIfCopy.test.ts | State and replay | core | 8 | 10.7 | 0 |
| test/sim/widePlayRows.test.ts | State and replay | core | 3 | 0 | 0 |
| test/sim/wonderReview.test.ts | Progression | core | 14 | 0.3 | 0 |
| test/sim/wonders.test.ts | Progression | core | 65 | 1.9 | 1 |
| test/sim/worldClock.test.ts | Progression | core | 24 | 1.1 | 0 |
| test/sim/yieldOrder.test.ts | Cards and decks | core | 9 | 0.3 | 0 |
| test/sim/yieldsDocSync.test.ts | Architecture and data | core | 11 | 0 | 0 |
| test/sim/zoc.slow.test.ts | Movement and combat | slow | 1 | 0.2 | 0 |
| test/sim/zoc.test.ts | Movement and combat | core | 23 | 1.1 | 0 |
| test/stress/stress.slow.test.ts | Stress and scaling | slow | 21 | 1.6 | 0 |
| test/ui/abacusLayout.test.ts | Interface | core | 5 | 0 | 0 |
| test/ui/advice.test.ts | Interface | core | 7 | 0.1 | 0 |
| test/ui/agePaintings.test.ts | Interface | core | 9 | 0 | 0 |
| test/ui/agePlate.test.ts | Interface | core | 22 | 0.3 | 0 |
| test/ui/arenaPage.test.ts | Interface | core | 26 | 10.1 | 0 |
| test/ui/bankFigure.test.ts | Interface | core | 5 | 0.1 | 0 |
| test/ui/beadAwardFrame.test.ts | Interface | core | 21 | 0 | 0 |
| test/ui/beadModal.test.ts | Interface | core | 36 | 0 | 0 |
| test/ui/beadsScreen.test.ts | Interface | core | 37 | 0 | 0 |
| test/ui/beliefPictures.test.ts | Interface | core | 7 | 0 | 0 |
| test/ui/bonusesTab.test.ts | Interface | core | 23 | 0.9 | 0 |
| test/ui/botBackground.test.ts | Interface | core | 15 | 2.7 | 0 |
| test/ui/botPlanPool.test.ts | Interface | core | 8 | 4.8 | 0 |
| test/ui/botPreparationScheduler.test.ts | Interface | core | 3 | 0 | 0 |
| test/ui/botWorker.slow.test.ts | Interface | slow | 1 | 67.6 | 0 |
| test/ui/botWorker.test.ts | Interface | core | 13 | 11.5 | 0 |
| test/ui/captureSheet.test.ts | Interface | core | 19 | 0.2 | 0 |
| test/ui/cardFace.test.ts | Interface | core | 26 | 0.4 | 0 |
| test/ui/cardKeywords.test.ts | Interface | core | 23 | 0.2 | 0 |
| test/ui/cardStamp.test.ts | Interface | core | 43 | 0.1 | 0 |
| test/ui/censusSheet.test.ts | Interface | core | 19 | 0.1 | 0 |
| test/ui/chairs.test.ts | Interface | core | 16 | 0 | 0 |
| test/ui/charterShelf.test.ts | Interface | core | 23 | 0.2 | 0 |
| test/ui/charterSlip.test.ts | Interface | core | 12 | 0.5 | 0 |
| test/ui/charterToast.test.ts | Interface | core | 9 | 0.1 | 0 |
| test/ui/cityBannerHover.test.ts | Interface | core | 7 | 0.5 | 0 |
| test/ui/cityBanners.test.ts | Interface | core | 75 | 1 | 0 |
| test/ui/cityCombat.test.ts | Interface | core | 9 | 0.1 | 0 |
| test/ui/cityModifiers.slow.test.ts | Interface | slow | 1 | 8.7 | 0 |
| test/ui/cityModifiers.test.ts | Interface | core | 10 | 0.1 | 0 |
| test/ui/cityPanel.test.ts | Interface | core | 29 | 0.3 | 0 |
| test/ui/cityPanelBuildList.test.ts | Interface | core | 32 | 1 | 0 |
| test/ui/cityPanelBuying.test.ts | Interface | core | 20 | 1.8 | 0 |
| test/ui/cityPanelFolds.test.ts | Interface | core | 33 | 0.2 | 0 |
| test/ui/cityPanelGlance.test.ts | Interface | core | 22 | 0.4 | 0 |
| test/ui/cityPanelRefresh.test.ts | Interface | core | 9 | 0.5 | 0 |
| test/ui/cityProjects.test.ts | Interface | core | 6 | 0 | 0 |
| test/ui/cityPurchase.test.ts | Interface | core | 9 | 0.1 | 0 |
| test/ui/cityScreen.test.ts | Interface | core | 63 | 1.1 | 0 |
| test/ui/civilianCapture.test.ts | Interface | core | 6 | 0 | 0 |
| test/ui/combatComparison.test.ts | Interface | core | 7 | 0.3 | 0 |
| test/ui/commissionRail.test.ts | Interface | core | 15 | 0.3 | 0 |
| test/ui/compendium.test.ts | Interface | core | 73 | 1.9 | 1 |
| test/ui/compendiumBuildingKinds.test.ts | Interface | core | 8 | 0.2 | 0 |
| test/ui/compendiumCharterTechs.test.ts | Interface | core | 12 | 0.2 | 3 |
| test/ui/compendiumDecks.test.ts | Interface | core | 26 | 0.2 | 0 |
| test/ui/compendiumUnitKinds.test.ts | Interface | core | 9 | 0.1 | 0 |
| test/ui/confirmCard.test.ts | Interface | core | 11 | 0 | 0 |
| test/ui/controls.test.ts | Interface | core | 76 | 0.7 | 0 |
| test/ui/councilFigures.slow.test.ts | Interface | slow | 1 | 2 | 0 |
| test/ui/councilFigures.test.ts | Interface | core | 4 | 0.5 | 0 |
| test/ui/councilTotals.test.ts | Interface | core | 4 | 0 | 0 |
| test/ui/damageNumbers.test.ts | Interface | core | 2 | 0 | 0 |
| test/ui/dealMemory.test.ts | Interface | core | 4 | 0.3 | 0 |
| test/ui/dealPanel.test.ts | Interface | core | 53 | 0.7 | 0 |
| test/ui/difficultyTier.test.ts | Interface | core | 16 | 0.9 | 0 |
| test/ui/diplomacyAudience.test.ts | Interface | core | 5 | 0 | 0 |
| test/ui/diplomacyOffers.test.ts | Interface | core | 4 | 0.2 | 0 |
| test/ui/diplomacyScreen.test.ts | Interface | core | 42 | 1.9 | 0 |
| test/ui/dispatchRegister.test.ts | Architecture and data | core | 12 | 0 | 0 |
| test/ui/displayFace.test.ts | Interface | core | 8 | 0 | 0 |
| test/ui/empireDrawer.test.ts | Interface | core | 80 | 0.7 | 0 |
| test/ui/endTurnList.test.ts | Interface | core | 28 | 0.1 | 0 |
| test/ui/endTurnPress.test.ts | Interface | core | 19 | 0.1 | 0 |
| test/ui/endingPaintings.test.ts | Interface | core | 3 | 0 | 0 |
| test/ui/faithLens.test.ts | Interface | core | 20 | 0.6 | 0 |
| test/ui/faithPlates.test.ts | Interface | core | 29 | 0.4 | 0 |
| test/ui/figures.test.ts | Interface | core | 24 | 0 | 0 |
| test/ui/firstSeat.test.ts | Interface | core | 1 | 0 | 0 |
| test/ui/followersTab.test.ts | Interface | core | 20 | 0.4 | 0 |
| test/ui/gameLoader.test.ts | Interface | core | 25 | 6.9 | 0 |
| test/ui/gameSetup.test.ts | Interface | core | 18 | 2.1 | 0 |
| test/ui/governmentBanner.test.ts | Interface | core | 19 | 0 | 0 |
| test/ui/governmentPaintings.test.ts | Interface | core | 4 | 0 | 0 |
| test/ui/greatPeople.test.ts | Interface | core | 22 | 0.2 | 0 |
| test/ui/greatPersonCeremony.test.ts | Interface | core | 17 | 0.3 | 0 |
| test/ui/greatPersonPaintings.test.ts | Interface | core | 4 | 0 | 0 |
| test/ui/guideCopy.test.ts | Interface | core | 6 | 0 | 0 |
| test/ui/guideLessons.test.ts | Interface | core | 17 | 0.1 | 0 |
| test/ui/guideModel.test.ts | Interface | core | 21 | 0.1 | 0 |
| test/ui/guideSchedule.test.ts | Interface | core | 34 | 0.1 | 0 |
| test/ui/guideStorage.test.ts | Interface | core | 23 | 0 | 0 |
| test/ui/hoverCache.test.ts | Interface | core | 18 | 0.6 | 0 |
| test/ui/improvementSites.test.ts | Interface | core | 3 | 0 | 0 |
| test/ui/inPlayMature.test.ts | Interface | core | 1 | 0.5 | 0 |
| test/ui/inPlayPieces.test.ts | Interface | core | 22 | 0.5 | 0 |
| test/ui/inPlayScreen.test.ts | Interface | core | 25 | 0 | 0 |
| test/ui/infoCard.test.ts | Interface | core | 13 | 0 | 0 |
| test/ui/keywordCardStack.test.ts | Interface | core | 44 | 0 | 0 |
| test/ui/keywordCards.test.ts | Interface | core | 36 | 0.8 | 0 |
| test/ui/keywords.test.ts | Interface | core | 34 | 1.4 | 0 |
| test/ui/landingFlow.test.ts | Interface | core | 21 | 0.2 | 0 |
| test/ui/lazyScreen.test.ts | Interface | core | 10 | 0 | 0 |
| test/ui/leaderPortraits.test.ts | Interface | core | 4 | 0 | 0 |
| test/ui/leaderScreens.test.ts | Interface | core | 26 | 0.9 | 0 |
| test/ui/ledgerScreen.test.ts | Interface | core | 67 | 1.2 | 0 |
| test/ui/levyMenu.test.ts | Interface | core | 16 | 0.3 | 0 |
| test/ui/loadingSheet.test.ts | Interface | core | 19 | 11.3 | 0 |
| test/ui/mapgenLobby.test.ts | Interface | core | 6 | 1.2 | 0 |
| test/ui/meterBreakdown.test.ts | Interface | core | 16 | 0.8 | 0 |
| test/ui/notifications.test.ts | Interface | core | 29 | 0.1 | 0 |
| test/ui/offerCard.test.ts | Interface | core | 78 | 0 | 0 |
| test/ui/offerFlow.test.ts | Interface | core | 22 | 0 | 0 |
| test/ui/openingFocus.test.ts | Interface | core | 4 | 0.1 | 0 |
| test/ui/opusClose.test.ts | Interface | core | 26 | 0 | 0 |
| test/ui/orderFace.test.ts | Interface | core | 21 | 1.2 | 0 |
| test/ui/ordersScreen.test.ts | Interface | core | 66 | 1.5 | 0 |
| test/ui/pantheonWheel.test.ts | Interface | core | 14 | 0 | 0 |
| test/ui/priceCell.test.ts | Interface | core | 23 | 0.1 | 0 |
| test/ui/problemReport.test.ts | Interface | core | 17 | 0.4 | 0 |
| test/ui/quietTable.test.ts | Interface | core | 24 | 0.2 | 0 |
| test/ui/recommendedSite.test.ts | Interface | core | 3 | 0.1 | 0 |
| test/ui/refreshGates.test.ts | Interface | core | 7 | 0.1 | 0 |
| test/ui/refusalLine.test.ts | Interface | core | 9 | 0 | 0 |
| test/ui/religionScreen.test.ts | Interface | core | 33 | 0.1 | 1 |
| test/ui/religionV2.test.ts | Interface | core | 69 | 0.5 | 0 |
| test/ui/reliquaryScreen.test.ts | Interface | core | 48 | 0.5 | 0 |
| test/ui/renewRites.test.ts | Interface | core | 12 | 0.5 | 0 |
| test/ui/renownTab.test.ts | Interface | core | 13 | 0.2 | 0 |
| test/ui/rerouteAnimation.test.ts | Interface | core | 4 | 0.6 | 0 |
| test/ui/researchProgress.test.ts | Interface | core | 9 | 0 | 0 |
| test/ui/resourceCopies.test.ts | Interface | core | 14 | 0.5 | 0 |
| test/ui/riteFeedback.test.ts | Interface | core | 10 | 0.1 | 0 |
| test/ui/ritesTab.test.ts | Interface | core | 48 | 2.5 | 0 |
| test/ui/saveCheckpoints.slow.test.ts | Interface | slow | 1 | 7.3 | 0 |
| test/ui/saveCheckpoints.test.ts | Interface | core | 20 | 10.8 | 0 |
| test/ui/saves.test.ts | Interface | core | 59 | 7.9 | 0 |
| test/ui/screenHotkeys.test.ts | Interface | core | 2 | 0 | 0 |
| test/ui/screenLifecycle.test.ts | Interface | core | 12 | 0 | 1 |
| test/ui/screenRegistry.test.ts | Interface | core | 21 | 0.1 | 1 |
| test/ui/seatNames.test.ts | Interface | core | 13 | 4.1 | 0 |
| test/ui/seatRoster.test.ts | Interface | core | 3 | 0.3 | 0 |
| test/ui/sheetMotion.test.ts | Interface | core | 5 | 0 | 0 |
| test/ui/spectatePage.test.ts | Interface | core | 10 | 0 | 0 |
| test/ui/staleDeploy.test.ts | Interface | core | 14 | 0 | 0 |
| test/ui/statecraftCards.test.ts | Interface | core | 10 | 0 | 0 |
| test/ui/statecraftReveal.test.ts | Interface | core | 13 | 0 | 0 |
| test/ui/statecraftShelf.test.ts | Interface | core | 19 | 0.3 | 0 |
| test/ui/statecraftStaging.test.ts | Interface | core | 17 | 0 | 0 |
| test/ui/techChart.test.ts | Interface | core | 56 | 0.4 | 0 |
| test/ui/techGiftHeadings.test.ts | Interface | core | 3 | 0 | 0 |
| test/ui/techHeadlines.test.ts | Interface | core | 7 | 0 | 0 |
| test/ui/techLines.test.ts | Interface | core | 15 | 0 | 0 |
| test/ui/techSplash.test.ts | Interface | core | 7 | 0 | 0 |
| test/ui/techTreeCost.test.ts | Interface | core | 13 | 0 | 0 |
| test/ui/techTreeFigures.test.ts | Interface | core | 5 | 0.7 | 0 |
| test/ui/tilePriceTags.test.ts | Interface | core | 10 | 0 | 0 |
| test/ui/tileReadout.test.ts | Interface | core | 38 | 0.3 | 0 |
| test/ui/tileTakes.test.ts | Interface | core | 2 | 0.2 | 0 |
| test/ui/timedGrants.test.ts | Interface | core | 9 | 0.1 | 0 |
| test/ui/titlePainting.test.ts | Interface | core | 24 | 0 | 0 |
| test/ui/topBar.test.ts | Interface | core | 44 | 0.2 | 0 |
| test/ui/topBarCost.test.ts | Interface | core | 14 | 0.4 | 0 |
| test/ui/topBarSeatStrip.test.ts | Interface | core | 4 | 0.6 | 0 |
| test/ui/topBarYieldChips.test.ts | Interface | core | 16 | 0.1 | 0 |
| test/ui/tradeImports.test.ts | Interface | core | 5 | 0.1 | 0 |
| test/ui/tradePanels.test.ts | Interface | core | 41 | 0.2 | 0 |
| test/ui/tradeScreen.test.ts | Interface | core | 57 | 1 | 0 |
| test/ui/tradeWalkthrough.slow.test.ts | Interface | slow | 1 | 0.4 | 0 |
| test/ui/triumphModal.test.ts | Interface | core | 22 | 0 | 0 |
| test/ui/turnBlockers.test.ts | Interface | core | 76 | 0.5 | 0 |
| test/ui/tutorial.test.ts | Interface | core | 74 | 0.2 | 0 |
| test/ui/tutorialWait.test.ts | Interface | core | 9 | 0.2 | 0 |
| test/ui/typeScale.test.ts | Interface | core | 5 | 0.1 | 0 |
| test/ui/unitPanel.test.ts | Interface | core | 48 | 0.3 | 1 |
| test/ui/unitPointer.test.ts | Interface | core | 26 | 0.5 | 0 |
| test/ui/unitTraits.test.ts | Interface | core | 9 | 0.1 | 0 |
| test/ui/upkeepPanels.test.ts | Interface | core | 25 | 0.1 | 0 |
| test/ui/victoryScreen.test.ts | Interface | core | 13 | 0.1 | 0 |
| test/ui/vocabulary.test.ts | Interface | core | 6 | 0.3 | 0 |
| test/ui/wagerSheet.test.ts | Interface | core | 4 | 0.3 | 0 |
| test/ui/wantingVoice.test.ts | Interface | core | 10 | 0.7 | 0 |
| test/ui/wonderGrants.test.ts | Interface | core | 11 | 0 | 0 |
| test/ui/wonderPaintings.test.ts | Interface | core | 4 | 0 | 1 |
| test/ui/workerAdvice.test.ts | Interface | core | 2 | 0 | 0 |
| test/ui/workerMenu.test.ts | Interface | core | 13 | 0.2 | 0 |
| test/ui/yieldMark.test.ts | Interface | core | 17 | 0 | 0 |
| test/ui/yieldPrinters.test.ts | Interface | core | 4 | 0 | 0 |
