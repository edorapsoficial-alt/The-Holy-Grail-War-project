# Set 01 — Fate/Zero Servants (+ B.B. Extra)

> **Purpose:** Modular catalog of the 8 initial Servants (1 per class: the 7 from *Fate/Zero* + **B.B.** as Extra). Each 7-player match randomly assigns **7 distinct classes** out of the 8 available (always leaving 1 class out for unpredictability). Future sets will live in separate files inside `docs/sets/`.

---

## 1. General Servant Rules

### Variable Stat Pool & Rank Scale (`0–1000`)
* Unlike Masters (fixed 300-point pool), **Servants use variable pools** balanced around kit power, Mana upkeep, and drawbacks.
* Same 18-tier rank scale (`E-` to `S+`) as Masters, scaled `10×`:

| Tier | Range | Tier | Range |
|---|---|---|---|
| **E- / E / E+** | `1–50` / `51–110` / `111–160` | **B- / B / B+** | `481–540` / `541–590` / `591–650` |
| **D- / D / D+** | `161–210` / `211–270` / `271–320` | **A- / A / A+** | `651–720` / `721–790` / `791–850` |
| **C- / C / C+** | `321–370` / `371–430` / `431–480` | **S- / S / S+** | `851–900` / `901–950` / `951–1000` |

### Base Status, Tertiary Stats & Scaling Formulas
* **Base:** `300 HP` | `300 Mana`
* **Max HP:** `300 + (END × 1.0)`
* **Max Mana:** `300 + (MANA × 0.8)`
* **Melee Hit:** `85% + (STR ÷ 45)%`
* **Ranged Hit:** `82% + (AIM ÷ 40)%`
* **Dodge:** `3% + (AGI ÷ 50)%`
* **Crit / CC Resist:** `(LCK ÷ 50)%`
* **Master–Servant Tether Range (Tertiary Stat):** Base limit **`15 tiles`** *(modified by class/passive)*. Crossing this limit increases Mana upkeep progressively by **`+50%` per 5 extra tiles**.
* **Movement Mode Scaling:** Listed Servant `Mov` values are **Tactical Combat `MOV`**. Out of combat (**Exploration Mode** — no enemy Servant in LOS, not in ZoC, and no combat damage in the past 2 turns), Servants move at **`2×` base `MOV`** *(still obeying Tether Range)*.
* **Basic Attack (Cost `0`, CD `0`):**
  * *Melee:* `30 + (12% STR)` (Physical)
  * *Ranged / Magical:* specified per Servant below.
* **Recovery:** HP and Mana recover at the **Shrine** or slowly while sleeping by draining Master Mana *(player toggleable)*.
* **Reaction Checks & Ranged Movement Evasion (`Range > 2`):** All Reaction-phase attribute tests and all ranged offensive attacks/skills (`Range > 2`) use **`1d100 < Target AGI`** (Servant `AGI` normalized `round(AGI ÷ 10)` onto the `1–100` scale; see [Core Systems Part 2](../systems/core_systems_part2.md)). Moving out of a ranged attack's tile/area triggers this roll (pass = evades; fail = takes damage/effects) with a timed dual-player visual notice.

