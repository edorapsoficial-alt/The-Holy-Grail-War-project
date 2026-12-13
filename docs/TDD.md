# Technical Design Document (TDD) — The Holy Grail War (Project Wargarurumon)

> **Purpose:** Complete technical architecture, data contracts, multiplayer protocol, scalability plan for hundreds of characters, and a **2-State (Phases & Subphases)** execution roadmap from Vertical Slice to full $0 online deployment.

---

## 0. Golden Rules of Development (Permanently Recorded)

> See also [PROJECT_RULES.md](../PROJECT_RULES.md). These rules apply to every single phase and subphase without exception:
> 1. **Mandatory Manual & Visual Verification + Debug Tools:** No Phase or Subphase is considered complete until the user can manually and visually test it in the browser. Whenever a mechanic relies on slow, random, or multi-player conditions *(e.g., Day 12 escalation, `1d100` rolls, multi-client Fog of Knowledge, forcing Bounded Field %, or Sleep ambush)*, dedicated controls MUST be added to `DevPanel (F9)` in that same subphase. Debug UI and debug server endpoints are gated by `ENABLE_DEBUG_TOOLS=true` and completely disabled in production.
> 2. **6-Second Task Verification Window:** Always use a **6-second wait window** (`WaitMsBeforeAsync: 6000`) when executing commands or verifying tasks, and proactively inspect running background tasks so none are left dangling unchecked.
> 3. **Language Standard (English Code/Comments/UI, Portuguese Conversation):** All **code, identifiers, stat keys, code comments** (for contributor accessibility), **game data JSONs, tests, and ALL player-facing UI/text** MUST be written strictly in **English**. Chat conversation with the project owner stays in Portuguese.

---

## 1. Monorepo Architecture & Stack

100% **TypeScript** monorepo with pure game rules shared between Client and Server:

```text
holy-grail-war/
├── PROJECT_RULES.md
├── docs/
│   ├── GDD.md
│   ├── TDD.md                              # This document
│   ├── sets/                               # Modular character sets (Fate/Zero, future sets...)
│   └── systems/                            # Core systems (Parts 1, 2, 3)
├── packages/
│   └── shared/                             # Pure shared engine (0 browser/DOM dependencies)
│       ├── src/
│       │   ├── data/
│       │   │   ├── masters/fate_zero.json
│       │   │   ├── servants/fate_zero.json
│       │   │   ├── shops.json
│       │   │   └── maps/fuyuki_template.json
│       │   ├── types/                      # GameState, PlayerView, TurnIntent, WS Protocol
│       │   ├── engine/
│       │   │   ├── formulas.ts             # Scaling, HP/Mana/Stamina, Ranks E-..S+, Hit/Dodge/END
│       │   │   ├── visibility.ts           # Grid LOS + 3 Layers (0/1/2) + Interiors
│       │   │   ├── fogOfKnowledge.ts       # Per-client filtering (Hidden/Class/Servant, Hassan HP)
│       │   │   ├── effectRunner.ts         # Data-driven EffectDSL executor
│       │   │   └── turnResolver.ts         # Deterministic 4-Phase simultaneous turn pipeline
│       │   └── tooltip/
│       │       └── semanticParser.ts       # Semantic tooltip color parser
├── apps/
│   ├── client/                             # Web Frontend (Vite + React + Tailwind v4 + PixiJS v8)
│   │   └── src/
│   │       ├── renderer/                   # PixiJS v8: camera, isometric/oblique grid, 3 layers, Y-sort
│   │       ├── assets/                     # On-demand Lazy AssetLoader
│   │       ├── ui/                         # HUD, Notebook, Shops, Newspaper, Chat, District Map
│   │       ├── debug/                      # DevPanel (F9) + Canvas Debug Overlays
│   │       └── net/                        # WebSocket client + token-based auto-reconnect
│   └── server/                             # Backend (Cloudflare Workers + Durable Objects + SQLite)
│       └── src/
│           ├── index.ts                    # HTTP/WS Router
│           ├── MatchRoomDO.ts              # 1 Durable Object per match (7 players + 30s DO Alarm)
│           ├── persistence.ts              # SQLite snapshot/event persistence
│           └── debugHandlers.ts            # Debug endpoints (disabled when ENABLE_DEBUG_TOOLS=false)
└── package.json
```

---

## 2. Critical Technical Decisions & Data Contracts

### 2.1. Authoritative Server & Anti-Cheat (`buildPlayerView`)
* `MatchRoomDO` owns the sole `AuthoritativeGameState` in memory + SQLite.
* On every state update / turn resolution, the server generates an individualized `PlayerView` per connected player:
  * **Hierarchical 3-Layer Vision:**
    * `z === 0` → receives entities with `z === 0` in LOS only;
    * `z === 1` → receives entities with `z <= 1` in LOS;
    * `z === 2` → receives entities with `z <= 2` in LOS (`+3` vision radius).
  * **Interiors & Bounded Fields:** Interior entities are only sent if the observer is inside the same building, looking through an open door/window, or using a sensor. Bounded Field doors with `< 70%` analysis are serialized identically to standard map-locked buildings (`tileType: "LOCKED_BUILDING"`).
  * **Master Disguises:** Enemy Masters with `< 100%` Notebook discovery *(and before Day 12)* are merged into `visibleCivilians[]` using `appearanceId` and an opaque `publicEntityId` *(never leaking `playerId`)*.
  * **Servants (`Hidden` / `Class` / `Servant`):**
    * `0–199` → `{ visualState: "HIDDEN" }` *(class is omitted from the packet!)*;
    * `200–999` (unidentified) → `{ visualState: "CLASS", servantClass: "SABER" }`;
    * `1000` or identified → `{ visualState: "REVEALED", servantId: "artoria", ... }`.
  * **Hassan Clones:** Server sends `displayedHp = hassanRealEntity.hp` to enemies while keeping `realHp = 1` authoritatively.
  * **Sleep (Sensory Deprivation):** When `player.isSleeping === true`, server sends `{ sleeping: true, entities: [], chatMessages: [] }` — preventing network inspection cheats while asleep.

### 2.2. Data-Driven Engine (`EffectDSL`) for Hundreds of Characters
Skills are authored in JSON as composable primitives evaluated by `effectRunner.ts`:
* `targetType`: `SELF | SINGLE_UNIT | TILE_AREA | LINE | CONE | DISTRICT | BUILDING | SUMMON_SLOT`
* Core `effects[]`: `DAMAGE`, `HEAL`, `MODIFY_RESOURCE`, `APPLY_STATUS`, `DISPLACE`, `SPAWN_ENTITY`, `CREATE_ZONE`, `NOTEBOOK_DELTA`, `BOUNDED_FIELD_OP`.
* **Lazy Asset Loading:** Client downloads only NPC sprites, the shared `Hidden` shadow, 8 class icons, and the player's own Master/Servant on join. Rival Servant sprites are fetched on demand from Cloudflare Pages CDN only when the server promotes them to `REVEALED`.

