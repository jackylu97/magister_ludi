# Synergy pass, part C: five deck pairs (2026-11-25)

This is a design review. It changes no data, no code and no test. No test and no game was run for it.

The request is in `docs/flags.md`, last section. This part covers five pairs:

- Commerce + Scientific
- Commerce + Magisterial
- Devotion + Scientific
- Devotion + Magisterial
- Scientific + Magisterial

**Sources.** The live rows in `data/decks/*.json` (rows with `retired: true` left out), `data/religion.json`, `data/leaders.json`, `docs/decks/deck-design.md`, the card-design skill, and `docs/plans/card-changes-for-astra-2026-11-24.md` (called "the Astra list" below).

**Method.** Synergy comes from a quantity or a moment that cards in both decks raise and read. No card names another card or a deck. A change to what an existing card reads or pays comes before a new card. Each new card and each new effect shape is marked.

**Words used here.**
- A card **raises** a quantity when it makes more of it. A card **reads** a quantity when its pay grows with it.
- A **moment** is an event the game announces, such as a technology completed.
- "Tier" is the card's band in the data (Tier 0 to Tier IV).

---

## Summary

### The five ratings

| Pair | Rating | The short reason |
|---|---|---|
| Commerce + Scientific | Some | Gold buys buildings, and Scientific pays for each building gained. Domestic routes feed the big towns that Scientific reads. But no Commerce card reads a technology, and no Scientific card reads a route, a luxury or gold. |
| Commerce + Magisterial | Strong | Gold buys rerolls, wonders and great-person drafts. Magisterial pays for each of the three. The link is thin before Tier II. |
| Devotion + Scientific | Some | Seven shared cards, the most of any pair. Nearly all of them say "a faith building gives science". The pair shares buildings but shares no moment. |
| Devotion + Magisterial | Strong | A reroll costs faith. A holy site is a great-person work in the data. Both decks read spare authority. Faith buys wonders and great people at Tier III. |
| Scientific + Magisterial | Strong | Charters are Orders, scholars are great people, and Academies are great-person works. Magisterial reads all three. |

### The three strongest suggestions

| # | Pair | Card | Today | Proposed | Why |
|---|---|---|---|---|---|
| 1 | Devotion + Scientific | The Monastery Libraries (shared, Tier I, common) | "Libraries give +2 faith. Temples give +2 science." | "Towns with a Shrine may buy science buildings with faith. Temples give +2 science." | Faith then buys Libraries and Universities. Each one bought pays the Scientific cards that read a building gained. One of them, The Dedications, pays culture equal to the building's full production cost. This is a combo of the size the user asked for. |
| 2 | Scientific + Magisterial | The House of Wisdom (shared, Tier III, uncommon) | "Towns working an Academy build wonders 30% faster." | "Completing an empire building counts as completing a wonder for your cards." | Scientific builds many empire buildings. Magisterial has six cards that pay when a wonder is completed. Today the two never meet. |
| 3 | Devotion + Magisterial | The Keepers of Wonders (Magisterial, Tier I, common) | "Each wonder you hold gives +2 happiness, and +1 food, production, science, culture and faith in its town." | "Each wonder you hold gives +2 happiness and +1 authority." | The user likes religion built on authority, and said Devotion needs pay-offs, not supply. This puts the supply in the partner deck. Wonders then feed the four Devotion cards that read spare authority. |

---

## 1. Commerce + Scientific

**Leader:** Cleopatra. Her trade routes pay +2 science, and foreign routes +2 more. Each active deal gives her capital +4 gold and +2 culture for each age reached.

### 1.1 What each deck raises and reads

| | Commerce | Scientific |
|---|---|---|
| **Quantities it raises** | Gold each turn, the treasury, gold spent. Buildings bought. Luxuries held (different kinds and copies). Trade routes, trading posts, empires traded with. Gold buildings. Customs houses and great merchants. | Technologies known, the lead in technologies, charters held. Science buildings and empire buildings. Great scholars and Academies. Citizens in one large town. Spare happiness. |
| **Quantities it reads** | All of the above, plus citizens in the capital, coastal towns and water hexes. | All of the above, plus production in the capital. |
| **Moments it makes** | A purchase with gold. A hex bought. A building bought. A trading post set up. | A technology completed. A building finished. An age entered. A great scholar gained. A town growing past a size. |
| **Moments it reads** | A purchase with gold. | A technology completed, a building finished, an age entered, a scholar gained, a kill. |

### 1.2 Interactions today