### UI Tooltip Highlighting
Follows [fate_zero_masters.md](./fate_zero_masters.md#2-ui-addendum--tooltip-color-highlighting-system):
* **Physical (`STR`):** Orange (`#F97316`) | **Magical (`MANA`):** Blue (`#3B82F6`)
* **Precision / Agility / Luck (`AIM`, `AGI`, `LCK`):** Gold-Yellow (`#EAB308`) | **HP / Healing (`END`, `HP`):** Green (`#22C55E`)
* **Tags:** `[CC]` Magenta (`#D946EF`) | `[BUFF]` Emerald (`#10B981`) | `[DEBUFF]` Red (`#EF4444`) | `[SHIELD]` Ice Blue (`#38BDF8`) | `[UTILITY]` / `[VISION]` / `[SUMMON]` Teal (`#14B8A6`) | `[NOBLE PHANTASM]` Royal Gold (`#FACC15`).

---

## 2. Catalog of the 8 Initial Servants

### 1. Saber — *Artoria Pendragon*
* **Class:** Saber | **Style:** Balanced Frontliner, Line Pressure & Anti-Fortress Burst
* **Stats:** STR `600 (B+)` | END `600 (B+)` | AGI `620 (B+)` | MANA `800 (A+)` | LCK `840 (A+)` | AIM `580 (B)`
* **Status:** HP `900` | Mana `940`
* **Tertiary Stats:** Mov `6` | Range `1` | Tether `15` | Hit M `85%` / R `82%` | Dodge `23%` | Crit/CC Resist `17%`
* **Basic Attack:** Range `1` — **Physical:** `30 + (12% STR)` (`102`)

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Magic Resistance (A)** | Passive | Always | — | `-30%` magical damage taken | `—` | `—` | `[SHIELD]` `[BUFF]` Reduces incoming magical damage by 30% and grants `+20%` extra resist to magical `[DEBUFF]`/`[CC]`. |
| **Skill 1** | **Invisible Air *(Toggle)*** | Self (Toggle) | Instant (Planning) | Self (`0`) | — | `15 Mana/t` *(active)* | `1t` *(re-enable)* | `[BUFF]` `[UTILITY]` Clickable **Passive/Active** toggle. While active: conceals blade (`-25%` enemy Notebook speed on Artoria) and grants `+5%` Hit/Dodge. Must toggle off to cast *Strike Air* or *Excalibur*. |
| **Skill 2** | **Mana Burst** | Self (Surge) / Tile L2 (Leap) | Phase 2 (Buff / Leap) | Self (`0`) / Range `3` (L2) | **Physical:** `+45%` next attack damage *(or leap)* | `70 Mana` | `3t` | `[PHYSICAL]` `[BUFF]` Amplifies next melee strike by `+45%` this turn **or** leaps onto **Rooftops (Layer 2)** at no extra movement cost. |
| **Skill 3** | **Instinct (A)** | Self | Phase 1 (Reaction) | Self (`0`) | — | `50 Mana` | `4t` | `[BUFF]` `[SHIELD]` **Reaction Phase:** Grants `+25%` Dodge vs skillshots and `-35%` damage from out-of-LOS ambushes this turn. |
| **Skill 4** | **Strike Air** | Line (`5×1`) | Phase 4 (Combat) | Range `5` (Line `5×1`) | **Physical:** `65` + `(15% STR)` + `(10% MANA)` | `80 Mana` | `4t` | `[PHYSICAL]` `[CC]` `[UTILITY]` *(Requires Invisible Air OFF)*. Wind blast **pushing 2 tiles** and clearing smoke/traps along the line. **Ranged Evasion:** if target moves out of the 5×1 line, rolls `1d100 < Target AGI` (pass = evade; fail = hit & pushed). |
| **NP** | **Excalibur** | Line (`10×3`) | Phase 4 (Combat) | Range `10` (Skillshot Line `10×3`) | **Magical:** `180` + `(25% MANA)` *(**`+200%` vs Bounded Fields**)* | `320 Mana` | `12t` | `[NOBLE PHANTASM]` `[MAGICAL]` *(Requires Invisible Air OFF)*. Anti-fortress beam piercing walls/buildings. Grants `+95%` Notebook to witnesses in LOS and `+50%` to the rest of the district. **Ranged Evasion:** if target moves out of the 10×3 line, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |

---

### 2. Lancer — *Diarmuid Ua Duibhne*
* **Class:** Lancer | **Style:** 1v1 Duelist, Barrier Breaker & Anti-Heal
* **Stats:** STR `610 (B+)` | END `450 (C+)` | AGI `830 (A+)` | MANA `260 (D)` | LCK `110 (E)` | AIM `640 (B+)`
* **Status:** HP `750` | Mana `508`
* **Tertiary Stats:** Mov `7` | Range `2` | Tether `15` | Hit M `85%` / R `83%` | Dodge `29%` | Crit/CC Resist `2%`
* **Basic Attack:** Range `2` — **Physical:** `30 + (12% STR)` (`103`)

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Eye of the Mind (True)** | Passive | Always | — | `+10%` Dodge in 1v1 | `—` | `—` | `[BUFF]` When engaged with only 1 enemy within radius 3, gains `+10%` Dodge and initiative tiebreak priority. |
| **Skill 1** | **Gáe Buidhe (Yellow Spear)** | Single Enemy | Phase 4 (Combat) | Range `2` (Single) | **Physical:** `60` + `(16% STR)` | `45 Mana` | `3t` | `[PHYSICAL]` `[DEBUFF]` Inflicts **Cursed Wound**: blocks `100%` of HP healing on target for `3 turns`. |
| **Skill 2** | **Gáe Dearg (Red Spear)** | Single Enemy / Bounded Field | Phase 4 (Combat) | Range `2` (Single / Tile) | **Physical:** `55` + `(15% STR)` *(**`+300%` vs Bounded Fields**)* | `55 Mana` | `4t` | `[PHYSICAL]` `[DEBUFF]` `[UTILITY]` **Instantly dispels** magical `[SHIELD]` and `[BUFF]` before damage; deals **`4×` structural damage (`~586`)** to Bounded Fields. |
| **Skill 3** | **Agile Charge** | Single Enemy | Phase 3/4 (Dash + Strike) | Range `3` (Dash + Single) | **Physical:** `45` + `(14% STR)` | `40 Mana` | `3t` | `[PHYSICAL]` `[BUFF]` Dashes up to 3 tiles ignoring rough terrain and strikes at destination. |
| **Skill 4** | **Love Spot** | Self Aura (Radius `3`) | Phase 2 (Debuff Aura) | Radius `3` Aura | — | `50 Mana` | `5t` | `[DEBUFF]` Enemies within radius 3 suffer `-15% AIM` and `-15% AGI` for `2 turns`. |
| **NP** | **Twin Spear Assault** | Single Enemy | Phase 4 (Combat) | Range `2` (Single) | **Physical:** `150` + `(24% STR)` | `180 Mana` | `10t` | `[NOBLE PHANTASM]` `[PHYSICAL]` `[DEBUFF]` High-accuracy (`+20% Hit`) combo ignoring magical defenses and cutting target **Max HP by 15%** until Day end. |

---

### 3. Archer — *Gilgamesh*
* **Class:** Archer | **Style:** Long-Range Artillery, Master Independence & Base Obliterator
* **Stats:** STR `590 (B)` | END `460 (C+)` | AGI `440 (C+)` | MANA `820 (A+)` | LCK `780 (A)` | AIM `920 (S)`
* **Status:** HP `760` | Mana `956`
* **Tertiary Stats:** Mov `6` | Range `6` | **Tether `35` *(Passive)*** | Hit M `85%` / R `91%` | Dodge `18%` | Crit/CC Resist `16%`
* **Basic Attack:** Range `6` (`AIM`) — **Physical:** `25 + (10% AIM)` (`117`) *(Ranged Evasion: `1d100 < Target AGI` if target moves out of targeted tile)*

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Independent Action (A)** | Passive | Always | — | Tether `15 → 35 tiles` | `—` | `—` | `[UTILITY]` Extends **Master–Servant Tether Range** to `35 tiles` and halves progressive Mana upkeep penalties past the limit. |
| **Skill 1** | **Gate of Babylon** | Tile Area (`3×3`) | Phase 4 (Combat) | Range `7` (Skillshot `3×3`) | **Physical:** `60` + `(12% AIM)` + `(8% MANA)` | `65 Mana` | `2t` | `[PHYSICAL]` Uses `AIM`. Barrage of weapons in `3×3`; gains `+2` extra Range from **Rooftops**. **Ranged Evasion:** if target moves out of the 3×3 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 2** | **Enkidu (Chains of Heaven)** | Single Enemy | Phase 1 — Reaction (AGI Check) | Range `6` (Single) | **Magical:** `35` + `(10% MANA)` | `90 Mana` | `5t` | `[MAGICAL]` `[CC]` Uses `AIM`. **Reaction AGI Check (`1d100 < Target AGI`):** on **success**, target completes Phase 3 movement and is struck & **Rooted** (`2t`) at its final destination; on **failure**, target is struck & **Rooted** (`2t`) immediately in Phase 1, canceling movement and mobility skills (timed dual-player visual notice). |
| **Skill 3** | **Golden Armor** | Self (Click) | Instant (Planning) | Self (`0`) | — | `75 Mana` | `5t` | `[SHIELD]` `[BUFF]` Instant activation (click Gilgamesh): reduces all incoming physical and magical damage by `35%` for `2 turns`. |
| **Skill 4** | **Endless Treasury** | Self (Click) | Instant (Planning) | Self (`0`) | **Mana:** `+160` | `0 Mana` | `8t` | `[UTILITY]` Instant activation (click Gilgamesh): immediately restores `160` own Servant Mana. |
| **NP** | **Enuma Elish (Ea)** | Line (`9×5`) | Phase 4 (Combat) | Range `9` (Skillshot Cone/Line `9×5`) | **Magical:** `200` + `(28% MANA)` *(**`+300%` vs Bounded Fields**)* | `380 Mana` | `14t` | `[NOBLE PHANTASM]` `[MAGICAL]` `[UTILITY]` Anti-world rupture dealing **`4×` damage to Bounded Fields (`~1718` — obliterates Lv4)** and shattering rooftops/cover. **Ranged Evasion:** if target moves out of the 9×5 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |

---

### 4. Rider — *Iskandar*
* **Class:** Rider | **Style:** Extreme Mobility, Master Transport & Control Arena
* **Stats:** STR `630 (B+)` | END `790 (A)` | AGI `290 (D+)` | MANA `450 (C+)` | LCK `830 (A+)` | AIM `420 (C)`
* **Status:** HP `1090` | Mana `660`
* **Tertiary Stats:** Mov `9` *(6 on foot)* | Range `1` | Tether `15` | Hit M `86%` / R `77%` | Dodge `13%` | Crit/CC Resist `17%`
* **Basic Attack:** Range `1` — **Physical:** `30 + (12% STR)` (`106`)

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Riding (A+)** | Passive | Always | — | Mov `9` on chariot | `—` | `—` | `[BUFF]` `[UTILITY]` Highest mobility in the game; can **carry own Master** while moving (Master shares Rider's tile). |
| **Skill 1** | **Gordius Wheel** | Line (`5×1`) | Phase 4 (Combat) | Range `5` (Line Charge `5×1`) | **Physical:** `65` + `(16% STR)` | `60 Mana` | `3t` | `[PHYSICAL]` `[CC]` Tramples straight ahead, damaging and **pushing 1 tile sideways** all units in the path. **Ranged Evasion:** if target moves out of the 5×1 line, rolls `1d100 < Target AGI` (pass = evade; fail = hit & pushed). |
| **Skill 2** | **Conqueror's Charisma** | Self Aura (Radius `4`) | Phase 2 (Buffs / Debuffs) | Radius `4` (Team / Enemies) | **Master Stamina:** `+35` | `45 Mana` | `4t` | `[BUFF]` `[DEBUFF]` Restores `35 Stamina` to Master, grants `+15%` team damage resist, and inflicts `-10% Hit` on nearby enemies for `2 turns`. |
| **Skill 3** | **Chariot Flight** | Tile (L2 / Across Canal) | Phase 3 (Movement) | Range `6` (Leap / Cross) | — | `55 Mana` | `4t` | `[UTILITY]` Ascends directly to **Rooftops (Layer 2)** or crosses the river/obstacles without bridges or ferry (can carry Master). |
| **Skill 4** | **Via Expugnatio** | Tile Area (`2×3`) | Phase 4 (Combat) | Range `4` (Skillshot `2×3`) | **Hybrid:** `50` + `(10% STR)` + `(14% MANA)` | `85 Mana` | `5t` | `[PHYSICAL]` `[MAGICAL]` Electrified chariot charge dealing mixed physical and magical AoE damage. **Ranged Evasion:** if target moves out of the 2×3 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **NP** | **Ionioi Hetairoi** | Self (Arena Radius `6`) | Phase 2 (Summon / Arena) | Self (Circular Arena Radius `6`, `4t`) | **Soldiers:** `50` physical each | `260 Mana` | `12t` | `[NOBLE PHANTASM]` `[CC]` `[SUMMON]` **Executable Grid Arena:** Creates a **radius-6 Circular Arena for 4 turns** over the map: 1) Traps enemies inside and **nullifies all internal walls/cover** (open desert field); 2) Summons **4 Elite Soldiers** (`HP 150 | Dodge 10% | Hit 80% | 50 Physical | Range 2 | Mov 4`); 3) Outsiders see the dome and cannot fire in. |