### 2.3. 30-Second Clock via Durable Object Alarms & WebSocket Hibernation
* Each turn schedules a **DO Alarm** at `now + 30_000ms` while hibernating idle WebSockets.
* If all living players send `READY_CHECK` before 30s, the alarm is cancelled and `resolveTurn()` fires immediately.
* Every resolved turn persists a snapshot to DO SQLite for lossless reconnection across 2–3h sessions.

---

## 3. STATE 1 — Vertical Slice / MVP

> **State 1 Goal:** Deliver a lean, fully playable, visually verified online tactical vertical slice in **1 Sector (`32×32`)** with up to **3 players/tabs**, **2 Masters + 2 Servants** (data-driven), **3 height layers**, **20 NPCs**, **30s simultaneous turns**, **Fog of Knowledge (`Hidden/Class/Servant`)**, and **Proximity Chat**.
> **Gate Rule:** State 2 starts **ONLY AFTER** 100% of State 1 subphases pass manual & visual sign-off.

---

### Phase 1.1 — Monorepo Foundation, Formula Engine & Debug Harness

#### Subphase 1.1.1 — Architecture Bootstrap & Formula Engine *(Completed)*
* **Deliverables:** Monorepo (`packages/shared`, `apps/client`, `apps/server`), Rank tables (`E-` to `S+`), exact Master (`300 pts`, `100/100/100`) and Servant (`0–1000`, `300/300`) formulas, Set 01 JSONs, `semanticParser.ts`, Character Sandbox UI, and initial `DevPanel (F9)` Combat & Scaling Simulator.
* **Manual & Visual Verification:** Browse all 7 Masters and 8 Servants at `http://localhost:5173/`, verify Ranks, `300/300` pool, semantic colors, and live slider recalculation in `DevPanel (F9)`.
* **Debug Tool:** `DevPanel (F9)` **"Combat & Scaling Simulator"** tab.

#### Subphase 1.1.2 — Full `DevPanel (F9)` Shell & `<SkillTooltip />` Component *(Completed)*
* **Deliverables:** Dockable tabbed `DevPanel (F9)` shell ready for all upcoming phases + reusable hover `<SkillTooltip />` rendering all 12 semantic color tokens (`#F97316`, `#3B82F6`, `#D946EF`, `#10B981`, `#EF4444`, `#38BDF8`, `#14B8A6`, `#F59E0B`, `#FACC15`, etc.).
* **Manual & Visual Verification:** Hover over skills in the HUD to inspect formatted tooltips and toggle `DevPanel` with `F9`.
* **Debug Tool:** **"Tooltip Tester"** tab listing all 12 semantic tokens and side-by-side Master/Servant examples.

---

### Phase 1.2 — 2.5D Isometric/Oblique Renderer & Hierarchical 3-Layer Vision

#### Subphase 1.2.1 — `32×32` Grid, 3 Height Layers & Roof Cutaway Interiors *(Completed)*
* **Deliverables:** PixiJS v8 isometric/oblique map with pan/zoom, Y-sorting, 3 height containers (`Layer 0`, `Layer 1`, `Layer 2`), stairs/elevation links, and **4 enterable buildings** with per-player roof cutaway.
* **Manual & Visual Verification:** Move a test unit around the `32×32` sector, enter all 4 buildings watching roofs fade cleanly, and climb stairs to Layers 1 and 2.
* **Debug Tool:** `DevPanel` controls for **"Move Unit / Switch Layer (z=0/1/2)"**, **"Show Grid & Coords (x,y,z)"**, and **"Building X-Ray"**.

#### Subphase 1.2.2 — Grid LOS Engine & Hierarchical Fog of War *(Completed)*
* **Deliverables:** `visibility.ts` raycast LOS respecting walls, partial cover windows/doors, and strict hierarchical vision (`0→0`, `1→1,0`, `2→2,1,0` + `+3` vision radius) + Fog of War rendering + **Contextual Action Strip** (`[E] Climb Up / Go Down` replacing stair auto-teleport).
* **Manual & Visual Verification:** Place Unit A on Layer 0 (street) and Unit B on Layer 2 (rooftop); verify visually that Layer 0 **cannot** see Layer 2, while switching to Layer 2 sees everything below; verify rooftop movement stays bounded until clicking `[E] Go Down`.
* **Debug Tool:** **"Show LOS Rays / Visible Tiles"** overlay + **"Swap Camera Perspective (Unit A Ground ↔ Unit B Rooftop)"**.

> **Phased HUD Rollout Schedule:** Contextual Action Strip (`1.2.2`) → Bottom-Right `READY` + `30s` Timer (`1.3.2`) → Bottom-Left Proximity Chat + Mid-Right Notebook/Map buttons (`1.4.2`) → Top-Center Day/Night Clock & Currency (`1.5.2`) → Command Seals, Inventory/Newspaper & Shop Drawers (State 2 `2.2`–`2.3`).

---

### Phase 1.3 — Authoritative Server (`MatchRoomDO`) & Simultaneous Turns (WEGO)

#### Subphase 1.3.1 — `MatchRoomDO`, WebSockets, MVP Lobby & SQLite Reconnection *(Completed)*
* **Deliverables:** Full WebSocket Hibernation inside `MatchRoomDO`, room create/join by code, `reconnectToken` persistence in DO SQLite, and minimal Lobby screen.
* **Manual & Visual Verification:** Join the same room across **2–3 browser tabs**, close 1 tab, reopen it, and confirm lossless reconnection to the exact room state.
* **Debug Tool:** **"Network & Room"** tab with latency readout, **"Simulate Disconnect/Reconnect"**, and **"Open Extra Client Tab"** button.

#### Subphase 1.3.2 — 30-Second Clock, Ready Check & 4-Phase Turn Pipeline
* **Deliverables:** `turnResolver.ts` executing all 4 fixed phases (`Reactions/Seals → Buffs/Utility → Simultaneous Movement with AGI tiebreak → Attacks`), **`24-turn` Day Clock (`10 Day` `06:00–18:00` + `14 Night` `18:00–06:00`)**, Bottom-Right **`READY` + `30s` countdown HUD**, path/action preview, and **Exploration (`10 tiles` / Sprint `18 tiles`) vs. Combat (`5 tiles` / Sprint `10 tiles`, Stamina cost)** movement scaling.
* **Manual & Visual Verification:** Collide 2 players onto the same tile across 2 tabs (confirm higher `AGI` wins), test Exploration vs. Combat movement limits + Sprint Stamina drain, and verify both 30s expiration and instant Ready Check resolution.
* **Debug Tool:** **"Pause 30s Timer"**, **"Force Resolve Turn Now"**, **"Toggle Exploration / Combat Mode"**, and **"4-Phase Resolution Log"**.