| From | To | How it works |
|---|---|---|
| Commerce buys a building with gold. | The Apprentices (Scientific, Tier 0: finishing a building grants science equal to a fifth of its production cost) and The Dedications (Scientific, Tier I: finishing a science building or an empire building grants culture equal to its production cost). | A bought building is realised by the same routine as a built one, so these two pay. The player cannot tell this from the word "finishing". See 1.3 A. |
| The same purchase. | Civic Receipts (Commerce, Tier I: buying a building grants culture equal to 25% of the gold paid), The Endowment (Commerce, Tier III: the same for science) and The Strongbox (Commerce, Tier I: gains +1 science and +1 culture each time you buy with gold, up to +15). | One purchase pays up to five cards across both decks. |
| Domestic routes carry food. Provisioning Contracts (Commerce, Tier I: domestic routes grant their destination +3 food and +3 production) and The Home Market (Commerce, Tier II: towns that receive two domestic routes gain +30% food and production). | The Astronomical Diaries (Scientific, Tier I: gains +1 science and +1 culture in the capital each time a town grows past eight citizens), The Round City (Scientific, Tier II: +1% production and culture for each citizen in the capital) and The Queen of Cities (Scientific, Tier III: towns of 15 or more citizens produce 50% more food and production). | Routes feed the large town that Scientific reads. Nobody planned this link, and it is the best one in the pair. |
| The Printers' Charter (Scientific, Tier II: opens Printing, which gives +1 trade route and the Aldine Press). | Every Commerce route card. | One more route. |
| Commerce charters: The Planters' Charter (Tier I: unlocks the Plantation House) and Numidian Cavalry (Tier II: unlocks a Horseman that gains strength for each luxury). | The Archivists' Charter (Scientific, Tier II: the Great Archive gives +5 science for each charter you hold) and The Great Catalogue (Scientific, Tier IV: +10% production toward the Magnum Opus for each charter). | The Astra list rules that a charter count reads every charter the seat holds. |
| The Royal Patents (shared, Tier III: researching a technology grants 100 gold for each age you have reached). | Every card that reads gold spent or the treasury. | The one card where a technology pays gold. It arrives late. |
| Merchant Princes (Commerce, Tier III: you may buy great-person drafts with gold). | The Roll of Scholars (Scientific, Tier II: +4% production and culture for each great scholar gained, at most +28%) and The Doctorate (Scientific, Tier III: gaining a great scholar grants culture equal to eight turns of your culture). | Gold buys scholars. |
| Shared hex cards: The Exchange of Discoveries (Tier I: mines and quarries on a resource gain +2 science) and The Merchant Navigators (Tier II: a town's fishing boats gain +2 science for its Lighthouse and +2 for its Harbour). | Nothing. | Both are plain hex bonuses. Neither raises or reads a quantity the other deck uses. |

**Rating: some.** The purchase link and the large-town link are real. Three things are missing:
- No Commerce card reads a technology, a charter, a scholar or an Academy.
- No Scientific card reads a route, a luxury, a trading post or gold.
- Two of the three shared cards are hex bonuses that feed nothing.

**Cards that work against the pair.**
- The Alfonsine Tables (Scientific, Tier II, rare: on draft, complete the technology you are researching, then −30% gold for fifteen turns) costs a Commerce seat much more than it costs any other seat.
- A Court of Merchants (Commerce, Tier III, rare: +50% renown, but great-person offers contain only great merchants) stops every Scientific card that reads a scholar gained.

Neither needs a change. The player sees the cost before the pick.

### 1.3 Areas where the two decks could interact

**A. One moment: a building gained, built or bought.**

The user ruled in October that cards read "a unit gained" from any source. Buildings should read the same way. The game already pays these cards on a purchase, so this is mostly a change of words.

| Card | Today | Proposed |
|---|---|---|
| The Apprentices (Scientific, Tier 0, common) | "Finishing a building grants science equal to a fifth of its production cost. Wonders do not count." | "Gaining a building grants science equal to a fifth of its production cost. Wonders do not count." |
| The Dedications (Scientific, Tier I, uncommon) | "Finishing a science building or an empire building grants culture equal to its production cost." | "Gaining a science building or an empire building grants culture equal to its production cost." |

Check in the build: that both cards pay on a building bought with gold and with faith. Shape: existing.

**B. A technology completed pays gold early.**

| Card | Today | Proposed |
|---|---|---|
| The Royal Patents (shared, uncommon) | Tier III: "Researching a technology grants 100 gold for each age you have reached." | Tier II, same text. |

At Tier II the gold arrives while the purchase cards are still dealt: Names in Stone (Commerce, Tier II: +1% science and culture for every 200 gold spent buying, at most +30%) and The Strongbox (described above). A technology then pays gold, the gold buys a Library, and the Library pays The Apprentices and The Dedications. Shape: a tier move.

**C. The lead in technologies pays on foreign routes.**

Scientific raises the lead: The Secret Arts (Scientific, Tier I: each town gains +1 production for each technology you know that no empire you have met knows, at most +5) already reads it. Commerce owns routes. History: a state that sells what only it can make (Venetian glass, Chinese silk).

| Card | Today | Proposed |
|---|---|---|
| The Exchange of Discoveries (shared, Tier I, uncommon) | "Mines and quarries on a resource gain +2 science." | "Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows." |

Shape: the count `techLead` exists, and so does pay on a route by a count. Check that the two combine. It takes no cap, by the user's rule.

**D. Routes and citizens in one town.**

| Card | Today | Proposed |
|---|---|---|
| The Merchant Navigators (shared, Tier II, common) | "A town's fishing boats gain +2 science for its Lighthouse and +2 science for its Harbour." | "Your trade routes pay their origin +1 science for every four citizens of the origin." |

Today's text needs fishing boats and one of two buildings. That is two narrow facts in one condition. The new text reads what both decks raise: routes (Commerce) and a large town (Scientific). Shape: The Grain Barges (Commerce, Tier IV: domestic routes pay their destination +1 food and +1 production for every three citizens of their origin) reads the same count. Check that the pay can go to the origin.

### 1.4 A theme to unify the pair

**The patrons of the port: Ptolemaic Alexandria.** Trade makes the gold. The gold buys the schools. The ships feed the great city. What the city alone knows is sold abroad.

| Part of the theme | Cards that carry it |
|---|---|
| Gold buys the schools | The Apprentices and The Dedications (both in 1.3 A), Civic Receipts, The Endowment |
| The ships feed the great city | Provisioning Contracts, The Home Market, The Astronomical Diaries, The Queen of Cities, The Merchant Navigators as proposed |
| Knowledge sold abroad | The Secret Arts, The Exchange of Discoveries as proposed, The Royal Patents at Tier II |

---

## 2. Commerce + Magisterial

**Leaders.**
- Lorenzo de' Medici: +1 renown each turn for every eight gold earned after costs. A city builds wonders 10% faster for each gold building in it.
- Zheng He: ships gain +2 movement and +1 sight. Routes that begin or end at a coastal city pay +2 gold and +1 culture.

### 2.1 What each deck raises and reads

| | Commerce | Magisterial |
|---|---|---|
| **Quantities it raises** | Gold each turn, the treasury, gold spent. Buildings bought. Luxuries. Routes, posts, empires traded with. Gold buildings. Customs houses and great merchants. | Orders held and seated. Rerolls and free hands. Wonders held. Great people gained, their acts and their works. Doctrines held. Chairs. Culture. A little authority. |
| **Quantities it reads** | The same, plus citizens in the capital. | Orders held, seated, unseated and by chair type. Wonders, great people, works, Doctrines, culture buildings, spare authority. |
| **Moments it makes** | A purchase with gold. | A card drafted, a hand rerolled, an Order seated. A wonder completed. A great person gained, and a great person's act. |
| **Moments it reads** | A purchase with gold. | All of its own moments. |

### 2.2 Interactions today

| From | To | How it works |
|---|---|---|
| The Brokers' Redraw (shared, Tier II, rare: you may reroll an Order hand with gold). | The Revised Edition (Magisterial, Tier II: each reroll while seated adds +2 culture and +2 gold). | Gold buys rerolls, and each reroll grows a card. |
| The Gilded Scaffold (Commerce, Tier III, rare: you may buy world wonders with gold). | The Unveiling (Magisterial, Tier I: completing a wonder deals a free Order hand), The Golden Age (Magisterial, Tier II: completing a wonder gives +25% production and culture for ten turns), The Ceremonial Guard (Tier I: a wonder grants two units), The Seven Sights (Tier II: +5% culture and science for each wonder, at most +30%), The Workshop at Olympia (Tier I: +3 renown a turn for each wonder), The Encyclopedia (Tier I: gains +1 science and +1 culture each time you gain an Order, complete a wonder or gain a great person). | Gold becomes wonders, and six cards pay for each wonder. |
| Merchant Princes (Commerce, Tier III, rare: buy great-person drafts with gold), The Merchant Consuls (Commerce, Tier II: on draft, choose a great merchant) and Commission: The Trade Mission (Commerce, Tier I: trade with two empires for a great merchant). | The Overseers of Works (Magisterial, Tier I: each great person gained gives the capital 100 production for each age reached), The Honoured Dead (Tier II: gains +5 science and +5 production in the capital for each great person gained), The Hall of Heroes (Tier II: +2 strength for each family gained) and The Last Commission (Tier IV: spending a great person adds 150 production to the Magnum Opus for each age). | Gold becomes great people, and each one pays production. This is a broken combo already, and a good one. |
| The Company of the Staple (Commerce, Tier III: great merchants may act twice). | The Symposium (Magisterial, Tier II: each act of a great person deals a free Order hand), The Panegyric (Tier I: each act gives a free reroll), Letters Patent (Tier II: acts pay double). | Each extra act is one more hand and one more reroll. |
| Customs-house cards: The Customs Houses (Commerce, Tier II: +8 science and +8 culture on each), The Weigh House (Tier II: +3 gold and +3 production for each improved resource beside one), The Bonded Warehouses (Tier II: hexes on or beside one gain +2 production and +2 gold). | The Divine Proportion (Magisterial, Tier III: the bonuses your cards give great-person works are doubled), The Quarter of Masters (Tier II: a work beside another work gives +4 culture and +4 production), The Masters' Domain (Tier III: worked works give +6 food and +6 production). | A customs house is a work, so all the works cards stack on it. |
| The Nest Egg (Commerce, Tier 0: the capital gains +1 culture for every 4 gold made each turn) and Civic Receipts (described in 1.2). | The draft itself, and The Accessions Register (Magisterial, Tier II: each card drafted gives the capital production equal to half the culture its hand cost). | Gold becomes culture, culture becomes drafts, and drafts become production. |
| Capital cards in both decks: Market Day (Commerce, Tier 0: +1 gold for each citizen in the capital), The Palace Stores (Tier 0: +2 production and +2 culture for each different luxury), The Twelve Tables (Magisterial, Tier 0: +2 production and +2 culture for each Order held), The Anteroom (Tier I: +3 culture for each unseated Order). | The League of Cities (shared, Tier II, rare: cards that pay your capital also pay your second-largest town). | Both decks hold many capital cards, so the doubler has a large category to double. |
| The Art Dealers (shared, Tier I: +3 gold for each seated card), The Patrons' Ledger (shared, Tier II: buying a building grants renown equal to 10% of the gold paid), The Patrons' Quarter (shared, Tier II: works gain +2 production and +2 culture for each gold building in their town). | Both decks. | Three working signposts. |

**Rating: strong.** Gold reaches all three things Magisterial does: drafting, wonders and great people.

**Gaps.**
- Before Tier II the only link is The Art Dealers.
- Luxuries, routes and trading posts are read by no Magisterial card.
- A reroll bought with gold may not count as "buying something with gold".

**A card that works against the pair.** A Court of Merchants (described in 1.2) narrows every offer to merchants. That lowers The Hall of Heroes, which counts families. It does not hurt the cards that count great people of any family.

### 2.3 Areas where the two decks could interact

**A. A reroll bought with gold is a purchase.**

No card text changes. One rule changes: gold paid through The Brokers' Redraw counts as gold spent on a purchase. Then every card that reads a gold purchase pays on a reroll:
- The Strongbox (gains each time you buy with gold);
- Names in Stone (reads gold spent buying);
- The Double Entry (Commerce, Tier III, rare: cards that pay when you buy something pay twice);
- The Votive Accounts (shared with Devotion, Tier I: gains each time you buy with gold or faith, or start a rite).

A reroll paid in faith already counts as faith spent (`Player.faithSpent` lists it). Gold should work the same way. Shape: small extension. Check first whether the gold reroll already raises `goldSpent`.

**B. Any purchase pays renown.**

| Card | Today | Proposed |
|---|---|---|
| The Patrons' Ledger (shared, Tier II, uncommon) | "Buying a building grants renown equal to 10% of the gold paid." | "Buying anything with gold grants renown equal to 10% of the gold paid." |

Units, hexes, rerolls and bought wonders then all pay renown. The Gilded Scaffold becomes a second engine: a wonder bought for 2,000 gold pays 200 renown, and the next great person pays the Magisterial cards. Shape: the `purchase` moment exists. Check that a share of the gold paid can go to renown for any item kind.

**C. Routes to a town that holds a wonder (the Grand Tour).**

**New card**, shared, Tier II, uncommon, Civic: "Trade routes to or from a town holding a wonder gain +3 gold and +3 culture."

It is Pilgrim Markets (shared by Commerce and Devotion, Tier II: routes to or from a town with a Holy Site gain +3 gold and +3 faith) with a wonder in place of the holy site. It gives Magisterial's wonders a reader in Commerce's main theme. Shape: existing, if the route scope can test "holds a wonder". If it cannot, that test is a small extension.

**D. An earlier bridge from gold to wonders.**

The Gilded Scaffold was ruled in the Astra list (the penalty was removed). I do not propose to change its text. One option is to move it from Tier III to Tier II. I do not recommend that before the playtest: The Golden Age and The Unveiling would then fire from Tier II on gold alone. Record it as a lever for after the playtest.

### 2.4 Theme

The pair is strong, so it needs no new theme. The one it has is **Medici patronage**: gold buys artists, buildings and offices. Suggestions A and B extend it to every purchase.

---

## 3. Devotion + Scientific

**Leaders.**
- Harun al-Rashid: faith buildings and science buildings give +1 science and +1 faith each. Completing a technology grants faith equal to a fifth of its cost.
- Al-Ma'mun: +1 science for every five faith made each turn. +2 food for each faith or science building in a city.

### 3.1 What each deck raises and reads

| | Devotion | Scientific |
|---|---|---|
| **Quantities it raises** | Faith each turn, faith spent. Buildings bought with faith. Rites started and towns keeping a rite. Devout towns, and towns in the world that follow the religion. Faith buildings. Holy sites. Gods and beliefs held. Happiness. | Technologies, the lead, charters. Science buildings and empire buildings. Scholars and Academies. Citizens in one large town. Spare happiness. |
| **Quantities it reads** | All of the above, plus spare authority and citizens in a town keeping a rite. | All of the above. |
| **Moments it makes** | A rite started. Faith spent. A building bought with faith. A foreign town converted. A unit lost. | A technology completed. A building finished. An age entered. A scholar gained. A town growing past a size. |
| **Moments it reads** | All of its own. | All of its own, plus a kill. |

### 3.2 Interactions today

| From | To | How it works |
|---|---|---|
| Faith buildings. | Seven cards pay science on them: The Monastery Libraries (shared, Tier I: Libraries +2 faith, Temples +2 science), The Sky Watchers (Scientific, Tier I: Shrines +1 faith and +2 science), The Cloister (shared, Tier II, rare: Temple towns gain science equal to 30% of their faith), The Schoolmen's Charter (shared, Tier II: the Cathedral School gives +2 science for each faith building, doubled during a rite), The Cathedral Works (Devotion, Tier III: Cathedrals +8 science), the Doctrine The Pythagorean Brotherhood (Scientific: +2 science in every city, doubled with a Shrine), and the belief The Scriptoria (+1 science for each faith building in a town that follows). | Deep, but it is one idea said seven times. |
| Rites that pay by the citizen: the Night Watch from The Observers' Charter (shared, Tier I: a rite, +1 science for each citizen for ten turns), The Fast (Devotion, Tier I: a rite, the town does not grow and gains science and culture equal to its population), The Naming Feasts (Devotion, Tier III: towns keeping a rite gain +1 food for each citizen), The Psalter (Devotion, Tier III: each rite started grants science and culture equal to five times the town's population). | Scientific's large-town cards: The Round City, The Queen of Cities and The Astronomical Diaries (all described in 1.2), and The Reading Rooms (Scientific, Tier I: Library towns gain +1 happiness for every five citizens). | Both decks want one very large town. A rite in a town of 20 citizens is worth four rites in towns of five. |
| Devotion's happiness: The Temple Storehouses (Tier I: Temples +2 food and +2 happiness), The Deaconries (Tier II: devout towns +1 happiness for every four citizens), The Poor Tables (Tier IV: +1 happiness for every 20 faith made). | The Garden of Epicurus (Scientific, Tier III, rare: the bonus from spare happiness has no upper limit). | Devotion makes more happiness than any deck in this review, and Scientific holds the card that removes the limit. A strong link that nobody planned. |
| Devotion's seven charters, such as The Megaliths (Tier 0: unlocks the stone circle), The Chantries (Tier I: unlocks the Chapel) and The Cliff Monasteries (Tier II: unlocks an improvement with +3 faith and +3 science). | The Great Archive (+5 science for each charter held), The Great Catalogue (+10% toward the Magnum Opus for each charter) and The Alchemists' Charter (Scientific, Tier III: the warrior line gains +1 strength for each charter). The Charter Rolls (Scientific, Tier I: your drafts contain an additional charter) finds them. | A seat of this pair can hold more than twenty charters. |
| The Priest-Astronomers (shared, Tier I: the capital gains +2 science and +2 faith for each town keeping a rite). | Both decks. | It reads rites and pays both currencies. |
| The Monastic University (shared, Tier III, rare: a Holy Site and an academy beside each other each gain +5 science and +3 faith). | Both decks. | It needs two works side by side. Few games will place them so. |
| Faith buys buildings: The Gifts of the Faithful (Devotion, Tier I: Shrine towns may buy culture and faith buildings with faith) and the belief The Alms Box (a town that follows may buy food and production buildings with faith). | The Apprentices (science equal to a fifth of the cost of each building). | Faith cannot buy a science building. `deck-design.md` names "faith that buys science buildings" as the first thing Devotion gives Scientific. It does not exist. |
| A holy site is a great-person work in the data. | The Hanlin Academy (shared by Scientific and Magisterial, Tier II: +20% renown toward scholars, and great-person works give +2 science). | A small link. |

