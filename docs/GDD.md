# Game Design Document (GDD) — The Holy Grail War (Project Wargarurumon)

> **Executive Summary:** A 7-player online multiplayer tactical game driven by simultaneous turns (**2–3 hours** per match), set in a living 2.5D isometric/oblique grid city where Mages disguised among NPC civilians summon Servants, investigate identities in their Notebook, build Bounded Fields, and fight to claim the Holy Grail over **14 days**.

---

## 1. Modular Documentation Index

To scale cleanly toward **hundreds of Masters and Servants** without bloating the core GDD, all detailed specifications live in modular documents:

* **Governance & Technical Architecture:**
  * [Permanent Project Rules](../PROJECT_RULES.md)
  * [TDD — Architecture, Contracts, State 1 (MVP) & State 2 (Full Game)](./TDD.md)
* **Core Systems:**
  * [Core Systems Part 1 — Command Seals, Rest/Sleep, Bounded Fields & Notebook](./systems/core_systems_part1.md)
  * [Core Systems Part 2 — Combat, Terrain, NPCs, Daytime Taboo & Economy](./systems/core_systems_part2.md)
  * [Core Systems Part 3 — Proximity Chat, Endgame Escalation (Days 10–14) & Online Session](./systems/core_systems_part3.md)
* **Data-Driven Character Sets:**
  * [Set 01 — Fate/Zero Masters (7 Archetypes + Semantic UI Colors)](./sets/fate_zero_masters.md)
  * [Set 01 — Fate/Zero Servants + B.B. Extra (8 Classes)](./sets/fate_zero_servants.md)

---

## 2. Design Pillars & Match Loop

### The 4 Simultaneous Player Goals
1. **Uncover the Masters:** Identify rival players disguised among NPC civilians via behavior, investigation actions, and daily newspapers.
2. **Uncover the Servants:** Progress visual discovery in the Notebook (`Hidden` → `Class` → `Servant`) to read enemy kits, weaknesses, and anticipate Noble Phantasms.
3. **Control Territory & Resources:** Manage Mana, HP, Stamina, Currency (`¥`), Leylines, and optionally build/upgrade a **Bounded Field**.
4. **Survive & Fill the Grail:** Eliminate rival teams before the end of **Day 14** *(last team standing wins)*.

### Time Scale & Pacing (`2h – 3h`)
* **War Duration:** `14 Days` (`~10–12 minutes` per full in-game day).
* **Day Structure (`24 Turns`):** **`10 Day turns`** (`06:00–18:00`, `72 min` in-game each — investigation, shops, public transit, positioning) + **`14 Night turns`** (`18:00–06:00`, `~51 min` in-game each — rest/sleep, ambushes, movement tracking, major battles).
* **Exploration vs. Tactical Combat Movement:**
  * **Exploration Mode *(Out of Combat — no enemy Servant in LOS, not in ZoC, and no combat damage dealt/taken in the past 2 turns)*:** Master Normal Move **`10 tiles/turn`** | Sprint **`18 tiles/turn`** (Stamina cost); Civilian NPCs **`9–11 tiles/turn`** (blends with Master walking); Servants **`2×` base combat `MOV`** (within Tether Range).
  * **Tactical Combat Mode *(enemy Servant in LOS, in ZoC, or within 2 turns of combat damage)*:** Master Normal Move **`5 tiles/turn`** | Sprint **`10 tiles/turn`**; Servants **`1×` base combat `MOV`** (`4–9 tiles`).
* **Simultaneous Turn Clock (WEGO):** Maximum **`30 seconds`** per turn — with **Ready Check** *(resolves immediately once all living players confirm)*.
* **Reaction Attribute Check Standard (`1d100 < Attribute`):** All Reaction-phase and reactive attribute tests (including *Enkidu* and ranged-attack movement evasion) roll `1d100` (`1–100`) and succeed strictly when `roll < Target Attribute` (with Servant stats normalized `round(Stat / 10)`), displaying a timed visual resolution notice to both involved players (see [Core Systems Part 2](./systems/core_systems_part2.md)).
* **Daytime Combat Taboo:** Attacking during Daytime **always** triggers a global penalty *(3-turn map alert + `+35%` Notebook exposure for everyone + Church Seal Contract on repeat offense)*.

---

## 3. City Geography (Single `80×80` to `100×100` Grid)

The entire city is one continuous tactical grid divided into **8 Sectors** *(split by a river/bay, inspired by Fuyuki)*, featuring **3 Height Layers** with strict **hierarchical visibility**:

* **Layer 0 *(Ground — Streets & Ground Interiors)*:** Sees **Layer 0 only**.
* **Layer 1 *(Mid — 2nd Floor / Balconies / Overpasses)*:** Sees **Layer 1 and Layer 0**.
* **Layer 2 *(Top — Rooftops)*:** Sees **all layers below (2, 1, and 0)** + vision/range/accuracy bonuses.

### Per-Sector Layout (×8 Sectors)
Each sector contains:
* **1 Unique Interactive Shop** *(with 3 NPC traffic tiers: High, Low, or Zero)*;
* **1 Public Hotel / Rest Spot** *(fixed, high-risk place to sleep at night)*;
* **1 Newspaper Stand** *(at the start of every Day, lists Name, Sector, and Time of all dead NPCs/Players without distinguishing NPCs from Masters)*;
* **4 Enterable Buildings** *(at least `2` empty and eligible for Bounded Fields; the 4 active enterable buildings per sector are randomized from **3 preset layouts** each match)*.

### Macro Map — 8 Sectors, 8 Shops & 4 Fixed Leylines
| # | Sector | Interactive Shop | NPC Traffic | Fixed Leyline? |
|---|---|---|---|---|
| **1** | **Commercial Center** | Diner / Café *(Master HP/Stamina)* | High | — |
| **2** | **Industrial District** | Black Market *(Weapons, Traps, Ammo)* | **Zero** | — |
| **3** | **Park & Temple** | Shrine / Spiritual Clinic *(Servant HP/Mana)* | **Zero** *(hidden wing)* | **Yes — Temple** |
| **4** | **Bohemian District** | Informant Bar *(Sector Rumors / Dossiers)* | Low | — |
| **5** | **Shopping Mall** | Boutique / Salon *(Change Disguise)* | High | **Yes — Mall Basement** |
| **6** | **Church Hill** | Church *(Neutral Zone / Seal Contracts)* | High | **Yes — Hill Cemetery** |
| **7** | **Residential District** | Florist / Alchemy Shop *(Bounded Field Kits)* | High | — |
| **8** | **Harbor / Docks** | Arcane Jeweler *(Mana Jewels / Pawn)* | Low | **Yes — Abandoned Lighthouse / Pier** |

### Daytime Public Transit (`0 Mana` | `1 Turn`)
* **Subway:** Connects 4 central/opposing sectors in a fast line *(enclosed stations, high espionage risk)*.
* **Bus:** Circular outer loop linking neighboring districts *(high NPC cover)*.
* **Ferry / Boat:** Crosses the river/bay between coastal sectors *(bypasses bridge chokepoints)*.

---

## 4. Visual Direction & Tech Architecture ($0 Hosting Stack)