---

### Phase 1.4 — Interest Management, NPCs, Fog of Knowledge & Proximity Chat

#### Subphase 1.4.1 — `20 NPCs` (`9–11 tiles/t`) & Civilian Master Disguise *(Completed — State 1 Prototype Routes)*
* **Deliverables:** 20 waypoint-driven test NPCs in the `32×32` sector moving at `9–11 tiles/turn`, random Master appearance from the same NPC sprite pool, and `buildPlayerView()` merging unknown Masters into `visibleCivilians[]`. *(In State 2 Phase `2.5`, these test routes are replaced by `160` handcrafted named citizens with custom `3–4` district routines.)*
* **Manual & Visual Verification:** Walk at `10 tiles/t` (Exploration walk) in Tab 1 among 20 NPCs and verify in Tab 2 that Tab 1 is indistinguishable from civilians — whereas Sprinting (`18 tiles/t`) visually exposes them.
* **Debug Tool:** **"GM Highlight (Show Players vs NPCs)"** toggle + **"Inspect Raw Client JSON Packet"** proving zero `playerId` leakage.

#### Subphase 1.4.2 — Progressive Sprites (`Hidden / Class / Servant`), Notebook MVP & Proximity Chat
* **Deliverables:** Materialize/Dismiss Servant action, per-client 3-stage Servant rendering (`Hidden` `0–19%`, `Class` `20–99%`, `Servant` `100%`/identified), Notebook MVP UI (`0–1000` bars), and Proximity Chat (`5` tiles speech / `2` tiles `(whisper)`).
* **Manual & Visual Verification:** View the same Servant across 3 tabs: Tab 1 sees `Hidden` shadow, Tab 2 (`25%`) sees `Class` icon, Tab 3 (`100%`) sees full Servant sprite & kit. Test chat at 6 tiles (blocked), 4 tiles (speech ok, whisper blocked), and 2 tiles (whisper ok).
* **Debug Tool:** **"Notebook % Sliders per Player"** + **"Draw Chat Radii (5t / 2t)"** overlay.

---

### Phase 1.5 — Vertical Slice Tactical Combat & State 1 Exit Gate

#### Subphase 1.5.1 — Data-Driven `EffectRunner` + 2 Masters & 2 Servants
* **Deliverables:** `effectRunner.ts` running **Kiritsugu** & **Waver** + **Artoria** (*Invisible Air* toggle) & **Gilgamesh** (`Tether 35`, *Enkidu* `1d100 < Target AGI` Reaction check, & *Gate of Babylon* skillshot) from JSON, with ZoC, melee lock-on vs ranged movement evasion (`Range > 2`: `1d100 < Target AGI` when moving out of targeted tile/area), timed dual-player visual resolution banners (`ReactionResolutionBanner`), `END` mitigation, asymmetric Master vs Servant scaling (`50%` vs `100%`), Rooftop bonuses (`+2 range`, `+10% hit`, `+35` fall damage), and Tether upkeep penalty.
* **Manual & Visual Verification:** Fight a complete skirmish across 2 tabs testing rooftops, *Invisible Air* toggle, Waver's *Decipher Legend* (`+20%` instant `Class` unlock), *Enkidu* and ranged evasion `1d100 < Target AGI` checks with 6-second dual-player banners, and Tether Mana penalty past 15 tiles.
* **Debug Tool:** **"Refill HP/Mana/Stamina"**, **"Reset Cooldowns"**, **"Force Hit/Crit (Deterministic RNG)"**, **"Reaction 1d100 Check RNG (Normal / Force Pass / Force Fail)"**, and **"Draw Tether Radius"** overlay.

#### Subphase 1.5.2 — Day/Night Cycle, Daytime Combat Penalty & State 1 Sign-Off
* **Deliverables:** Day (`10t`, `06:00–18:00`) / Night (`14t`, `18:00–06:00`) visual tinting, Top-Center **Day/Night Clock (`HH:MM`) & `¥` Currency HUD**, always-on **Daytime Combat Penalty** (`3t` global alert + `+35%` Notebook for all), and elimination/victory flow.
* **Manual & Visual Verification:** Play a complete 3-tab mini-match from Day 1 to victory, triggering a Daytime attack and finishing in a Night battle.
* **Debug Tool:** **"Toggle Day / Night"**, **"Advance +1 Day"**, and **"Spawn Combat Dummy"**.

> **MANDATORY GATE:** State 2 begins only after manual & visual approval of the complete State 1 Vertical Slice.

---

## 4. STATE 2 — Full Game

> **State 2 Goal:** Scale the validated State 1 engine to the full **8-Sector `96×96` City**, **7 Players**, all **7 Masters & 8 Servants** of Set 01, all territorial/social/economic systems, and **$0 Cloudflare production deployment**.

---

### Phase 2.1 — Full City (`96×96` | 8 Sectors | Leylines | Public Transit)

#### Subphase 2.1.1 — 8 Sectors, River/Bay, 4 Leylines & 3-Preset Building Randomization
* **Deliverables:** Complete `96×96` JSON map with 8 sectors, river/bay, 4 fixed Leylines, 8 Hotels, 8 Newspaper Stands, per-match randomization of the 4 enterable buildings from **3 presets per sector** (`≥ 2` empty), accelerated Leyline Mana regen, and PixiJS viewport culling for steady 60 FPS.
* **Manual & Visual Verification:** Explore all 8 sectors at 60 FPS, verify building sets rotate across new rooms, and confirm Leyline Mana regen.
* **Debug Tool:** **"Teleport to Sector (1–8)"**, **"District & Leyline Overlay"**, and **"Force Building Preset Seed (A/B/C)"**.

#### Subphase 2.1.2 — Daytime Public Transit (Subway, Bus, Ferry) & City Map
* **Deliverables:** Subway, Bus, and Ferry stops active during Daytime (`1 turn`, `0 Mana`) + interactive **City Map** overlay showing sectors, routes, and Leylines.
* **Manual & Visual Verification:** Ride Subway, Bus, and Ferry during Day and confirm automatic lock at Night.
* **Debug Tool:** **"Show Transit Routes"** toggle + **"Jump to Nearest Station"**.

---

### Phase 2.2 — Bounded Fields, Sleep/Rest (Black Screen) & Command Seals

#### Subphase 2.2.1 — 4-Level Bounded Fields, Concealed Doors, Breach & Brute Force
* **Deliverables:** Build/upgrade Bounded Fields (`200 / 400 / 800 / 1200 HP`), official **10-tile walkable aura + disguised locked door** concealment until `70%` via the circular **Inspect Bounded Field** button (`≥ 2 tiles`, radius `3`), brute force attack with amplified `%` anti-barrier skills + wake alarm, and silent Breach at `100%` (`1d100 < INT - Debuff [-20/-35/-50/-70]`, `+20` for Waver).
* **Manual & Visual Verification:** Across 2 tabs: build Lv1 base, confirm Tab 2 sees a normal locked door with no invisible wall, scan to `70%` via the circular **Inspect Bounded Field** button to reveal, and test both brute-force destruction and `100%` silent breach.
* **Debug Tool:** **"Set Bounded Level (1–4)"**, **"Force d100 Result (Pass/Fail)"**, and **"Set Base Notebook % (0/70/100)"**.

