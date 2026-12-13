# Core Systems (Part 2) — Combat, Terrain, NPCs, Daytime Taboo & Economy

> **Purpose:** Modular specification of combat/scaling math, 3-layer hierarchical visibility, NPC routines & permanent deaths, Newspaper Stands, Daytime combat penalty, inventory, and the 8 interactive shops. Referenced by [GDD.md](../GDD.md).

---

## 1. Combat, Damage, Terrain & Elimination

### A. Simultaneous Turn Resolution Order (`30s` or Ready Check)
When the timer expires (or all living players click "Ready"), the server resolves actions in this fixed 4-phase order:
1. **Phase 1 — Reactions & Command Seals:** Command Seals, Reaction skills (e.g., *Instinct*, *Enkidu* AGI check, *C4* detonation), emergency Servant materialization/dismissal.
2. **Phase 2 — Buffs, Utility & Bounded Fields:** Shields, toggles (*Invisible Air*), investigation/Notebook actions, base construction/upgrades, consumable items.
3. **Phase 3 — Movement:** Masters, Servants, Summons, and NPCs move simultaneously. Same-tile collisions break ties by higher `AGI` *(secondary tiebreak: shorter distance moved)*.
4. **Phase 4 — Attacks, Offensive Skills & Noble Phantasms:**
   * **Skillshots / AoE / Long-Range (`Range > 2`) / NPs:** Target **fixed ground tiles** or **ranged single targets**. If a target moves out of the targeted tile or area during Phase 3, it triggers the **Ranged Movement Evasion (`1d100 < AGI`)** check.
   * **Basic Melee Attacks & Close Engagement Skills (`Range 1–2`):** Lock onto the **target entity** if within engagement range at the end of movement (preventing frustrating air-whiffs in simultaneous turns).

#### Reaction Attribute Checks (`1d100 < Attribute`) & Ranged Movement Evasion
* **Universal Reaction Roll Model:** Whenever a Reaction-phase or reactive attribute test is triggered, the tested unit rolls **`1d100`** (`1–100`) and **succeeds strictly when `roll < Attribute`**. Masters use their native `1–100` attribute scale; Servants normalize their `0–1000` attribute via `round(Stat ÷ 10)`.
* **Enkidu (Chains of Heaven):** Target rolls **`1d100 < Target AGI`**.
  * **Success:** Target completes its Phase 3 movement normally and is struck & **Rooted (`2t`)** at its final destination.
  * **Failure:** Target is struck & **Rooted (`2t`)** immediately in **Phase 1 (Reaction)**, canceling its Phase 3 movement and mobility skills (such as *Mana Burst Leap*).
* **Ranged Attack Movement Evasion (`Range > 2`):** Applies to all ranged offensive attacks (single-target ranged attacks, `TILE_AREA` skillshots, and `LINE` skillshots/NPs). If a unit was targeted or inside the attack's area before moving and moves out of that tile/area during Phase 3, it rolls **`1d100 < Target AGI`**:
  * **Success:** Moves normally and evades the attack (`0` damage, no status effects).
  * **Failure:** Suffers the attack's damage and effects despite moving out of the area.
* **Dual-Player Visual Notification:** Whenever a Reaction attribute check or ranged evasion resolves, **both the attacker and defender** receive a timed visual notification (`~6 seconds`, redacted per Fog of Knowledge) explaining the roll and outcome.

#### Movement Scaling — Exploration vs. Tactical Combat
To keep city-wide traversal brisk across the `96×96` grid while preserving tight, deliberate positioning during fights, movement automatically switches between two modes per team:

| Mode | Trigger Condition | Master Normal / Sprint | Servant Move | Civilian NPCs |
|---|---|---|---|---|
| **Exploration Mode** *(Out of Combat)* | No enemy Servant in LOS, not in enemy ZoC, and no combat damage dealt/taken in the past **`2 turns`**. | **`10 tiles`** / Sprint **`18 tiles`** *(Stamina cost)* | **`2×` base combat `MOV`** *(within Tether Range)* | **`9–11 tiles/turn`** *(matches Master walk)* |
| **Tactical Combat Mode** | Enemy Servant in LOS, inside enemy ZoC, or within **`2 turns`** of dealing/taking combat damage. | **`5 tiles`** / Sprint **`10 tiles`** *(Stamina cost)* | **`1×` base combat `MOV`** *(Saber `6`, Lancer `7`, Archer `6`, Rider `9`, Caster `4`, Assassin `7`, Berserker `7`, B.B. `6`)* | **`9–11 tiles/turn`** *(panicked/ambient)* |