---

### 5. Caster — *Gilles de Rais*
* **Class:** Caster | **Style:** Summoner, Self-Sustaining Mana & Terrain Control
* **Stats:** STR `240 (D)` | END `140 (E+)` | AGI `260 (D)` | MANA `470 (C+)` | LCK `120 (E+)` | AIM `560 (B)`
* **Status:** HP `440` | Mana `676`
* **Tertiary Stats:** Mov `4` | Range `4` | Tether `15` | Hit M `76%` / R `81%` | Dodge `12%` | Crit/CC Resist `2%`
* **Basic Attack:** Range `4` (`AIM`) — **Magical:** `25 + (12% MANA)` (`81`) *(Ranged Evasion: `1d100 < Target AGI` if target moves out of targeted tile)*

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Prelati's Spellbook** | Passive | Always | — | Regen: `+25 Mana/t` | `—` | `—` | `[UTILITY]` `[BUFF]` Passively generates `25 Mana/turn` (zero basic upkeep drain on Master) and is immune to mental/fear `[CC]`. |
| **Skill 1** | **Summon Sea Horrors** | 2 Free Tiles | Phase 2 (Summon) | Range `3` (2 free tiles) | **Summon:** `45` physical each | `70 Mana` | `4t` | `[SUMMON]` *(Max 2 alive)*. Spawns **2 Horrors** with fixed stats: `Duration: 4t | HP: 120 | Dodge: 0% | Hit: 75% | Damage: 45 Physical | Range: 1 | Mov: 3` (apply ZoC). |
| **Skill 2** | **Tentacle Spiral** | Tile Area (`3×3`) | Phase 4 (Combat) | Range `5` (Skillshot `3×3`) | **Magical:** `50` + `(18% MANA)` | `55 Mana` | `3t` | `[MAGICAL]` `[CC]` Uses `AIM`. Deals magical damage and **pulls** hit enemies `1 tile` toward center. **Ranged Evasion:** if target moves out of the 3×3 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit & pulled). |
| **Skill 3** | **Profane Ritual** | Tile (Radius `3`) | Phase 2 (Zone Debuff) | Range `4` (Radius `3`, `4t`) | — | `60 Mana` | `5t` | `[DEBUFF]` `[UTILITY]` Mini terror field inflicting `-20% AIM` and `-1 Mov` on enemies inside for 4t. |
| **Skill 4** | **Sacrifice the Summoned** | Active Horrors | Phase 2 / Phase 4 | Same Sector (Active Horrors) | **Magical:** `65` + `(15% MANA)` (Radius `2`) / **Heal:** `60 HP` each | `30 Mana` | `4t` | `[MAGICAL]` `[HEAL]` Detonates active Horrors for AoE magical damage and heals Gilles `60 HP` per Horror sacrificed. **Ranged Evasion (Phase 4):** if target moves out of the detonation radius, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **NP** | **Giant Horror** | Tile Area (`3×3`) | Phase 2 (Summon) | Range `4` (`3×3` tiles) | **Summon:** `110` Magical AoE (Radius `2`) | `250 Mana` | `12t` | `[NOBLE PHANTASM]` `[SUMMON]` Summons a colossal `3×3` monster: `Duration: 5t | HP: 750 | Dodge: 0% | Hit: 80% | Damage: 110 Magical (AoE radius 2) | Range: 3 | Mov: 2`. **Ranged Evasion:** its Range 3 AoE attacks trigger `1d100 < Target AGI` if a target moves out of the area. |