#### Subphase 2.2.2 — Sleep System, Command Seals & Anti-Camping Contracts
* **Deliverables:** Nighttime **Sleep** (black screen + muted audio + empty `PlayerView`, per-turn recovery + optional Servant heal toggle, guaranteed `100%` hit / `2×` damage ambush waking victim), **3 fixed Command Seals** (`+50% Servant Mana`, `Teleport Master+Servant 10 tiles`, `+30% All Servant Stats 3t`), and automatic **Church Seal Contracts** triggered by excessive camping.
* **Manual & Visual Verification:** Put Tab 1 to sleep (verify black screen & silence), silently infiltrate and attack with Tab 2 (verify `2×` hit and immediate wake-up), test all 3 Seals and Church contract generation.
* **Debug Tool:** **"Trigger Anti-Camping Contract Now"**, **"Refill 3 Seals"**, and **"Simulate Sleep Ambush"**.

---

### Phase 2.3 — Full Investigation, Newspaper Stands, Economy & 8 Shops

#### Subphase 2.3.1 — `1d100` Investigation, Circular Action Cluster, Night NPCs & Newspaper Stands
* **Deliverables:** Build out the remaining **2 circular investigation buttons** (*Inspect Bounded Field* and *Search Footprints*) alongside the already-wired **Investigate People** circular button (`100 × Notebook Speed`, `1d100 < INT - 15 × streak` resetting after 3 idle turns, private success/noticed feedback + `"You are being watched."` & `+5%` leak to rivals in LOS on failure; **all 3 investigation actions use Master-only LOS — Servant LOS does not count unless a future special exception applies**) centered above `BottomActionHud` in `QuickDrawersHud`'s circular style. Add *Identify Servant* (`-90/-80/-70/-60`), nighttime *Search Footprints* (`INT - 20`), `+5%/Day` global decay/gain, **Night NPCs (`3–5/district`)**, **Permanent NPC Deaths**, and **8 Newspaper Stands** publishing Name/Sector/Time without distinguishing NPC from Master.
* **Manual & Visual Verification:** Confirm the 3 circular buttons (**Investigate People**, **Inspect Bounded Field**, **Search Footprints**) sit centered above the Master/Servant HP/Mana HUD matching the Map & Notebook circular button styling (not triggered by clicking people). Kill 1 NPC and 1 Master on Day 1, advance to Day 2, open a Newspaper Stand verifying mixed obituaries, trigger `"You are being watched"`, and test nighttime **Search Footprints** distance tracking.
* **Debug Tool:** **"Force d100 Pass/Fail"**, **"Kill Nearby NPC"**, and **"Publish Daily Newspaper Now"**.

#### Subphase 2.3.2 — Economy (`¥`), Inventory & All 8 Interactive Shops
* **Deliverables:** Starting `¥ 300`, daily `¥ 150`, discovery/contract/kill payouts (`50%` money + ground item drops), Inventory (`1` Weapon + `4` Consumable stacks up to `3` + Base Materials pouch), and full UI/server logic for all **8 Shops** (including Boutique disguise swap dropping rival `100% → 65%`, Informant Bar, Black Market, Shrine, Jeweler, Florist, Diner, and neutral Church) — each triggered by pressing **`[E]`** (via the Contextual Action Strip) when standing adjacent to the shop counter / on-duty shopkeeper NPC.
* **Manual & Visual Verification:** Visit all 8 shops, press **`[E]`** at each counter/clerk to open the shop UI, buy/use every item, swap disguise at Boutique confirming rival highlight drops to `65%`, and confirm Church blocks combat.
* **Debug Tool:** **"+¥ 1000"**, **"Grant All Items/Kits"**, and **"Show Shop NPC Traffic Tier"**.

---

### Phase 2.4 — Complete Set 01 Roster (7 Masters & 8 Servants, 1-by-1) & 7-Player Blind Pick

> **Skill-by-Skill Verification Rule:** Each remaining Master and Servant is implemented and verified **individually (1 character per subphase)** — testing every passive, skill, target type, activation phase, and Noble Phantasm in-browser before advancing to the next character. Every skill with `Range > 2` or a Reaction-phase attribute check must also be verified against the **`1d100 < Target Attribute`** rule and dual-player timed notification banner.

#### Subphase 2.4.1 — Master: The Executor (*Kirei Kotomine*)
* **Deliverables:** Wire *Iron Will* (`END × 4.5` HP / `END × 3.0` Stamina), *Black Keys* (`Phase 4`, `Line`, Root 1t), *Bajiquan* (`Phase 4`, `Single`, 2-tile push + wall/fall `+25`), *Church Blessing* (`Phase 2`, `Self`, Heal + Cleanse), and *Seal Breaker* (`Phase 4`, `Single`, Mana drain + transfer cut).
* **Manual & Visual Verification:** Test every skill and passive in 2-tab combat against Kiritsugu/Waver, confirming Bajiquan knockback, Black Keys Root, and Church Blessing cleanse.
* **Debug Tool:** **"Swap Master Archetype Live"** selector + **"Refill Black Keys"**.

#### Subphase 2.4.2 — Master: Tohsaka Head (*Tokiomi Tohsaka*)
* **Deliverables:** Wire *Noble Lineage* (`+30%` Yen stipend & Jeweler discount), *Gandr* (`Phase 4`, `Single`, `-15% AGI` / `-10% AIM` 2t), *Jewel Burst (Fire)* (`Phase 4`, `Tile Area 3×3`, scorched ground), *Elegant Barrier* (`Phase 2`, `Self / Own Servant`, Shield 2t), and *Aristocrat's Flow* (`Phase 2`, `Own Servant`, Mana transfer + `+1 Range`).
* **Manual & Visual Verification:** Test every skill in-browser confirming Gandr stat debuffs in HUD, Jewel Burst 3×3 AoE, Elegant Barrier shield absorption, and Aristocrat's Flow range buff.

#### Subphase 2.4.3 — Master: Lord of Clock Tower (*Kayneth El-Melloi*)
* **Deliverables:** Wire *Volumen Hydrargyrum* (`Phase 1` auto-shield 1st hit every 5t), *Mercury Whip* (`Phase 4`, `Single`, 1-tile Pull/Push picker), *Mercury Sensor* (`Phase 2`, `Tile Radius 3`, reveals Mana units / ignores Ryuunosuke), *Arcane Fortress* (`Passive`, `+50%` Bounded HP & half build/upkeep cost), and *Master's Domain* (`Phase 2`, `Self/Servant`, `+3` Base Vision + Servant recall).
* **Manual & Visual Verification:** Test Mercury Sensor detecting Tokiomi while ignoring Ryuunosuke, Volumen blocking 1st hit, and Whip pull/push choice.