**Rating: some.** There is a lot of text, but little to build:
- The shared cards are flat pay on buildings. They scale with towns, not with what the player does.
- A technology completed pays faith only through one leader.
- Faith spent reaches nothing in Scientific.
- The best links (rites in a large town, happiness with no limit) come from no shared card.

**Cards that work against the pair.**
- The Fast stops growth for ten turns, and The Astronomical Diaries pays on growth.
- The Free Cities (Scientific, Tier I: at most five towns, buildings and wonders 20% faster) meets Commission: The State Church (Devotion, Tier II: hold six towns, all devout). The seat picks one.

Both are real choices. Neither needs a change.

### 3.3 Areas where the two decks could interact

**A. Faith buys the schools.** (Top suggestion 1.)

| Card | Today | Proposed |
|---|---|---|
| The Monastery Libraries (shared, Tier I, common) | "Libraries give +2 faith. Temples give +2 science." | "Towns with a Shrine may buy science buildings with faith. Temples give +2 science." |

What one University bought with faith then pays in a seat that holds the cards:

| Card | What it pays on that purchase |
|---|---|
| The Dedications (Scientific, Tier I) | Culture equal to the University's production cost |
| The Apprentices (Scientific, Tier 0) | Science equal to a fifth of the cost |
| The Pilgrim Staff (Devotion, Tier I: spending faith grants culture equal to a fourth of it) | Culture |
| The Fabric Fund (Devotion, Tier III: buying a building with faith grants its town production equal to a quarter of the faith paid) | Production |
| The Offered Stones (Devotion, Tier III: +4 culture for each building bought with faith) | +4 culture each turn |
| The Book of Life (Devotion, Tier II: +1% science and culture for every 150 faith spent, at most +30%) | Progress |
| The Royal Tutors (Scientific, Tier I: +2 scholar renown each turn for each science building) | +2 renown each turn |