---

### 6. Assassin — *Hassan of the Hundred Personas*
* **Class:** Assassin | **Style:** Stealth, Sector Recon & Clone Deception
* **Stats:** STR `380 (C)` | END `280 (D+)` | AGI `790 (A)` | MANA `410 (C)` | LCK `130 (E+)` | AIM `760 (A)`
* **Status:** HP `580` | Mana `628`
* **Tertiary Stats:** Mov `7` | Range `1` *(Daggers: 4)* | Tether `20` | Hit M `80%` / R `87%` | Dodge `28%` | Crit/CC Resist `3%`
* **Basic Attack:** Range `1` — **Physical:** `30 + (12% STR)` (`76`)

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Presence Concealment (A+)** | Passive | Always | — | Invisible outside Radius `2` | `—` | `—` | `[UTILITY]` Invisible beyond 2 tiles while not attacking (detectable by strong magical sensors). Climbs onto **Rooftops** at zero extra movement cost. |
| **Skill 1** | **Split Persona (Recon)** | Tile (Summon) | Phase 2 (Summon) | Range `2` (Summon) | — *(cannot attack)* | `40 Mana` | `4t` | `[SUMMON]` `[VISION]` *(Max 1 active)*. Recon clone (`Mov 7 | Real HP: 1`, dies to any hit) for scouting & Notebook progress. **Deception Rule:** enemy UI displays **Hassan's true current HP**. |
| **Skill 2** | **Shadow Daggers** | Single Enemy | Phase 4 (Combat) | Range `4` (Single, LOS) | **Physical:** `45` + `(12% AIM)` | `30 Mana` | `2t` | `[PHYSICAL]` `[UTILITY]` Uses `AIM`. Fired from a **Rooftop**, does not break Presence Concealment at end of turn. **Ranged Evasion:** if target moves out of targeted tile, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 3** | **Body Swap** | Active Clone | Phase 2 (Utility) | Same Sector (1 active Clone) | — | `45 Mana` | `5t` | `[UTILITY]` Swaps real Hassan with a clone in the **same sector**, **100% imperceptibly** (no VFX, SFX, or enemy log alert). |
| **Skill 4** | **Throat Strike** | Single Enemy | Phase 4 (Combat) | Range `1` (Single) | **Physical:** `70` + `(18% STR)` *(+50% vs Masters/ambush)* | `65 Mana` | `4t` | `[PHYSICAL]` Deals guaranteed `+50%` critical bonus against Masters or targets struck from stealth/outside LOS. |
| **NP** | **Zabaniya: Delusional Illusion** | Self (Radius `3`) | Phase 2 (Summon) | Radius `3` (Summons 6 Clones) | **Clones:** `100%` Hit/Dodge/Damage of original | `220 Mana` | `11t` | `[NOBLE PHANTASM]` `[SUMMON]` Spawns **6 clones** (`Duration: 6t | Real HP: 1` each) with **identical Hit (`80%/87%`), Dodge (`28%`), and Damage as Hassan**, all displaying **Hassan's true current HP** to enemies. |