#### Subphase 2.4.4 — Master: The Cursed Heir (*Kariya Matou*)
* **Deliverables:** Wire *Crest Worms* (`1 HP = 1.5 Mana` fallback + `9.5 HP/t` OOC regen), *Spy Swarm* (`Phase 2`, `Tile`, controllable invisible insect scout), *Blood Sacrifice* (`Phase 2`, `Own Servant`, `+140+0.6MC` Mana + `+15% STR/AGI` 2t), *Insect Plague* (`Phase 4`, `Tile Area 3×3`, 3t DoT + Reveal), and *Silent Parasite* (`Phase 4`, `Single`, 3t DoT + 25 Mana drain/t).
* **Manual & Visual Verification:** Test paying Mana skills with HP (clamped at 1 HP), Spy Swarm scouting, Blood Sacrifice Servant buffs in HUD, and Insect Plague reveal.

#### Subphase 2.4.5 — Master: The Serial Killer (*Ryuunosuke Uryuu*)
* **Deliverables:** Wire *Profane Mind* (immune to Mercury Sensor, `-60%` Notebook near NPCs), *Night Hunt* (`Phase 2`, `Adjacent Night NPC`, kills NPC permanently to heal/recharge Servant), *Macabre Ambush* (`Phase 4`, `Single`, guaranteed Crit from interior/outside LOS + Bleed 2t), *Trail of Terror* (`Phase 2`, `Range 10`, lures ONLY nearest 1 NPC toward Ryuunosuke and holds it through end of next turn + 3t decoy sector sensor pings), and *Sadistic Adrenaline* (`Phase 2`, `Range 10 LOS Mark / Self`, CC cleanse + `+3 Mov` up to 3t while marked target in LOS / 1t grace).
* **Manual & Visual Verification:** Test Night Hunt permanent NPC death + Newspaper obituary, Macabre Ambush interior Crit + Bleed, and sensor immunity vs Kayneth.

#### Subphase 2.4.6 — Servant: Lancer (*Diarmuid Ua Duibhne*)
* **Deliverables:** Wire *Eye of the Mind (True)* (`+10%` Dodge & tiebreak in 1v1), *Gáe Buidhe* (`Phase 4`, `Single`, Cursed Wound blocks 100% healing 3t), *Gáe Dearg* (`Phase 4`, `Single / Bounded`, dispels Shield/Buff + `4×` vs Bounded Fields), *Agile Charge* (`Phase 3/4`, `Single`, 3t dash + strike), *Love Spot* (`Phase 2`, `Radius 3 Aura`, `-15% AIM/AGI` 2t), and *Twin Spear Assault* (`Phase 4`, `Single`, `-15% Max HP` until Day end).
* **Manual & Visual Verification:** Test every skill 1-by-1: Cursed Wound blocking Heal, Gáe Dearg stripping Golden Armor/Elegant Barrier, Love Spot debuffs in HUD, and NP Max HP cut.
* **Debug Tool:** **"Swap Servant Live"** and **"Fill Mana for NP"**.

#### Subphase 2.4.7 — Servant: Rider (*Iskandar*)
* **Deliverables:** Wire *Riding (A+)* (carry Master on same tile), *Gordius Wheel* (`Phase 4`, `Line 5×1`, sideways 1-tile push), *Conqueror's Charisma* (`Phase 2`, `Radius 4`, `+35` Master Stamina + `+15%` DR + `-10%` enemy Hit), *Chariot Flight* (`Phase 3`, `Tile`, jump to Layer 2 / cross water), *Via Expugnatio* (`Phase 4`, `Tile Area 2×3`, hybrid AoE), and *Ionioi Hetairoi* (`Phase 2`, `Self Radius 6`, 4t arena nullifying walls + 4 Elite Soldiers).
* **Manual & Visual Verification:** Test Master-carry movement, Chariot Flight over canal/rooftops, Gordius Wheel sideways push, and `Ionioi Hetairoi` arena + 4 Soldiers.

#### Subphase 2.4.8 — Servant: Caster (*Gilles de Rais*)
* **Deliverables:** Wire *Prelati's Spellbook* (`+25 Mana/t` + mental CC immunity), *Summon Sea Horrors* (`Phase 2`, `2 Free Tiles`, 2 Horrors w/ `0% Dodge` & ZoC), *Tentacle Spiral* (`Phase 4`, `Tile Area 3×3`, 1-tile pull toward center), *Profane Ritual* (`Phase 2`, `Tile Radius 3`, `-20% AIM` & `-1 Mov` 4t), *Sacrifice the Summoned* (`Phase 2/4`, `Active Horrors`, detonate AoE + `60 HP` heal each), and *Giant Horror* (`Phase 2`, `3×3 Tiles`, `750 HP` `0% Dodge` summon).
* **Manual & Visual Verification:** Test Horrors holding ZoC and having `0% Dodge`, Tentacle Spiral pull, Sacrifice heal/AoE, and Giant Horror 3×3 summon.

#### Subphase 2.4.9 — Servant: Assassin (*Hassan of the Hundred Personas*)
* **Deliverables:** Wire *Presence Concealment (A+)* (invisible >2t when not attacking + free rooftop climb), *Split Persona* (`Phase 2`, `Tile`, 1 HP recon clone spoofing Hassan's true HP to enemies), *Shadow Daggers* (`Phase 4`, `Single`, keeps stealth from Rooftop), *Body Swap* (`Phase 2`, `Active Clone`, imperceptible swap), *Throat Strike* (`Phase 4`, `Single`, `+50%` ambush crit), and *Zabaniya: Delusional Illusion* (`Phase 2`, `Radius 3`, 6 clones with full Hit/Dodge/Damage & spoofed HP).
* **Manual & Visual Verification:** Verify in Tab 2 that Hassan clones display real HP, Body Swap produces zero enemy log/VFX, and Shadow Daggers from Rooftop preserves stealth.

#### Subphase 2.4.10 — Servant: Berserker (*Lancelot*)
* **Deliverables:** Wire *Mad Enhancement (C)* (2t combat activation `+120 STR / +100 AGI / +10% DMG` + `15 Mana/t` drain), *Knight of Owner* (`Phase 2`, `Self`, 3 weapon modes: Pillar / Lamppost Range 5 / Car 180 Shield), *For Someone's Glory* (`-20%` enemy Notebook speed), *Relentless Fury* (`Phase 2`, `Self`, ignore ZoC + `-25%` dmg), *Crushing Blow* (`Phase 4`, `Single`, Stun 1t + `2.5×` Bounded), and *Arondight* (`Phase 2`, `Self`, `STR/END/AGI → 960` for 3t, disables *For Someone's Glory*).
* **Manual & Visual Verification:** Test Mad Enhancement activating on hit/taken, all 3 Knight of Owner modes, Crushing Blow Stun, and Arondight `960` stats in HUD.