### Visual Style
* **Pure 2D Isometric / Oblique 2.5D** *(Project Zomboid / Disgaea style)* with **2D Standee/Paper Sprites** *(2–4 poses + lightweight procedural animations)* to make scaling to hundreds of Masters and Servants realistic.
* **Atmosphere & UI:** Dynamic Day/Night lighting tints, smooth roof cutaway on building entry, black screen + muted audio while sleeping, and mandatory **semantic color tooltips** (see [UI Highlight Addendum](./sets/fate_zero_masters.md#2-ui-addendum--tooltip-color-highlighting-system)).

### Official In-Match HUD Layout (Peripheral Ergonomics)
* **Bottom-Center Split Hotbar:** Anchored at the bottom center of the viewport, split into **Left (Master)** and **Right (Servant)** clusters:
  * **Left Cluster (Master):** Green **HP** bar, Blue **Mana** bar, and slim Amber **Stamina** bar stacked directly above the Master's square skill icons (`Passive + 4 Active Skills`).
  * **Right Cluster (Servant):** Green **HP** bar and Blue **Mana** bar stacked directly above the Servant's square skill icons (`Passive + 4 Active Skills + Noble Phantasm`) + quick **Materialize / Spirit Form** toggle.
  * **Tooltips:** Every icon triggers the color-highlighted `<SkillTooltip />` on hover/focus.
* **Investigation Action Row & Contextual Strip (Centered Above Bottom Hotbar):**
  * **State 2 Investigation Actions (3 Circular Buttons):** Directly centered above the Master/Servant HP/Mana HUD (`BottomActionHud`), rendered in the **exact same circular icon button style** as the Notebook (`N`) and Map (`M`) Quick Drawers: **Investigate People** *(triggered here rather than by clicking a person/NPC)*, **Inspect Bounded Field**, and **Search Footprints** (*Track Movement*).
  * **Contextual Action Strip:** Compact dynamic button bar directly above the Bottom-Center Hotbar showing valid tile-specific actions (*Climb Up / Go Down*, *Sleep*, *Open Shop*, *Build Bounded Field*, *Board Transit*) only when available.
* **Bottom-Left (Proximity Chat):** Collapsible chat panel with live range indicator (`[5t Speech]` switching to purple `[2t Whisper]` when typing with parentheses `(...)`).
* **Bottom-Right (Turn & Seals):** Large **`READY`** confirm button (`X/7 Ready`), `30s` countdown ring/bar, and **3 Command Seal** icons right above it.
* **Top-Center (War Clock):** Compact bar showing **`Day X · HH:MM · Sun (Day) / Moon (Night) · Turn Y/24`** + current **`¥` Currency** (preventing accidental Daytime combat penalties).
* **Mid-Right Column (Quick Drawers):** Circular icon buttons with notification badges for **Notebook (`N`)**, **City Map (`M`)**, and **Inventory / Daily Newspaper (`I`)**.

### Chosen Stack (100% TypeScript + $0 Free-Tier Hosting)
| Layer | Technology | Rationale |
|---|---|---|
| **Shared Monorepo** | **TypeScript** (`packages/shared`, `apps/client`, `apps/server`) | Single source of truth for scaling formulas, `1d100` rolls, JSON Set schemas, visibility rules, and turn resolution shared across client and server. |
| **2.5D Renderer** | **PixiJS v8 (WebGL2)** | Lightweight browser rendering, native isometric/oblique Y-sorting, 3 Layer containers, roof cutaways, and on-demand sprite Lazy Loading. |
| **HUD & Rich UI** | **React + Tailwind CSS** | Ideal for data-dense UI: Notebook, color-coded tooltips, inventory, 8 shops, Newspaper Stands, District Map, and Proximity Chat. |
| **Authoritative Server** | **Cloudflare Workers + Durable Objects** *(SQLite + WebSocket Hibernation)* | **$0 Free Tier**; no 40s cold starts; low-latency edge; 1 isolated Durable Object per 7-player match with SQLite persistence for 2–3h reconnections; WebSockets hibernate during 30s planning windows. |
| **Frontend Hosting** | **Cloudflare Pages** | **$0 Free Tier**, automatic GitHub deploys, global CDN for Lazy-Loaded sprites. |

### Security & Performance (Interest Management + Fog of Knowledge)
The server **never** sends raw global game state to any client. On every tick/turn, `buildPlayerView(state, playerId)` sends strictly:
1. Tiles, NPCs, and units inside valid **LOS** *(respecting Layers 0/1/2 and interiors)*;
2. Each visible Servant's visual state according to that client's Notebook (**`Hidden`**, **`Class`**, or **`Servant`**) — never leaking the real `servantId` early;
3. For Hassan clones, `displayedHp` spoofed to Hassan's true current HP;
4. Unknown enemy Masters (`< 100%` before Day 12) serialized identically to civilian NPCs;
5. Chat messages strictly within **`5 tiles`** (speech) or **`2 tiles`** (whisper), blocked entirely while sleeping.

---

## 5. Development Roadmap Summary

Detailed phase-by-phase breakdown with mandatory manual/visual verification and `DevPanel (F9)` debug tools is specified in [TDD.md](./TDD.md):
* **State 1 — Vertical Slice / MVP:** 1 Sector (`32×32`), up to 3 players/tabs, 2 Masters + 2 Servants data-driven, 3 height layers, 20 NPCs, 30s WEGO turns, Fog of Knowledge, Proximity Chat, Day/Night penalty.
* **State 2 — Full Game *(starts ONLY after State 1 sign-off)*:** Full `96×96` 8-sector city, 7 players with Blind Pick, all 7 Masters & 8 Servants from Set 01, **`160` handcrafted named citizens** (`20` per sector with custom **`3–4` district** routines built in dedicated phases), Bounded Fields, Sleep/Rest, Newspaper Stands, 8 Interactive Shops, a dedicated **8-subphase Visual Overhaul Phase** (City, Servants, NPCs, Skill Icons, VFX, UI, UX, HUD), Endgame Escalation (Days 10/12/14), Tutorial & Reconnection Guide, Single-Browser Anti-Multi-Boxing Guard *(with hidden Dev/QA bypass)*, Lazy Loading, and $0 Cloudflare production deployment.