---

### 7. Berserker — *Lancelot*
* **Class:** Berserker | **Style:** Relentless Physical Pressure, Weapon Switching & Combat Frenzy
* **Stats:** STR `840 (A+)` | END `780 (A)` | AGI `820 (A+)` | MANA `430 (C)` | LCK `560 (B)` | AIM `770 (A)`
* **Status:** HP `1080` | Mana `644`
* **Tertiary Stats:** Mov `7` | Range `1` *(Lamppost: 5)* | Tether `15` | Hit M `91%` / R `87%` | Dodge `28%` | Crit/CC Resist `11%`
* **Basic Attack:** Range `1` — **Physical:** `30 + (12% STR)` (`131`)

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Mad Enhancement (C)** | Passive | On Hit / Taken | — | `+120 STR`, `+100 AGI`, `+10% Damage` *(in combat)* | `+15 Mana/t` from Master *(active)* | `—` | `[BUFF]` Keeps normal base stats out of combat. **Whenever dealing or taking damage**, activates bonus stats for **`2 turns`** (duration refreshes on every hit dealt/taken). |
| **Skill 1** | **Knight of Owner** | Self (Mode Picker) | Phase 2 (Buffs) | Self (`0`) — Lasts `5t` | See modes | `50 Mana` | `4t` | `[BUFF]` `[PHYSICAL]` `[SHIELD]` *(Max 1 weapon active)*. Pick 1 of 3 modes for `5 turns`: **• Pillar:** `+25%` melee damage + push 1 tile (`[CC]`); **• Lamppost:** unlocks ranged attack (`Range 5`, `AIM`, `40 + 14% AIM`; *Ranged Evasion: `1d100 < Target AGI` if target moves out of targeted tile*); **• Car:** grants `180 HP` `[SHIELD]` + `-15%` damage taken. |
| **Skill 2** | **For Someone's Glory *(Passive)*** | Passive | Always | — | `-20%` enemy Notebook speed | `0` | `—` | `[UTILITY]` Clean passive effect (no heavy VFX) slowing enemy Notebook discovery of Lancelot by **20%**. |
| **Skill 3** | **Relentless Fury** | Self | Phase 2 (Buffs) | Self (`0`) | `-25%` damage taken | `55 Mana` | `4t` | `[BUFF]` `[SHIELD]` Ignores Zone of Control (ZoC) and slows this turn while reducing incoming damage by `25%`. |
| **Skill 4** | **Crushing Blow** | Single Enemy / Bounded Field | Phase 4 (Combat) | Range `1` (Single) | **Physical:** `70` + `(18% STR)` *(**`+150%` vs Bounded Fields**)* | `65 Mana` | `4t` | `[PHYSICAL]` `[CC]` Smashes light cover, deals **`2.5×` damage to Bounded Fields (`~553`)**, and inflicts **Stunned** (`1 turn`). |
| **NP** | **Arondight** | Self | Phase 2 (Buffs) | Self (`0`) — Lasts `3t` | `STR / END / AGI → 960 (S+)` | `210 Mana` | `11t` | `[NOBLE PHANTASM]` `[BUFF]` Reveals True Name (disabling *For Someone's Glory* while active), raising STR, END, and AGI to **`S+ (960)`** for `3 turns`. |

---

### 8. Extra (Moon Cancer) — *B.B.*
* **Class:** Extra *(Moon Cancer)* | **Style:** Information Manipulation, Debuff Cleansing & Tactical Chaos
* **Stats:** STR `150 (E+)` | END `420 (C)` | AGI `280 (D+)` | MANA `980 (S+)` | LCK `900 (S-)` | AIM `810 (A+)`
* **Status:** HP `720` | Mana `1084`
* **Tertiary Stats:** Mov `6` | Range `4` | Tether `15` | Hit M `74%` / R `88%` | Dodge `13%` | Crit/CC Resist `18%`
* **Basic Attack:** Range `4` (`AIM`) — **Magical:** `25 + (12% MANA)` (`143`) *(Ranged Evasion: `1d100 < Target AGI` if target moves out of targeted tile)*

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Self-Modification (EX)** | Passive | Always | — | `-1 turn` on Status/CC | `—` | `—` | `[BUFF]` Reduces the duration of all `[DEBUFF]` and `[CC]` suffered by B.B. by **`1 turn`** (minimum 1 turn). |
| **Skill 1** | **Domina Coronam *(Passive)*** | District Rivals | Start of Day | Current District | `-10%` rival Notebook | `0` | `Start of each Day` | `[UTILITY]` `[DEBUFF]` At the **start of every Day**, decreases **Base** and **Servant** Notebook discovery held by all opponents in the same district against B.B.'s team by **10%**. |
| **Skill 2** | **Ten Crowns** | Self + Own Master | Phase 2 (Heal / Cleanse) | Range `5` (Self + Master) | **Heal:** `100 + (8% MANA)` (Servant) / `50` (Master) | `85 Mana` | `5t` | `[HEAL]` `[BUFF]` Cleanses all `[DEBUFF]` from self and Master and heals both. |
| **Skill 3** | **Aurea Poculum** | Tile Area (`3×3`) | Phase 4 (Combat) | Range `5` (Skillshot `3×3`) | **Magical:** `55` + `(16% MANA)` | `70 Mana` | `3t` | `[MAGICAL]` `[DEBUFF]` `[CC]` Uses `AIM`. Applies 1 random effect for `2 turns`: **Silence**, **Slow (-2 Mov)**, or **40 Mana Drain**. **Ranged Evasion:** if target moves out of the 3×3 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 4** | **Bug Injection** | Tile / Shop | Phase 2 (Trap) | Range `5` (Tile or Shop) | **Magical:** `60` + `(14% MANA)` | `55 Mana` | `4t` | `[MAGICAL]` `[VISION]` `[UTILITY]` *(Max 2 active)*. Plants a hidden bug on a tile/shop; the next enemy interacting takes magical damage and is **Revealed** to B.B. for `2 turns`. |
| **NP** | **C.C.C. (Cursed Cutting Crater)** | Tile Area (`5×5`) | Phase 4 (Combat) | Range `6` (Skillshot `5×5`) | **Magical:** `160` + `(24% MANA)` + Drain `120 Mana` | `340 Mana` | `13t` | `[NOBLE PHANTASM]` `[MAGICAL]` `[CC]` `[DEBUFF]` Warps digital space in a `5×5` area, dealing heavy magic damage, **randomly shuffling positions** of all hit enemies, and draining `120 Mana`. **Ranged Evasion:** if target moves out of the 5×5 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