#### Subphase 2.4.11 — Servant: Extra (*B.B.*)
* **Deliverables:** Wire *Self-Modification (EX)* (`-1t` CC/Debuff duration, min 1t), *Domina Coronam* (Start of Day `-10%` rival Base & Servant Notebook in same district), *Ten Crowns* (`Phase 2`, `Self + Master`, Cleanse + Heal), *Aurea Poculum* (`Phase 4`, `Tile Area 3×3`, random Silence / Slow `-2 Mov` / `40 Mana` drain), *Bug Injection* (`Phase 2`, `Tile / Shop`, hidden trap revealing trespasser 2t), and *C.C.C.* (`Phase 4`, `Tile Area 5×5`, shuffle hit enemy positions + `120 Mana` drain).
* **Manual & Visual Verification:** Test `Domina Coronam` reducing `-10%` on Day rollover, Ten Crowns cleanse, Aurea Poculum debuffs, Bug Injection reveal, and C.C.C. position shuffle.

#### Subphase 2.4.12 — 7-Player Lobby & Hidden Blind Pick
* **Deliverables:** 7-slot Lobby with `20s` hidden Blind Pick + collision tiebreaker (only losing duplicates repick) and guaranteed `7/8` distinct Servant classes.
* **Manual & Visual Verification:** Fill a 7-player room (tabs + test bots), force a duplicate pick, verify hidden resolution and 7 distinct Servant classes.
* **Debug Tool:** **"Fill Empty Lobby Slots with Test Bots"** button.

---

### Phase 2.5 — Handcrafted Living Citizens (`160` Custom NPCs · `20` per Sector)

> **Design Rule:** Every single one of the **`160` city NPCs** is handcrafted individually in `packages/shared/src/data/npcs/sector_01.json` .. `sector_08.json` — **zero generic filler**. Each citizen profile carries:
> * **Identity:** **Name** *(printed verbatim in Newspaper Stand obituaries upon permanent death)*, **Age**, **Birthplace**, **Job**, and **Hobby**.
> * **Multi-District Custom Route:** Every NPC follows an authored **24-turn daily schedule** visiting **at least `3` and at most `4` districts** over the course of each day *(e.g., Home → Workplace → Daytime Shop/Hobby → Evening Transit/Hangout → Return Home)* via custom waypoints and Daytime Public Transit links.
> * **Living Shopkeepers & Shift Workers:** The staff operating all **8 interactive shops** (Diner barista, Black Market dealer, Shrine attendant, Informant Bar bartender, Boutique stylist, Church priest/clergy, Florist, and Arcane Jeweler) are **real handcrafted citizens** from the `160`-NPC roster — they commute to work, stand behind their shop counter during their shift (enabling **`[E]`** shop interaction when adjacent), walk home/around `3–4` districts off-shift, and are subject to permanent death.

#### Subphase 2.5.0 — Handcrafted Citizen Schema & Multi-District Routine Runner
* **Deliverables:** Strict JSON schema + automated unit tests validating all citizen fields (`name`, `age`, `birthplace`, `job`, `hobby`, `routine[]`) and enforcing the **`3–4` distinct districts per day** rule, plus multi-district schedule interpolation across the 24-turn Day/Night clock.
* **Manual & Visual Verification:** Inspect sample handcrafted citizens crossing sector boundaries on foot and via Daytime Public Transit while checking their profile & obituary integration.
* **Debug Tool:** **"Inspect NPC Profile & Daily Route"**, **"Draw NPC Multi-District Path (3–4 Sectors)"**, and **"Fast-Forward 24h Routine"** in `DevPanel (F9)`.

#### Subphase 2.5.1 — Sector 01 Citizens: Commercial Center (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens residing/anchored in **Commercial Center** with custom profiles and `3–4` district daily routes.
* **Manual & Visual Verification:** Follow several Sector 01 citizens across a simulated 24-turn cycle verifying `3–4` district coverage and Newspaper name display on permanent death.

#### Subphase 2.5.2 — Sector 02 Citizens: Industrial District (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored in **Industrial District** *(workers, shift engineers, dock/factory contractors who commute out of the zero-traffic core across `3–4` sectors)*.
* **Manual & Visual Verification:** Verify all 20 profiles pass `3–4` district validation and traverse cleanly across neighboring sectors.

#### Subphase 2.5.3 — Sector 03 Citizens: Park & Temple (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored near **Park & Temple** *(groundkeepers, hikers, shrine visitors, retirees respecting the zero-traffic hidden Shrine wing)*.
* **Manual & Visual Verification:** Verify all 20 profiles and their `3–4` district routes in-browser without entering restricted zero-NPC shrine rooms.

#### Subphase 2.5.4 — Sector 04 Citizens: Bohemian District (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored in **Bohemian District** *(musicians, late-shift bartenders, night-owl artists supporting legitimate Night NPC activity across `3–4` districts)*.
* **Manual & Visual Verification:** Verify Day vs. Night schedule handoffs and `3–4` district patrols visually.

#### Subphase 2.5.5 — Sector 05 Citizens: Shopping Mall (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored in **Shopping Mall** *(boutique clerks, couriers, shoppers visiting `3–4` sectors across the 24-turn day)*.
* **Manual & Visual Verification:** Inspect NPC crowd density inside Mall rush hours and multi-district commutes.

#### Subphase 2.5.6 — Sector 06 Citizens: Church Hill (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored in **Church Hill** *(clergy staff, students, cemetery visitors, hill residents traveling across `3–4` districts)*.
* **Manual & Visual Verification:** Verify profiles, `3–4` district routes, and safe pathing around Church neutral zone doors.

#### Subphase 2.5.7 — Sector 07 Citizens: Residential District (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored in **Residential District** *(families, commuters, Florist patrons dispersing from home neighborhoods to `3–4` districts every morning)*.
* **Manual & Visual Verification:** Track morning departure and evening return curves across all 20 households.

#### Subphase 2.5.8 — Sector 08 Citizens: Harbor / Docks (`20` Handcrafted NPCs)
* **Deliverables:** Hand-author all **20** named citizens anchored in **Harbor / Docks** *(dockhands, ferry commuters, night inspectors crossing the bay and visiting `3–4` districts daily)*, completing all **`160/160`** custom city residents.
* **Manual & Visual Verification:** Run full `160`-NPC city simulation verifying `60 FPS`, zero stuck waypoints, `3–4` district validation across every citizen, and mixed Newspaper Stand obituaries.

---