The culture pays for drafts, and The Charter Rolls puts a charter in each one. This is the Nalanda model: the monastery pays for the school.

Shape: existing. The Gifts of the Faithful uses the same unlock with other building categories. It makes two effects on one card, as today's text does. The Libraries' +2 faith is lost. The Sky Watchers and both leaders still supply faith.

Note: the Astra list retires The Sacred Bequests (Devotion, Tier III: spending faith grants science equal to a fourth of it) by default. This suggestion does not bring it back. It reaches science through buildings.

**B. A holy site that teaches.**

| Card | Today | Proposed |
|---|---|---|
| The Monastic University (shared, Tier III, rare) | "A Holy Site and an academy standing beside each other each gain +5 science and +3 faith." | "Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites." |

Cards that then reach holy sites:
- The Nizamiyya (Scientific, Tier III: Academies yield 50% more);
- The Latin Quarter (Scientific, Tier II: hexes on or beside an Academy gain +2 science and +1 culture);
- The Old Academy (Scientific, Tier II: Academies gain +3 food and +3 production);
- The Strategikon (Scientific, Tier II: units gain +4 strength within two hexes of an Academy);
- Commission: The Lynx-Eyed Academy (Scientific, Tier III: hold three Academies for a scholar and +5 science and +5 culture on each).

Cards that then reach Academies:
- Temple Estates (Devotion, Tier II: a holy site gains +2 food and +2 production for each improved hex beside it);
- The Old Holy Places (Devotion, Tier II: holy sites gain +1 faith and +1 culture for every ten turns they have stood);
- The Pilgrim Towns (Devotion, Tier III: holy sites gain +1 production and +1 culture for each town in the world that follows your religion).

The supply card is The Anchorites (Devotion, Tier II: prophets raise a further holy site for one charge instead of two). Cheap holy sites become cheap Academies for the cards. That is a broken combo by design.

Shape: **small extension.** The Spirit Way (Magisterial, Tier II: your wonders count as great-person works) is the model. Decide whether the two hex doublers stack: the Doctrines The Pandidakterion (Scientific: hexes with an Academy have double yields) and The Two Sanctuaries (Devotion: hexes with a holy site have double yields). The simple reading is that a hex is doubled once.

**C. A technology completed pays faith.**