* **In-Game Day Clock (`24 Turns/Day`):** **`10` Day turns** (`06:00–18:00`, `72 min` each) + **`14` Night turns** (`18:00–06:00`, `~51 min` each). Newspaper obituaries record the exact `HH:MM` clock timestamp of every death.

### B. Hit Chance, Critical & Mitigation Formulas
* **Final Hit Chance:**
  `Final_Hit = clamp(Attacker_Hit - Target_Dodge + Terrain_Mod, 20%, 98%)`
  *(Bypassed by guaranteed-hit effects such as ambushing a sleeping target).*
* **Critical Hits:**
  * Base Crit Chance: **`5%`** (Masters) | **`(LCK ÷ 50)%`** (Servants).
  * Standard Multiplier: **`1.5×`** *(sleeping target: **`2.0×`** guaranteed)*.
* **Damage Mitigation via `END` (Endurance):**
  * **Masters:** `END_Reduction = END × 0.20%` *(max `20%` at `END 100`; e.g., Kirei `END 80` = `16%`)*.
  * **Servants:** `END_Reduction = END × 0.025%` *(max `25%` at `END 1000`; e.g., Iskandar `END 790` = `~20%`)*.
* **Final Damage Formula:**
  `Final_Damage = max(1, round((Raw_Damage × Crit_Mult × Entity_Mult) × (1 - END_Reduction) × (1 - Other_Reductions)))`
  *(Shields absorb damage before HP; overflow spills into HP).*

### C. Asymmetric Scaling: Master vs. Servant (`Entity_Mult`)
| Interaction | Multiplier | Balance Goal |
|---|---|---|
| **Servant → Servant** | **`100%`** | Tactical duels lasting `4–7 turns`. |
| **Master → Master** | **`100%`** | Lethal skirmishes lasting `3–5 turns`. |
| **Servant → Master** | **`100%`** | Extreme lethality (`1–2` hits kill an exposed Master), forcing cover, interiors, and Servant bodyguarding. |
| **Master → Servant** | **`50%`** *(default)* | Ordinary weapons barely scratch Servants. **Exception:** High-mystery spells (*Jewel Burst*, *Origin Bullet*, *C4*, *Bajiquan*) and **Anti-Servant** Black Market weapons deal **`75%–100%`**. |

### D. Terrain, 3 Height Layers (Hierarchical Vision) & Zone of Control (ZoC)
* **Hierarchical Vision Rule (Isometric/Oblique):**
  * **Layer 0 *(Base — Streets & Ground Interiors)*:** Sees **Layer 0 only** *(ground units **cannot see** units on Layer 1 or Rooftops)*.
  * **Layer 1 *(Mid — 2nd Floor, Balconies & Overpasses)*:** Sees **Layer 1 and Layer 0** below *(cannot see Rooftops)*.
  * **Layer 2 *(Top — Rooftops)*:** Sees **all layers below** (**Layer 2, Layer 1, and Layer 0**).
* **Rooftop Elevation Bonuses (Layer 2):**
  * **`+3 tiles`** line-of-sight vision radius;
  * **`+2 Range`** on ranged attacks/skills (`AIM`);
  * **`+10% Hit`** against targets on lower layers;
  * **Fall Damage:** Being pushed off a Rooftop (*Bajiquan*, *Strike Air*, *Gordius Wheel*, *Pillar*) deals **`+35` flat physical damage** *(ignores `END`)*.
* **Interiors (Enterable Buildings):**
  * Roofs hide interior units from outsiders (roof fades only for players inside; external sight is limited to open doors, adjacent windows, or sensors).
  * Shots passing through windows/doors incur **Partial Cover (`-15% Hit`)**.
