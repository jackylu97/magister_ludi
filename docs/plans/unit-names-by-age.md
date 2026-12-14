# Unit names across five ages

**Proposal for review · 14 December 2026**

The game still uses the current names. This pass covers all 64 unit types and preserves their unlocks, upgrade links, costs and internal IDs.

I'd start with the foot archers, spear infantry and ships. A player who sees an Archer and a Bowman side by side has little reason to guess which came later. The two now have different banners. Their names should make the same distinction.

## What the player would see

Read each row from left to right. **Bold** means a proposed rename. A blank cell means the game introduces no new rank there. For example, the two chariots still arrive with The Wheel in I and upgrade directly to mounted units in III.

| Line | I · Ancient | II · Bronze Age | III · Classical | IV · Medieval | V · Renaissance |
| --- | --- | --- | --- | --- | --- |
| Infantry | Warrior | **Bronze Swordsman** | Legionary | **Man-at-Arms** | |
| Spear infantry | Spearman | **Spear Guard** | **Phalanx** | Pikeman | |
| Foot archers | Archer | **War Archer** | **Composite Archer** | Crossbowman | |
| Cavalry | War Chariot | | Horseman | Knight | |
| Mounted archers | Chariot Archer | | Horse Archer | | |
| Elephants | | | War Elephant | | |
| Siege | | | Catapult | Trebuchet | **Basilisk Cannon** |
| Gunpowder infantry | | | | **Fire Lancer** | Arquebusier |
| Automata | | | | | Leonardo's Knight |
| Light ships | **Oared Boat** | **Light Galley** | **Trireme** | Caravel | **Pinnace** |
| Heavy ships | | War Galley | Tower Ship | Carrack | **Galleon** |
| Ranged ships | | | Fire Ship | Gun Galley | **Galleass** |

### Where the names do the most work

1. **Archers.** Replace Bowman with War Archer and Composite Bowman with Composite Archer. The repeated word makes the family easy to find in the queue. The two arrows on the new War Archer banner distinguish the first upgrade without suggesting a second attack in the name.
2. **Spear infantry.** The current Phalanx and Spear Wall both describe a formation. Call the shield pair in II Spear Guard and the three close-set spears in III Phalanx. This also gives Cyrus's Sparabara a legible next step.
3. **Ships.** The current light line goes Trireme → Bireme → Galley. Save the most recognizable classical name for III. The [Hellenic Maritime Museum](https://www.hmmuseum.gr/en-us/Collections/Permanent-Exhibition/Prehistoric-Era-and-Classical-Antiquity) dates its Athenian trireme to the fifth century BCE. At V, replace Corvette, Ship of the Line and Frigate with Pinnace, Galleon and Galleass. [Historic England](https://historicengland.org.uk/images-books/publications/iha-ships-boats/heag132-ships-and-boats-prehistory-1840-iha.pdf#page=14) describes both pinnaces and galleasses in its account of sixteenth-century fleets. The [Mariners’ Museum](https://exploration.marinersmuseum.org/watercraft/galleon/) traces the galleon to early sixteenth-century designs that followed the caravel and carrack.
4. **Later infantry.** Swordsman and Longswordsman become Bronze Swordsman and Man-at-Arms. That makes the first upgrade echo Bronze Panoply and makes IV sound like a change of era. The Fire Lance becomes Fire Lancer to name the person. This line starts separately at Alchemy. There is no upgrade from Longswordsman to Arquebusier.
5. **Court inventions.** Keep Leonardo's Knight as a distinct purchase at Automata. Its winding key separates it from the ordinary Knight. Adding Cannon to Basilisk keeps a little mystery while making its role clear in a list of purchases.

## Leader units

Let unique names carry the leader's personality, even when their historical dates diverge from the rest of the age. Drop the opening “The” in roster labels. Keep natural articles in sentences.

| Age band | Leader | Current label | Recommendation |
| --- | --- | --- | --- |
| II | Alexander the Great | Hypaspist | Keep |
| II | Cleopatra | The Alexandrian Galley | Alexandrian Galley |
| II | Cyrus the Great | Sparabara | Keep |
| II | Ibn Battuta | The Rihla Caravan | Rihla Caravan |
| II | Nezahualcoyotl | The Eagle Warrior | Eagle Warrior |
| II | Pachacuti | Slinger | Keep |
| II | Qin Shi Huang | Qin Crossbowman | **Qin Marksman** |
| III | Genghis Khan | Keshig | Keep |
| III | Harun al-Rashid | Camel Archer | Keep |
| III | Jayavarman VII | Ballista Elephant | Keep |
| III | Justinian | Cataphract | Keep |
| III | Mansa Musa | The Mandekalu | **Mandekalu Cavalry** |
| IV | Joan of Arc | The Gendarme | Gendarme |
| IV | Lorenzo de' Medici | Condottiere | Keep |
| IV | Mehmed the Conqueror | Janissary | Keep |
| IV | Sejong the Great | Hwacha | Keep |

**Qin is the clearest fix.** Qin Crossbowman → Composite Bowman → Crossbowman reads as a downgrade followed by a return to the original unit. Qin Marksman → Composite Archer → Crossbowman preserves the exact same upgrades. Keep the distinctive equipment visible on the miniature. Mansa's unit gets “Cavalry” because its new parasol identifies the leader more readily than the role.

## Other units

Keep the following twelve labels. Players use these names to find a task or a particular grant. Repeated renames would make a long-lived Worker or Settler harder to recognize.

| Group | Names and first technology or design band |
| --- | --- |
| Exploration and settlement | Scout, Worker and Settler at Agriculture (I) |
| Trade | Trader at Currency (II) |
| Religion | Prophet at The High Temple (II), Apostle at Theology (III), Inquisitor at The Holy Office (IV) |
| Recruitment | Great Person across ages, with the individual's own name in context |
| Special grants and purchases | Conscript (II), Numidian Cavalry (III), Knights Templar and Company Guard (IV) |

## Implementation notes

The [technology tree](../../data/techs.json) supplies standard unlock ages. For rows outside that tree the [roster](../../data/units.json) and [age calculation](../../src/sim/leaderData.ts) give a design band from the unit's cost column. Actual access still depends on the leader, card or recruitment rules. The five period names here guide the vocabulary. The game's age titles stay as they are.

If adopted, update display names by unit ID in a single pass. Phalanx and Trireme both move to different rows, so a global text replacement would mislabel existing references. Check the upgrade previews, technology cards, leader descriptions, Order text, city queues and generated roster together. Leave saves, model keys and banner mappings alone.