| Card | Today | Proposed |
|---|---|---|
| The Sky Watchers (Scientific, Tier I, common) | "Shrines give +1 faith and +2 science." | "Completing a technology grants faith equal to a tenth of its cost." |

Reasons:
- The pair gains a shared moment. Today only Harun al-Rashid has it, at a fifth.
- Scientific gains a faith source that grows with what it does. Faith pays for rites, and in every seat it pays for rerolls.
- Shrine science stays on The Monastery Libraries as proposed and on The Pythagorean Brotherhood.

Shape: existing (the `tech` moment, with pay as a share of the cost; The Scholars' Fame, Scientific, Tier I, pays scholar renown the same way). This card belongs to Scientific alone, so all five Scientific pairs see the change.

**D. Rites in the large town.** No card change. This link already works (3.2, second row). Use it in the example councils when the decks are next documented.

### 3.4 A theme to unify the pair

**The monastery school: Nalanda, al-Qarawiyyin, the Irish monasteries.** The faith pays for the school, the holy place is the school, and the great town keeps the rite.

| Part of the theme | Cards that carry it |
|---|---|
| Faith pays for the school | The Monastery Libraries as proposed, The Dedications, The Apprentices, The Fabric Fund |
| The holy place is the school | The Monastic University as proposed, The Anchorites, The Nizamiyya, Temple Estates |
| The great town keeps the rite | The Observers' Charter, The Fast, The Psalter, The Round City, The Queen of Cities |
| Study pays the temple | The Sky Watchers as proposed, The Priest-Astronomers |

---

## 4. Devotion + Magisterial

**Leaders.**
- Justinian: completing a wonder grants faith equal to its production cost. Each Holy Site gives +5 production, and each one worked gives +2 happiness.
- Akhenaten: cities with a holy site make wonders 20% faster. Farms on fresh water gain +1 faith.
- Hildegard of Bingen: cities keeping a rite pay +20% culture. +2 culture and +2 production for each faith building in a city.

### 4.1 What each deck raises and reads

| | Devotion | Magisterial |
|---|---|---|
| **Quantities it raises** | Faith each turn, faith spent. Buildings bought with faith. Rites. Devout towns and towns that follow. Faith buildings. Holy sites. Beliefs. Happiness. | Orders held and seated. Rerolls and free hands. Wonders. Great people, acts and works. Doctrines. Chairs. Culture. A little authority. |
| **Quantities it reads** | The same, plus **spare authority**. | Orders, wonders, great people, works, culture buildings, and **spare authority**. |
| **Moments it makes** | A rite started. Faith spent. A foreign town converted. | A card drafted, a hand rerolled. A wonder completed. A great person gained, and an act. |
| **Moments it reads** | All of its own. | All of its own. |

### 4.2 Interactions today

| From | To | How it works |
|---|---|---|
| A reroll of an Order hand costs faith (35 at the base, in `data/religion.json`). | The Second Reading (Magisterial, Tier 0: the first reroll of each hand is free) and The Revised Edition (Magisterial, Tier II: each reroll adds +2 culture and +2 gold, and rerolls cost 50% less faith). | Devotion's currency pays for Magisterial's main action. This is the base rule, and no card says it. |
| The same reroll counts as faith spent. | The Pilgrim Staff (Devotion, Tier I: spending faith grants culture equal to a fourth of it), The Book of Life (Devotion, Tier II: +1% science and culture for every 150 faith spent, at most +30%) and the Doctrine The Saint Peter's Indulgence (Devotion: +1% toward the Magnum Opus for every 150 faith spent). | A reroll gives a quarter of its price back as culture, and culture pays for the next draft. |
| A holy site is a great-person work in the data. The Anchorites (Devotion, Tier II: a further holy site costs one charge instead of two) makes more of them. | The Laureate (Magisterial, Tier I: towns working a work gain +5 culture and +3 science), The Landmark Bounds (Tier I: laying a work claims every unowned hex beside it), The Quarter of Masters (Tier II: a work beside another work gives +4 culture and +4 production), Commission: The Patron's Gallery (Tier II: hold three works for a free great-person draft and 200 culture), The Masters' Domain (Tier III: worked works give +6 food and +6 production), The Processional Way (Tier IV: hexes beside two works give +10 culture and +10 science). | Prophets lay works faster than any great-person family. No card text tells the player that a holy site is a work. |
| The Divine Proportion (Magisterial, Tier III, rare: the bonuses your cards give great-person works are doubled). | Temple Estates, The Old Holy Places and The Pilgrim Towns (all described in 3.3 B). | The doubler reaches Devotion's holy-site cards. |
| The Nomarchs (Magisterial, Tier I: +2 authority, and the capital gains +1 culture for each point of spare authority). | The Patriarchate (Devotion, Tier II: the holy city gains +2 production and +2 science for each point of spare authority), The Two Swords (Devotion, Tier III: +1 happiness for every two points), The Commander of the Faithful (Devotion, Tier IV: +3 faith and +3 culture for each point), Commission: The Anointing (Devotion, Tier III: hold 10 spare authority, and every town keeps the capital's rite). | Both decks read the same number. Supply is thin: the belief Inquisition (+1 authority for every two devout towns), the god Ancestor Worship (+3 authority) and The Nomarchs. |
| Sacred Patronage (shared, Tier III, rare: buy a great-person draft with faith). | Every Magisterial card that reads a great person gained (listed in 2.2). | Faith becomes great people. |
| The Pious Masons (Devotion, Tier III, rare: Cathedral towns may buy a half-built wonder with faith) and Sacred Commissions (shared, Tier II: towns with a Holy Site build wonders 30% faster). | Every Magisterial card that reads a wonder (listed in 2.2), and the belief Marvels of the Faith (+5 science and +5 culture for every following town that holds a wonder). | Faith becomes wonders. |
| The Gifts of the Faithful (Devotion, Tier I: Shrine towns may buy culture and faith buildings with faith). | The Temple of the Muses (Magisterial, Tier 0: culture buildings give +2 faith each), Civic Granaries (Tier I: culture buildings give +1 food and +2 production each), The Painted Chapels (shared, Tier I: religious buildings give +3 culture each). | A loop from Tier I: faith buys a Monument, and the Monument pays faith back. |
| Rites: The Festival Calendar (shared, Tier II: cities keeping a rite gain +30% food and +30% culture) and The Sabbath Laws (Devotion, Tier II: a rite, the town builds nothing and gains culture equal to its production). | The draft. | Rites make culture, and culture is drafts. |

**Rating: strong.** Faith reaches all three things Magisterial does: rerolls from Tier 0, wonders and great people at Tier III. The pair also shares spare authority.

**Gaps.**
- The player cannot see two of the best links: a reroll is faith spent, and a holy site is a work.
- Spare authority has four readers in Devotion and little supply in either deck.
- No moment is shared. A rite and a wonder never meet.

**A card that works against the pair.** Officials by Merit (Magisterial, Tier III, rare: Order hands deal two extra cards, and you cannot reroll them) turns the reroll engine off. It is a fair choice.

### 4.3 Areas where the two decks could interact

**A. Wonders give authority.** (Top suggestion 3.)

| Card | Today | Proposed |
|---|---|---|
| The Keepers of Wonders (Magisterial, Tier I, common) | "Each wonder you hold gives +2 happiness, and +1 food, production, science, culture and faith in its town." | "Each wonder you hold gives +2 happiness and +1 authority." |

Reasons:
- The user: "I'm kind of liking this authority-based religious play", and for Devotion "we need more payoff cards for empires with lots of authority". The pay-offs exist. The supply goes in the partner deck.
- In this pair each wonder then pays the holy city +2 production and +2 science (The Patriarchate), half a happiness (The Two Swords) and +1 culture in the capital (The Nomarchs).
- The card gets shorter. Five small yields in one town become one number.
- Every other Magisterial pair gains it too. Expansionist's authority cards and The Missi Dominici (shared by Dominion and Expansionist: each town gains +1 science and +1 culture for each point of spare authority) read the same number.

Shape: existing (pay to authority by the count `wonders`). The Astra list defers "cards in the other five decks that read wonders held" to the beta checklist. This card is Magisterial's own, so the deferral does not cover it. I name it because it is close.

**B. Say that a holy site is a great-person work.**

No rule changes. The words do:
- The Compendium entry for the holy site says "a great-person work".
- One card says it:

| Card | Today | Proposed |
|---|---|---|
| The Spirit Way (Magisterial, Tier II, uncommon) | "Your wonders count as great-person works." | "Your wonders count as great-person works, as your holy sites already do." |

The check for the build: confirm that each works card reads a holy site in play. I read the data marker (`greatPerson` on the holy site row), not a game. If a card does not, fixing it is this suggestion.

**C. A rite as a draft moment.**

| Card | Today | Proposed |
|---|---|---|
| The Painted Chapels (shared, Tier I, uncommon) | "Religious buildings give +3 culture each." | "Starting a rite gives you one free reroll." |

Reasons:
- Today's text is flat pay on a building that saturates. The Temple of the Muses and Hildegard already link the two building families.
- The Panegyric (Magisterial, Tier I: when one of your great people acts, you gain one free reroll) uses the same reward, so the shape exists. Only the moment changes, to `rite`.
- Rites are priced in faith and their price rises with each one started (20, then +5 each). So the free reroll has a real and growing cost, with no cap.
- It feeds The Revised Edition (each reroll adds +2 culture and +2 gold), The Rogations (Devotion, Tier I: gains +1 faith and +1 culture each time a town starts a rite) and Commission: The Founding Vows (Devotion, Tier I: start three rites for 250 faith).

This card is the weakest of the three suggestions for this pair. Take it only if the pair should have a signpost for "rites and the draft".

**D. Gods and beliefs as things held.** No change proposed. The Creed (Devotion, Tier I: the capital gains +3 faith and +3 culture for every god and belief held) and The Twelve Tables (Magisterial, Tier 0: the capital gains +2 production and +2 culture for each Order held) are the same card for two collections. A seat that holds both wants The Summer Palace (generic, Tier II, rare: cards that pay your capital pay 50% more). The link works today.

### 4.4 Theme

The pair is strong. Its theme is **the temple state: Byzantium and Angkor.** The ruler's authority, the great buildings and the faith are one thing. Suggestion A makes that true in the numbers: a wonder raises authority, and authority pays the holy city.

---

## 5. Scientific + Magisterial

**Leaders.**
- Sejong the Great: every city gains +1 science and +1 culture for every four citizens. Each technology completed grants three turns of renown.
- Hypatia: +25% renown. A great person's work pays half again of what it makes.

### 5.1 What each deck raises and reads

| | Scientific | Magisterial |
|---|---|---|
| **Quantities it raises** | Technologies, the lead, **charters held**. Science buildings and empire buildings. **Great scholars and Academies.** Citizens in one large town. Spare happiness. | **Orders held** and seated. Rerolls and free hands. Wonders. **Great people, acts and works.** Doctrines. Chairs. Culture. |
| **Quantities it reads** | The same. | Orders, wonders, great people, works, culture buildings. |
| **Moments it makes** | A technology completed. A building finished. An age entered. A scholar gained. | A card drafted, a hand rerolled. A wonder completed. A great person gained, and an act. |
| **Moments it reads** | All of its own. | All of its own. |

Bold marks the quantities both decks touch.

### 5.2 Interactions today

| From | To | How it works |
|---|---|---|
| A charter is an Order that never takes a chair. Scientific has twelve. The Charter Rolls (Scientific, Tier I: your drafts contain an additional charter if one is available) finds them. | The Twelve Tables (Magisterial, Tier 0: the capital gains +2 production and +2 culture for each Order held, seated or not), The Anteroom (Tier I: the capital gains +3 culture for each Order held but not seated), The Encyclopedia (Tier I: gains +1 science and +1 culture each time you gain an Order, complete a wonder or gain a great person), Commission: The Roll of the Senate (Tier I: hold eight Orders for one more Wildcard chair), Commission: The Golden Bull (Tier II: hold 12 Orders for a Doctrine offer), The Universal Library (Tier IV: +2% toward the Magnum Opus for each Order held, at most +40%). | Each charter pays the capital +2 production and +5 culture with the first two cards seated, and it never costs a chair. |
| Scholars: Commission: The Old Learning (Scientific, Tier I: know every technology of the first age for a great scholar), The Invitations (Tier II, rare: the first time you complete each empire building, gain a great scholar), The Scholars' Fame (Tier I: a technology grants scholar renown equal to a twentieth of its cost), The Invisible College (Tier IV: on draft, choose two great scholars). | The Overseers of Works, The Honoured Dead and The Last Commission (all described in 2.2), and The Encyclopedia. | Scientific gains more great people than any other deck here, and Magisterial pays for each. |
| A scholar's act. | The Symposium (Magisterial, Tier II: each act deals a free Order hand), The Panegyric (Tier I: each act gives a free reroll), Letters Patent (Tier II: acts pay double), The Universal Genius (Tier III, rare: a great person may act and then still lay its work). | A scholar acts, a free hand arrives, The Charter Rolls adds a charter to it, and the charter pays the capital. |
| Academies. The Doctrine The Platonic Academy (Scientific: your great people of every family found an Academy as their work). | The Divine Proportion (Magisterial, Tier III: the bonuses your cards give works are doubled) on The Latin Quarter, The Old Academy and The Lecture Halls (Scientific, Tier II: an Academy gains +2 science for each science building in its town). Also The Quarter of Masters, The Masters' Domain and The Processional Way (described in 4.2). | The works cards of both decks stack on one hex. |
| The Lodge Books (shared, Tier II, rare: completing a wonder completes the technology you are researching). | The Royal Workshops (Scientific, Tier 0: a technology grants 15 production in the capital) and The Journeymen (Scientific, Tier III: a technology grants each town production equal to three times its population). | A loop: a wonder completes a technology, the technology pays production, and the production builds the next wonder. |
| The Accessions Register (Magisterial, Tier II: each card drafted gives the capital production equal to half the culture its hand cost). | The House of Life (Scientific, Tier 0, rare: the capital gains science equal to half its production). | Drafts become production, and production becomes science. |
| The Reform of the Calendar (Scientific, Tier I, rare: entering a new age opens an Order draft at once). | The Accessions Register and The Encyclopedia. | Research opens drafts. |
| The City Architects (Scientific, Tier II: +30% production toward buildings and wonders of your current age) and The Free Cities (Scientific, Tier I: at most five towns, buildings and wonders 20% faster). | Every Magisterial card that reads a wonder. | Scientific builds wonders faster. |
| The Hanlin Academy (shared, Tier II: +20% renown toward scholars, and works give +2 science) and Illuminated Treatises (shared, Tier 0: Libraries +1 culture, Monuments +1 science). | Both decks. | The first is a real bridge. The second is flat. |

**Rating: strong.** Three quantities are shared from Tier 0 to Tier IV, and both leaders push them.

**Gaps.**
- Empire buildings are Scientific's own great buildings. Five Scientific cards make or read them. No Magisterial wonder card reads them.
- A technology completed feeds the draft only through the Doctrine The Jixian Academy (Scientific: completing a technology grants culture equal to a fifth of its cost) and through Sejong.
- The House of Wisdom (shared, Tier III: towns working an Academy build wonders 30% faster) needs an Academy that is worked, in the town that builds the wonder.

### 5.3 Areas where the two decks could interact

**A. An empire building is a wonder for your cards.** (Top suggestion 2.)

| Card | Today | Proposed |
|---|---|---|
| The House of Wisdom (shared, Tier III, uncommon) | "Towns working an Academy build wonders 30% faster." | "Completing an empire building counts as completing a wonder for your cards." It should become a rare. |

Only the moment counts. An empire building is not added to "wonders you hold".

Cards that then fire on each empire building completed:
- The Unveiling (a free Order hand);
- The Golden Age (+25% production and culture for ten turns, and a later one restarts it);
- The Ceremonial Guard (a melee unit and a ranged unit, with no upkeep);
- The Lodge Books (complete the technology you are researching);
- The Encyclopedia (+1 science and +1 culture, for good);
- the Doctrine The Escorial (Magisterial: completing a wonder gives a free great-person draft).

Cards that make more empire buildings:
- The Royal Estates (Scientific, Tier I: each empire building gives its town +3 food and +3 production, and +50% production toward empire buildings);
- The Second Seat (Scientific, Tier III, rare: you may build a second copy of every empire building);
- the Doctrine The Mustansiriya (Scientific: towns with an Academy may build their own copy of each empire building).

With The Mustansiriya, each Academy town completes its own set, and each completion deals a hand and completes a technology. This is the broken combo of the pair. It needs four specific cards, and the user asked for a few of these.

Shape: **small extension** (the wonder-completed moment also announced for an empire building, behind a card flag). Checks: The Royal Academies and The Second Seat are in the Astra list for rarity and for a count check. This suggestion changes neither card. The Wonder of the Age commission (Magisterial, Tier III: put 1,500 production into wonders) should not count empire buildings, to keep the rule to one moment.

**B. Two acts and two acts.**

The Collected Works (Scientific, Tier III, rare: your great scholars may act twice) and The Second Summons (Magisterial, Tier III, rare: your great people may act twice) are both live. The Astra list asks what a scholar does when both are seated.

Suggested answer: they add, so a scholar acts three times. With The Symposium that is three free hands from one scholar. If they do not add, one of two rares is dead in the pair that most wants both. No text change. This is a ruling for the user, and it touches a card ruled in the Astra list.

**C. A technology completed feeds the draft, from Tier 0.**

| Card | Today | Proposed |
|---|---|---|
| Illuminated Treatises (shared, Tier 0, common) | "Libraries give +1 culture. Monuments give +1 science." | "Completing a technology grants culture equal to a tenth of its cost." |

Reasons:
- The pair's Tier 0 signpost then says what the pair does: research pays for drafts.
- The first technologies cost little, so the card starts small and grows with the tree. A technology of 200 research pays 20 culture, about one early draft for every three or four technologies.
- The Doctrine The Jixian Academy pays a fifth for the same moment. The two add.

Shape: existing. Note: culture early is strong, and the skill warns against pricing early culture at face value. If this is too much at Tier 0, a twentieth is the lower setting.

**D. Charters as Orders held.** No card change. Confirm in the build that a charter counts for The Anteroom and The Twelve Tables. If it does, it is the pair's best early engine and it should stay. If it does not, making it count is the suggestion.

### 5.4 Theme

The pair is strong. Its theme is **the examinations and the academy: Tang and Song China, and the Museum of Alexandria.** The state collects learned people and written rules, and both count. Suggestion A adds the state's own great buildings to that count.

---

## 6. Shared quantities across all decks

This section asks which quantities and moments several decks could read, so that every pair gains at once.

**A limit of this section.** I read every live card of Commerce, Devotion, Scientific and Magisterial, and the shared and generic cards. For Dominion and Expansionist I only counted key words in the card texts. Their cells below are marked "by word count". The other two reports should correct them.

### 6.1 The table

| Quantity or moment | Decks that raise it | Decks that read it | Decks that lack it |
|---|---|---|---|
| **A building gained** (built, or bought with gold or faith) | Commerce (gold), Devotion (faith), Scientific (faster building), Magisterial (culture buildings, faster) | Scientific (The Apprentices, The Dedications), Commerce (Civic Receipts, The Endowment, The Strongbox), Devotion (The Fabric Fund, The Offered Stones), generic (The Brick Kilns: gains +1 science and +1 gold each time you finish a building, at most +20) | Magisterial has no reader. Dominion and Expansionist have almost none (by word count: two cards and one card name a building). |
| **Spare authority** | Expansionist (five cards by word count), Magisterial (The Nomarchs), Commerce (The Market Writ: +1 authority and +1 happiness for every two Markets), Devotion's beliefs, generic (Local Clerks: +3 authority) | Devotion (four cards), Magisterial (The Nomarchs), Dominion and Expansionist (The Missi Dominici) | Scientific neither raises nor reads it. Commerce has no reader. Dominion has little supply (two cards by word count). |
| **A great person gained, and an act** | Magisterial (any family), Scientific (scholars), Commerce (merchants), Dominion (generals, ten cards by word count), Devotion through Sacred Patronage | Magisterial (many), Scientific (scholars only), Commerce (merchants only) | Devotion has no reader. Expansionist has little (two cards by word count). |
| **A wonder completed, and wonders held** | Magisterial, Scientific (faster), Commerce (The Gilded Scaffold), Devotion (The Pious Masons) | Magisterial (many), The Lodge Books, the belief Marvels of the Faith | Commerce, Devotion, Scientific, Dominion and Expansionist have no reader of their own. The Astra list defers this to the beta checklist. |
| **A technology completed** | Scientific, The Lodge Books, The Alfonsine Tables | Scientific (four cards), The Royal Patents, two leaders | Commerce, Devotion and Magisterial have no reader of their own. Dominion has one card and Expansionist none (by word count). |
| **A purchase** (gold or faith spent) | Commerce, Devotion, and any seat that rerolls with faith | Commerce (six cards), Devotion (five cards), The Votive Accounts | Scientific and Magisterial have no reader. Dominion and Expansionist have none (by word count). |
| **Citizens in one town, above a line** | Expansionist (17 cards name citizens, by word count), Commerce (domestic routes), Devotion (The Naming Feasts) | Scientific (the great city cards), Devotion (rites by the citizen), Commerce (Market Day, The Market Halls: +1 food and +1 production for every three citizens in Market towns) | Magisterial reads it only through one Tier IV commission. Dominion reads it little. |
| **Spare happiness** | Devotion (a lot), Commerce (some), Magisterial (wonders), Scientific (Library towns) | Scientific (The Garden of Epicurus), generic (The Good Years: your bonus from spare happiness is doubled), Devotion (The Two Swords raises it from authority) | No deck but Scientific has a card of its own that reads it. |
| **Orders held, and charters held** | Every deck by drafting. Scientific, Expansionist (eight charters) and Devotion (seven) by charters. | Magisterial (Orders), Scientific (charters) | Commerce, Devotion, Dominion and Expansionist have no reader. That is correct: Magisterial owns the card system. |
| **A rite started, and towns keeping a rite** | Devotion, and any seat with faith | Devotion (many), four shared cards | Commerce, Scientific and Magisterial have no reader of their own. Every seat can keep a rite. |

### 6.2 What to do with it

In order of value for the effort:

1. **Use one phrase for a building gained.** The user already ruled this for units ("gained", not "trained"). Do the same for buildings: "gaining a building" covers built, bought with gold and bought with faith. Four decks raise the moment, and three read it. It costs a change of words and one check. If one Magisterial card read it, the fourth deck would join. A candidate, with the change shown:

   | Card | Today | Proposed |
   |---|---|---|
   | Civic Granaries (Magisterial, Tier I, common) | "Culture buildings give +1 food and +2 production each." | "Gaining a culture building grants its town production equal to half the building's cost." |

2. **Spare authority is the next shared number.** The user likes it, Devotion has four readers, and three decks and one shared card read it now. Supply is the limit. The user said of the engine, "i don't think theres a lot of spare authority support by the time you get to age 2". Put supply where a deck already makes something countable:
   - Magisterial: wonders (suggestion 4.3 A).
   - Commerce: The Market Writ already does it with Markets.
   - Scientific: nothing today. A candidate: The Reading Rooms (Scientific, Tier I: Library towns gain +1 happiness for every five citizens) stays, and The Curators of Works (Scientific, Tier 0: public works give +1 science and +1 happiness) could give +1 authority in place of the happiness. I have not sized this. It is a note for the next Scientific pass.

3. **A purchase in any bank is one moment.** Gold and faith already have twin counters (`goldSpent`, `faithSpent`) and twin moments. A reroll already counts in faith. Make it count in gold (suggestion 2.3 A). Then Commerce and Devotion cards, and Magisterial's rerolls, all meet on "you paid for something".

4. **A technology completed should pay each partner's currency once.** Gold has The Royal Patents (move it to Tier II, suggestion 1.3 B). Faith would have The Sky Watchers (suggestion 3.3 C). Culture would have Illuminated Treatises (suggestion 5.3 C). Then each of my three Scientific pairs has a card where research pays the partner's currency.

5. **A wonder completed is read by one deck only.** Five decks can make a wonder faster or buy one, and only Magisterial is paid for it. The user deferred this to the beta checklist, so I propose nothing here. When that review opens, one reader for each deck, on the moment and not on the count held, would link every Magisterial pair.

6. **Leave Orders held and charters to Magisterial and Scientific.** Cards in other decks that count Orders would turn Magisterial's identity into a generic bonus.

### 6.3 Every proposed change in one list

| # | Pair | Card | Kind of change | Shape |
|---|---|---|---|---|
| 1 | Commerce + Scientific | The Apprentices, The Dedications | Words: "gaining" for "finishing" | Existing |
| 2 | Commerce + Scientific | The Royal Patents | Tier III to Tier II | Tier move |
| 3 | Commerce + Scientific | The Exchange of Discoveries | New text: foreign routes pay gold for the lead in technologies | Existing parts, to check |
| 4 | Commerce + Scientific | The Merchant Navigators | New text: routes pay their origin science by its citizens | Existing parts, to check |
| 5 | Commerce + Magisterial | The Brokers' Redraw (rule) | A gold reroll counts as a purchase | Small extension |
| 6 | Commerce + Magisterial | The Patrons' Ledger | Any gold purchase pays renown | Existing, to check |
| 7 | Commerce + Magisterial | The Grand Tour | **New card** | Existing, or a small extension for the scope |
| 8 | Devotion + Scientific | The Monastery Libraries | New text: faith buys science buildings | Existing |
| 9 | Devotion + Scientific | The Monastic University | New text: holy sites and Academies count as each other | Small extension |
| 10 | Devotion + Scientific | The Sky Watchers | New text: a technology pays faith | Existing |
| 11 | Devotion + Magisterial | The Keepers of Wonders | New text: each wonder gives +1 authority | Existing |
| 12 | Devotion + Magisterial | The Spirit Way, and the Compendium | Words: a holy site is a work | Words only |
| 13 | Devotion + Magisterial | The Painted Chapels | New text: a rite gives a free reroll | Existing |
| 14 | Scientific + Magisterial | The House of Wisdom | New text: an empire building counts as a wonder completed | Small extension |
| 15 | Scientific + Magisterial | The Collected Works with The Second Summons | A ruling: the two add | Touches the Astra list (a check it already names) |
| 16 | Scientific + Magisterial | Illuminated Treatises | New text: a technology pays culture | Existing |
| 17 | All | Civic Granaries | New text: a culture building gained pays production | Existing, to check |

**Cards in the Astra list that this file touches.** None has its ruled text changed.
- The Second Summons and The Collected Works: item 15 answers a check that the list itself names.
- The Gilded Scaffold: 2.3 D records a tier move as an option and advises against it for now.
- The Royal Academies and The Second Seat: item 14 gives them a new partner and changes neither.
- The Hanlin Academy, The Sacred Bequests and The Reform of the Calendar are named only as they stand.
- "Cards in the other five decks that read wonders held" is deferred there. Item 11 is a Magisterial card, and 6.2 point 5 proposes nothing.