* **Zone of Control (ZoC):** The `4 orthogonal tiles` adjacent to a materialized enemy Servant (or Gilles's Horrors) on the same layer. Attempting to leave ZoC requires passing an **Agility Escape Test** against the holding opponent (`1d100 < clamp(50 + Escaper_AGI - Holder_AGI + FailedAttempts × 15, 5, 98)`, with Servant `AGI` normalized `÷ 10` onto the Master `1–100` scale). Each failed escape attempt locks the unit in place and makes the next attempt **`+15` points easier** *(bypassed automatically by disengage/teleport/Calculated Retreat skills)*.

### E. Death, Elimination & Loot
* **Master HP = `0`:** Immediate team elimination; player leaves the match. *(Thematic exception: **Gilgamesh** with *Independent Action A* survives for **1 posthumous turn** for a final vengeance strike, though the team is already eliminated and cannot win).*
* **Servant HP = `0`:** Immediate team elimination; player leaves the match.
* **Kill Loot:** The killer receives **`50%` of the defeated team's current currency (`¥`)**; the defeated Master's inventory items/ammo drop onto the death tile for pickup.
* **Holy Grail Progress:** Each slain Servant fills `1/6` of the Grail. The last surviving team wins before Day 14 ends.

---

## 2. NPCs, Disguises & Daytime Combat Taboo

### A. Population, Routines & Permanent Deaths
| Phase | NPCs per District | Map Total (`8` districts) | Behavior |
|---|---|---|---|
| **Day** | **`20 NPCs`** + players | `160 NPCs` | Lightweight civilian routines (Home → Work, Mall, Diner, Church, Florist, Public Transit). |
| **Night** | **`3 to 5 NPCs`** + players | `24 to 40 NPCs` | Night-shift workers, Bohemian District patrons, Harbor staff *(enables Ryuunosuke's *Night Hunt* without cluttering night combat)*. |

* **Civilian Speed:** NPCs move **`9 to 11 tiles/turn`** along pre-defined waypoints — matching a Master's out-of-combat Exploration walking speed of **`10 tiles/turn`**.
* **Handcrafted Citizen Profiles *(Full Game — State 2)*:** All **`160` NPCs** (`20` per sector, authored across dedicated per-sector phases) possess an individual **Name, Age, Birthplace, Job, Hobby, and Custom Daily Routine**, traversing **at least `3` and at most `4` districts** over the course of each 24-turn day *(State 1 MVP uses `20` test-route NPCs inside Sector 01)*.
* **Permanent NPC Deaths:** Any NPC killed during the match *(by Ryuunosuke's Night Hunt or collateral AoE/NP damage)* is **permanently removed** for the remainder of the match.

### B. Blending In & Newspaper Stands
* Every Master starts with a **random civilian sprite** drawn from the exact same pool as NPCs.
* **Civilian Posture:** A Master walking normally in Exploration Mode (**`≤ 10 tiles/turn`**, no Sprint, no spellcasting, Servant dismissed in Spirit Form) is visually indistinguishable from an NPC.
* **Organic Suspicion Cues:** **Sprinting (`18 tiles` out of combat / `10 tiles` in combat)**, entering zero-NPC venues (**Black Market** and hidden **Shrine** wing), wandering isolated alleys at night, or standing near a materialized Servant creates natural tells for rivals to spend *Investigate People*.
* **Newspaper Stands (`1` per district — `8` total):**
  * At the **start of every Day**, every Newspaper Stand updates with the **Name, Location (Sector), and Time** of **all NPCs and Players killed** in the previous cycle.
  * **No NPC vs. Player Distinction:** The paper treats all victims identically as civilians, printing the **chosen Master Name** for slain players. Rivals who already unlocked a target's name (`50%` Notebook) can confirm Master kills via the paper; others must deduce whether a death was an eliminated Master, collateral damage, or *The Serial Killer*'s trail.

### C. Daytime Combat Penalty *(Absolute Rule)*
* **Trigger:** **ALWAYS fires** whenever any team deals offensive damage or uses an offensive skill against another team during **Daytime** *(does not require an NPC witness in LOS)*.
* **Immediate Consequences:**
  1. **Global Alert (`"Breach of Magecraft Secrecy!"`):** Marks the aggressor's exact last known position on **all 7 players' maps** for **`3 turns`**;
  2. **Notebook Exposure:** Both **Master** and **Servant** Notebook bars for the aggressor instantly jump **`+35%` (`+350 pts`)** for **every** rival player;
  3. **Repeat Offense:** Breaking Daytime secrecy a second time automatically generates a **Church Seal Contract** against the offender.

---

## 3. Economy, Inventory & 8 Interactive Shops

### A. Currency (`¥`) & Income
* **Starting Funds (Day 1):** **`¥ 300`** *(Tokiomi `+30%`: `¥ 390`)*.
* **Daily Stipend (start of every Day):** **`¥ 150`** *(Tokiomi `+30%`: `¥ 195`)*.
* **Merit Bonuses:**
  * Reaching `100%` on a rival Master or identifying a Servant's True Name: **`+¥ 100`**;
  * Completing a Church Seal Contract: **`+¥ 200`** + **`+1 Command Seal`**;
  * Eliminating a rival team: **`50%`** of their current funds.

### B. Master Inventory
* **1 Equipped Weapon Slot** *(archetype starter weapon or Black Market firearm/blade)*.
* **4 Consumable / Tactical Item Slots** *(stackable up to `3` per slot)*.
* **Base Materials Pouch** *(separate slot storing Bounded Field Kits without consuming combat slots)*.

### C. Catalog of the 8 Interactive Shops

| # | Sector & Shop | NPC Traffic | Items / Services & Prices |
|---|---|---|---|
| **1** | **Commercial Center** — *Diner / Café* | High *(Safe)* | • **Quick Meal (`¥ 60`):** Instant `+60 HP` and `+40 Stamina` for Master.<br>• **Takeout Snack (`¥ 80`):** Consumable (`+50 HP` and `+35 Stamina`). |
| **2** | **Industrial District** — *Black Market* | **Zero *(High Risk)*** | • **Tactical Pistol (`¥ 180`):** Weapon Range `5`, Damage `40` (`AIM`; follows **Ranged Evasion `1d100 < Target AGI`**).<br>• **Sniper Rifle (`¥ 300`):** Weapon Range `8`, Damage `60` (`AIM`, `+10%` on Rooftop; follows **Ranged Evasion `1d100 < Target AGI`**).<br>• **Anti-Servant Runic Dagger (`¥ 260`):** Weapon Range `1`, Damage `35 + 40% STR` (**`100%`** damage vs Servants!).<br>• **Arcane Mine (`¥ 120`):** Plant on tile (`Range 1`); `65` magic damage + `[CC: Rooted 1t]`.<br>• **Smoke Grenade (`¥ 90`):** Blocks LOS in `3×3` area for `2 turns`.<br>• **Special Ammo:** `+1 Origin Bullet (¥ 150)` \| `+1 C4 Charge (¥ 110)` \| `+3 Black Keys (¥ 80)`. |
| **3** | **Park & Temple** — *Shrine / Spiritual Clinic* | **Zero *(High Risk)*** | • **Spiritual Purification (`¥ 120`):** Restores `35% Servant HP`.<br>• **Ether Infusion (`¥ 120`):** Restores `40% Servant Mana`.<br>• **Full Restoration (`¥ 220`):** Restores `50% HP + 50% Mana` to Servant and cleanses debuffs. |
| **4** | **Bohemian District** — *Informant Bar* | Low *(Moderate)* | • **Sector Rumor (`¥ 90`):** Pick 1 sector; reveals how many Masters entered in the last `6 turns` and whether an active Bounded Field exists there *(without revealing the building)*.<br>• **Target Dossier (`¥ 160`):** Pick 1 previously spotted team; grants **`+15%` (`+150 pts`)** to their Master or Servant Notebook bar. |
| **5** | **Shopping Mall** — *Boutique / Salon* | High *(Safe)* | • **Disguise Swap (`¥ 140`):** Randomizes the Master's sprite to a new NPC appearance. For rivals who had `100%` (highlight) on you, drops their Master bar back to **`65%`** *(removes visual highlight while preserving your discovered name)*. |
| **6** | **Church Hill** — *Church (Mediator)* | High *(Safe)* | • **Neutral Zone:** Combat disabled inside the Church.<br>• **Seal Contracts (`Free`):** Accept bounties on campers/offenders (`+1 Seal` + `¥ 200`).<br>• **Protective Blessing (`¥ 100`):** Cleanses Master debuffs + `+10%` damage resist for `4t`.<br>• **Black Keys (`Free` for Kirei).** |
| **7** | **Residential District** — *Florist / Alchemy* | High *(Safe)* | • **Bounded Field Kit Lv. 2 (`¥ 140`):** Upgrades base to `400 HP`.<br>• **Bounded Field Kit Lv. 3 (`¥ 240`):** Upgrades base to `800 HP`.<br>• **Bounded Field Kit Lv. 4 (`¥ 380`):** Upgrades base to `1200 HP`.<br>• **Portable Arcane Alarm (`¥ 100`):** Consumable; places a hidden trip-sensor on 1 door/corridor alerting the Master if triggered. |
| **8** | **Harbor / Docks** — *Arcane Jeweler* | Low *(Moderate)* | • **Mana Jewel (`¥ 120` \| Tokiomi `¥ 90`):** Consumable storing `120` portable Mana (usable in battle or for *Jewel Burst*).<br>• **Pawn Counter:** Sell looted items for `50%` of base value. |