### Phase 2.6 — Universal NPC Combat Lethality, Overhauled Front-End & Synchronized Match Start

#### Subphase 2.6.1 — Universal NPC Lethality Across All Master & Servant Skills
* **Deliverables:** Audit and wire every offensive Master skill, Servant skill, Noble Phantasm, basic attack, single-target/AoE/Line ability, trap, and persistent damage zone so any living active civilian NPC caught by a Master or Servant skill (outside the neutral Church safe zone) can be killed permanently, feeds into Newspaper Stand obituaries without revealing NPC vs. Master identity, and respects Daytime Secrecy civilian-witness LOS checks.
* **Manual & Visual Verification:** Target and strike active civilian NPCs with diverse Master and Servant skills (melee, ranged, AoE, line, traps, NPs) confirming permanent death, Newspaper obituary entries, and Daytime Secrecy witness behavior.
* **Debug Tool:** **"Spawn Target Civilian NPC Cluster"** button in `DevPanel (F9)`.

#### Subphase 2.6.2 — Main Menu Overhaul (Play, Index, Settings & Tutorial)
* **Deliverables:** Rebuild and elevate the game's Main Menu with cohesive Fate-inspired visual presentation and 4 clear primary options: **Play** (create/join/reconnect match flow), **Index** (interactive compendium of Masters, Servants, skills, items, and game rules), **Settings** (audio/SFX, graphics/camera preferences, and controls persisted in `localStorage`), and **Tutorial** (interactive onboarding/rules guide launchable directly from the Main Menu).
* **Manual & Visual Verification:** Navigate all 4 Main Menu options (`Play`, `Index`, `Settings`, `Tutorial`), inspect character/item entries in Index, toggle and reload Settings confirming persistence, and open/close the Tutorial cleanly.
* **Debug Tool:** **"Return to Main Menu"** & **"Reset Saved Settings"** controls in `DevPanel (F9)`.

#### Subphase 2.6.3 — Visual Lobby Overhaul
* **Deliverables:** Visually redesign and rebuild the Lobby screen for room creation, joining by room code, reconnect-token resume, and loadout/set browsing with polished Fate-styled cards, clearer slot feedback, and responsive layout across desktop resolutions.
* **Manual & Visual Verification:** Create a room, join from a second tab via room code, inspect loadout cards and player slots, and verify clean responsiveness from `1280×720` to `1920×1080`.
* **Debug Tool:** **"Preview Lobby States (Host / Guest / Full 7-Slot)"** helper in `DevPanel (F9)`.

#### Subphase 2.6.4 — Room Waiting Room, Host 5s Countdown, Loading Screen & Universal Match Start
* **Deliverables:** Universalize match entry across the room by replacing per-player manual *"Enter Map"* clicks with a dedicated in-room **Waiting Room** showing live connected players, Host crown/controls, and individual `Ready` toggles. Once **all connected players are Ready** and the **Host clicks Start**, `MatchRoomDO` triggers an authoritative synchronized **5-second countdown** (`5 → 0`) visible to everyone in the room, transitions into a dedicated **Loading Screen** (initializing map, shaders, and initial player snapshot), and launches **all players into the live map simultaneously**.
* **Manual & Visual Verification:** Connect 2+ browser tabs into one room, verify Host cannot start until every player clicks Ready, start the match, confirm all tabs count down `5..4..3..2..1` in sync, display the Loading Screen, and enter the map together without individual *Enter Map* clicks.
* **Debug Tool:** **"Force All Players Ready"** & **"Skip / Replay 5s Start Countdown & Loading Screen"** buttons in `DevPanel (F9)`.

---

### Phase 2.7 — Visual Overhaul, Art Polish & UX/HUD Craft

> **Visual Goal:** Dedicate an entire pass solely to upgrading visual fidelity, animations, VFX, iconography, UX clarity, and HUD presentation across all systems built in Phases 2.1–2.6 before endgame escalation and deploy.

#### Subphase 2.7.1 — City & Environment Visuals (`Cidade`)
* **Deliverables:** Rich 2.5D tilesets for all **8 distinct sectors**, ambient props (streetlamps, benches, vending machines, shrine torii, neon signs, harbor cranes), animated water/bay shaders, Dynamic Day/Night atmospheric lighting tints, and smooth interior/roof cutaway polish.
* **Manual & Visual Verification:** Walk/transit through every district across Day and Night cycles confirming visual distinction, animated props, lighting transitions, and clean 3-layer depth sorting.
* **Debug Tool:** **"Preview Sector Lighting & Props"** selector (`Day / Sunset / Night / Interiors`) in `DevPanel`.

#### Subphase 2.7.2 — Servant Sprites & Animations (`Servos`)
* **Deliverables:** Bespoke 2D standee/paper sprite sets and multi-pose frames (idle, move, cast/attack, hit) for all **8 Set 01 Servants**, unique Class silhouettes (`CLASS` state), menacing animated `HIDDEN` shadow aura, and visual toggles (*Invisible Air* wind sheath, *Golden Armor*, *Materialize / Spirit Form* shimmer).
* **Manual & Visual Verification:** Inspect all 8 Servants in both `HIDDEN`, `CLASS`, and `REVEALED` Fog states plus idle/attack/toggle animations directly on the 2.5D canvas.
* **Debug Tool:** **"Servant Sprite Pose & Fog State Showcase"** cycler in `DevPanel`.

#### Subphase 2.7.3 — Handcrafted NPC & Master Sprites (`NPCs`)
* **Deliverables:** Distinct 2D wardrobe, hair, hat, and accessory combinations matching all **160 handcrafted citizens** and **7 Master** disguises, smooth walk/sprint animations (`⚡` tells), sleeper/corpse visual states, and live Boutique disguise-swap appearance transitions.
* **Manual & Visual Verification:** Inspect crowded streets with mixed Citizens and disguised Masters verifying crisp differentiation, walk/sprint motion cues, and Boutique outfit swaps.
* **Debug Tool:** **"NPC & Master Disguise Wardrobe Inspector"** in `DevPanel`.

#### Subphase 2.7.4 — Custom Skill, Passive & Noble Phantasm Icons (`Skills Icon`)
* **Deliverables:** Dedicated illustrated/vector icon suite replacing placeholder text slots across every **Master Passive & Skill**, **Servant Passive, Skill & Noble Phantasm**, **Basic Strike**, **Command Seal**, **3 Investigation Circular Buttons**, and shop/inventory consumables, complete with cooldown sweeps and lock/seal overlays.
* **Manual & Visual Verification:** Browse every Master/Servant kit in the Character Sandbox and live bottom hotbar confirming unique, high-contrast artwork per skill and crisp cooldown/sealed states.
* **Debug Tool:** **"Skill & Icon Atlas Sheet"** gallery toggle in `DevPanel`.

#### Subphase 2.7.5 — Combat, Magic & Tactical VFX (`VFX`)
* **Deliverables:** Animated PixiJS VFX for combat skills and map hazards (*Excalibur* beam, *Gate of Babylon* golden portals & sword volleys, *Enkidu* binding chains, *Strike Air* wind cone, *Origin Bullet* tracer, *C4* detonation, *Bounded Field* arcane runes & shatter pulse), floating damage/crit/shield/status popups, and crisp **ZoC** / **Tether** / **AoE** ground shaders.
* **Manual & Visual Verification:** Trigger every skill archetype and trap using `Force Hit` / `Force Crit` and confirm synced spell projectiles, impacts, floating combat text, and `60 FPS` cleanup.
* **Debug Tool:** **"VFX Trigger Playground"** (one-click spell/impact preview at target tile) in `DevPanel`.

#### Subphase 2.7.6 — UI Polish & Visual Identity (`UI`)
* **Deliverables:** Cohesive Fate-inspired ornamental frames, serif/mono typography hierarchy, textured cards, and refined visual craft across **Lobby**, **Hidden Blind Pick**, **Investigation Notebook Dossier**, **Inspect Master/Servant Kit** panels, **8 Interactive Shops**, **Newspaper Stand** broadsheet layout, and **Endgame Summary**.
* **Manual & Visual Verification:** Open and step through every modal, drawer, shopfront, and Newspaper Stand front page verifying consistent contrast, framing, and zero layout clipping.
* **Debug Tool:** **"Open Any UI Screen / Theme Check"** quick-launcher in `DevPanel`.

#### Subphase 2.7.7 — UX Ergonomics & Player Feedback (`UX`)
* **Deliverables:** Intuitive tactical targeting cursors with invalid-target tooltips, clear Turn-Phase resolution banners & scrollable Combat Log feed, non-intrusive counter-intel alerts (`"You are being watched"`), contextual hotkey hints, subtle SFX/audio-visual confirmations, and accessibility/readability polish across resolutions.
* **Manual & Visual Verification:** Complete full multi-turn combat & investigation loops using mouse-only and keyboard-only workflows confirming zero ambiguity about costs, ranges, errors, or turn outcomes.
* **Debug Tool:** **"Simulate UX Toast / Alert / Phase Banner Stack"** trigger in `DevPanel`.

#### Subphase 2.7.8 — In-Match HUD Refinement (`HUD`)
* **Deliverables:** Final visual/ergonomic integration pass across all fixed HUD clusters: **BottomActionHud** (Master & Servant HP/Mana/Stamina/Shield/Ammo/Status bars), **3 Circular Investigation Buttons** centered directly above the HP/Mana HUD, **Contextual Action Strip**, **QuickDrawersHud** (`N`/`M`/`I`), **TurnControlHud** (`READY` ring + `3 Command Seals`), **ProximityChatHud** (`[5t]`/`[2t]`), and **Top-Center War Clock + `¥` Currency** bar — ensuring zero overlap from `1280×720` to ultrawide.
* **Manual & Visual Verification:** Verify HUD ergonomics side-by-side at `1280×720`, `1920×1080`, and narrow split windows with all alerts, targeting banners, and chat drawers open.
* **Debug Tool:** **"HUD Bounds & Safe-Area Grid Overlay"** toggle in `DevPanel`.

---

### Phase 2.8 — Endgame Escalation (Days 10–14), Tutorial, Lazy Assets & $0 Production Deploy

#### Subphase 2.8.1 — Days 10, 12 & 14 Escalation Events + Victory Screen
* **Deliverables:** **Day 10** permanent district count/known roster on City Map; **Day 12** Grail district announcement + universal LOS highlight; **Day 14 Night** `-15% Max HP/Mana` per turn outside Grail district (Master & Servant) + end-of-war summary screen.
* **Manual & Visual Verification:** Jump to Days 10, 12, and 14 Night confirming District Map counts, universal highlights, and out-of-district drain.
* **Debug Tool:** **"Jump to Day 10"**, **"Jump to Day 12"**, and **"Jump to Day 14 Night"** buttons.

#### Subphase 2.8.2 — In-Game Interactive Tutorial, Reconnection Guide & Polish
* **Deliverables:** Lightweight, skippable **In-Game Onboarding Tutorial & Help Drawer (`?` / `H`)** covering core rules (Day/Night `24-turn` cycle, Exploration vs. Combat movement, 3-Layer Vision, Notebook `Hidden/Class/Servant`, Bounded Fields, Sleep ambushes, and Proximity Chat) plus a dedicated **Session & Reconnection Guide** explaining clearly how to save and use the **Reconnect Token** and **Reconnect Link** to resume a `2–3h` match without losing progress.
* **Manual & Visual Verification:** Open the tutorial from both the Lobby and in-match HUD, step through every section (including the Reconnect Token/Link walkthrough), dismiss it, and confirm it can be reopened anytime via the Help button.
* **Debug Tool:** **"Reset Tutorial Seen Flag"** button in `DevPanel`.

#### Subphase 2.8.3 — Single-Browser Anti-Multi-Boxing Guard & Hidden Dev Test Mode
* **Deliverables:** Block a single browser from joining or controlling 2 different characters in the same lobby/match once multi-tab self-testing is complete: enforce a persistent browser `clientInstanceId` (`localStorage` + `BroadcastChannel` tab-lock) validated authoritatively on join inside `MatchRoomDO` (rejecting any 2nd distinct player join from the same browser while preserving legitimate `reconnectToken` reconnection to the *same* character). Include a **hidden Dev/QA multi-tab bypass** strictly gated behind `ENABLE_DEBUG_TOOLS=true` / non-production server configuration (completely disabled and stripped from production builds so players cannot cheat, while allowing future character/set testing).
* **Manual & Visual Verification:** Confirm Tab 2 in the same browser cannot join the same room as a 2nd character when production guards are active, verify legitimate Reconnect Token resume still works, and verify the hidden local/dev bypass re-enables multi-tab character testing.
* **Debug Tool:** Hidden **`ALLOW_MULTI_TAB_TEST`** server-gated dev mode (disabled/stripped when `ENABLE_DEBUG_TOOLS=false`).

#### Subphase 2.8.4 — On-Demand Sprite Lazy Loading, Audio & $0 Cloudflare Deploy
* **Deliverables:** Lazy sprite fetching on reveal, lightweight SFX/ambience obeying sleep mute, production build with `ENABLE_DEBUG_TOOLS=false`, and live deploy to **Cloudflare Pages** + **Cloudflare Workers/Durable Objects** ($0 tier).
* **Manual & Visual Verification:** Playtest across public Cloudflare URL on multiple devices, confirm `DevPanel` is disabled, test mid-match reconnect, and verify via Network tab that unrevealed Servant sprites are never pre-downloaded.
* **Debug Tool:** *(Disabled in production; staging/local only: WebSocket packet-size & texture-memory monitor).*
