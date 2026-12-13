# Set 01 — Fate/Zero Masters

> **Purpose:** Modular catalog of the 7 initial Master archetypes (based on *Fate/Zero*). Future Master sets (e.g., *Fate/stay night*, *Apocrypha*, *Extra*) will be added as separate files inside `docs/sets/` and referenced by [GDD.md](../GDD.md).

---

## 1. General Master Rules

### Stat Point Pool (`300 Points`)
* Every Master is built on a **fixed `300-point` pool** distributed across **6 attributes** (`STR`, `AGI`, `MC`, `END`, `INT`, `AIM`).
* **Minimum per stat:** `5` (`E-`) | **Maximum per stat:** `100` (`S+`).
* **Profiles supported by a 300-point pool:**
  * *Extreme Specialist:* 2 maxed attributes (`100` + `100`) and 4 low attributes (`~25 / D`), or 2 high (`~90`), 1 strong (`~80`), and 3 very low (`E-`/`E`).
  * *Balanced Specialist:* 1 maxed attribute (`100 / S+`) and 5 average attributes (`40 / C`).

### Rank Scale (`0–100`)
| Tier | Range | Tier | Range |
|---|---|---|---|
| **E- / E / E+** | `1–5` / `6–11` / `12–16` | **B- / B / B+** | `49–54` / `55–59` / `60–65` |
| **D- / D / D+** | `17–21` / `22–27` / `28–32` | **A- / A / A+** | `66–72` / `73–79` / `80–85` |
| **C- / C / C+** | `33–37` / `38–43` / `44–48` | **S- / S / S+** | `86–90` / `91–95` / `96–100` |

### Base Status & Scaling Formulas
* **Base:** `100 HP` | `100 Mana` | `100 Stamina` | `Combat Move: 5 tiles (Sprint: 10)` / `Exploration Move: 10 tiles (Sprint: 18)` *(Sprint consumes Stamina)* | `Basic Physical Attack: Range 1, Damage 10 + (35% STR), Cost 0`.
* **Max HP:** `100 + (END × 2.5)` *(Kirei Passive: `END × 4.5`)*
* **Max Stamina:** `100 + (END × 1.5)` *(Kirei Passive: `END × 3.0`)*
* **Max Mana:** `100 + (MC × 3.0)`
* **Melee Hit:** `78% + (STR × 0.25)%`
* **Ranged Hit:** `78% + (AIM × 0.25)%` *(Firearm/thrown base damage comes from the weapon itself)*
* **Dodge:** `3% + (AGI × 0.18)%`
* **Notebook Speed:** `0.70x + (INT × 0.008)` *(Waver Passive: `+0.25x`)*
* **Ranged Movement Evasion & Reaction Checks (`Range > 2`):** All Reaction-phase attribute checks and all ranged offensive attacks (`Range > 2`) follow the **`1d100 < Target Attribute`** standard (see [Core Systems Part 2](../systems/core_systems_part2.md)). If a target moves out of a ranged attack's targeted tile or area during Phase 3, it rolls `1d100 < Target AGI` (pass = moves normally & evades all damage/effects; fail = takes the attack's damage/effects), displaying a timed visual resolution notice to both players.

---

## 2. UI Addendum — Tooltip Color Highlighting System

> **Mandatory Implementation Requirement:** In the game client, all skill descriptions (tooltips, character sheets, and Notebook) **MUST** automatically color-highlight scalings and effect tags for instant tactical readability within the 30-second turn clock.

| Category | Token / Usage | Official Color | Hex | UI Example |
|---|---|---|---|---|
| **Physical Scaling** | `STR`, Physical Damage, Weapon Damage | **Orange** | `#F97316` | `35 (+85% STR)` |
| **Magical Scaling** | `MC`, Magical Damage, Mana Scaling | **Blue** | `#3B82F6` | `50 (+95% MC)` |
| **Precision / Agility** | `AIM`, `AGI`, Criticals | **Gold-Yellow** | `#EAB308` | `+15% AIM` |
| **HP / Healing / END** | `HP`, `END`, Healing, Regen | **Green** | `#22C55E` | `Heal 25 (+30% END)` |
| **Intelligence / Notebook** | `INT`, Investigation Progress | **Indigo / Violet** | `#8B5CF6` | `+20% Notebook` |
| **CC (Crowd Control)** | Stun, Root, Silence, Push, Pull | **Magenta** | `#D946EF` | `[CC: Silence 2t]` |
| **BUFF** | Stat boosts, Movement | **Emerald** | `#10B981` | `[BUFF: +2 Mov]` |
| **DEBUFF** | Stat drops, Drain, DoT, Mark | **Crimson Red** | `#EF4444` | `[DEBUFF: -15% AGI]` |
| **SHIELD / DEFENSE** | Barriers, Absorption, Damage Reduction | **Ice Blue** | `#38BDF8` | `[SHIELD: 80 HP]` |
| **UTILITY / VISION / STEALTH** | Detection, Traps, Clones, Teleport, Trails | **Teal** | `#14B8A6` | `[VISION: Radius 5]` |
| **COST / AMMO** | Stamina, Bullets, Black Keys, Jewels, C4 | **Amber** | `#F59E0B` | `1 Origin Bullet` |

---

## 3. Catalog of the 7 Masters (Set 01 — Fate/Zero)

### 1. Magus Killer *(Kiritsugu Emiya)*
* **Role:** Master Hunter, Rooftop Sniper & Ambush Specialist
* **Stats (`300 pts`):** STR `35 (C-)` | AGI `75 (A)` | MC `20 (D-)` | END `40 (C)` | INT `35 (C-)` | AIM `95 (S)`
* **Derived Status:** HP `200` | Mana `160` | Stamina `160` | Mov `5` | Hit M `69%` / R `93%` | Dodge `28%` | Notebook `0.98x`
* **Starting Gear/Ammo:** Thompson Contender (`Weapon Base Damage: 55`), `3` Origin Bullets, `2` C4 Charges *(restockable at the Black Market)*.

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Shadow Hunter** | Passive | Always | — | `+20%` final damage vs Masters | `—` | `—` | `[BUFF]` `[UTILITY]` Deals `+20%` damage to enemy Masters and leaves 50% fewer movement trails at Night. |
| **Skill 1** | **Time Alter (Double Accel)** | Self (Click) | Instant (Planning) | Self (`0`) | — | `30 Stamina + 25 HP` | `4t` | `[BUFF]` Instant activation (click Kiritsugu during planning): immediately grants `+5 Movement` this turn. |
| **Skill 2** | **Contender (Origin Bullet)** | Single Enemy | Phase 4 (Combat) | Range `7` (Single, LOS) | **Physical:** `Weapon (55)` + `(25% target MC)` | `1 Origin Bullet + 15 Mana` | `3t` | `[PHYSICAL]` `[CC]` Uses `AIM`. Ignores magical `[SHIELD]` and applies **Magic Silence** (blocks Mana skills) on the hit Master for `2 turns`. **Ranged Evasion:** if target moves out of targeted tile, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 3** | **Explosive Trap (C4)** | Tile (Plant) / Self (Detonate) | Phase 1 (Reaction) | Plant: Range `1` / Detonate: Same Sector | **Physical (Explosive):** `65` *(fixed)* in `3×3` *(**`+200%` vs Bounded Fields**)* | `1 C4 Charge + 20 Stamina` | `3t` | `[PHYSICAL]` `[UTILITY]` Plants hidden C4 on a tile/door. Remote detonation is a free Reaction; destroys light cover and deals massive structural damage (`195`) to Bounded Fields. |
| **Skill 4** | **Sniper Perch** | Self (Click) | Instant (Planning) | Self (`0`) | — | `25 Stamina` | `4t` | `[BUFF]` Instant activation (click Kiritsugu): grants `+15% AIM`, `+2 Range`, and **guaranteed Crit (`1.5×`)** on the next shot (lasts until firing or moving). |

---

### 2. The Executor *(Kirei Kotomine)*
* **Role:** Melee Duelist, Tank & Church Hunter
* **Stats (`300 pts`):** STR `85 (A+)` | AGI `50 (B-)` | MC `25 (D)` | END `80 (A+)` | INT `15 (E+)` | AIM `45 (C+)`
* **Derived Status:** HP `460` *(Passive)* | Mana `175` | Stamina `340` *(Passive)* | Mov `5` | Hit M `89%` / R `73%` | Dodge `20%` | Notebook `0.82x`
* **Starting Gear/Ammo:** `6` Black Keys (`Weapon Base Damage: 30` — free restock at Church or buy at Black Market).

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Iron Will** | Passive | Always | — | HP: `END × 4.5` / Stamina: `END × 3.0` | `—` | `—` | `[BUFF]` Superior HP and Stamina scaling from Endurance compared to standard Masters. |
| **Skill 1** | **Black Keys** | Single Enemy | Phase 4 (Combat) | Range `5` (Line, 1st target) | **Physical:** `Weapon (30)` + `(20% STR)` | `1 Black Key + 15 Stamina + 10 Mana` | `2t` | `[PHYSICAL]` `[CC]` Uses `AIM`. Pins the target's shadow, applying **Rooted** (cannot move) for `1 turn`. **Ranged Evasion:** if target moves out of the line, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 2** | **Bajiquan** | Single Enemy | Phase 4 (Combat) | Range `1` (Single) | **Physical:** `35` + `(85% STR)` | `35 Stamina` | `3t` | `[PHYSICAL]` `[CC]` Heavy martial strike; **pushes target 2 tiles**. Wall impact or Rooftop fall deals `+25` bonus physical damage. |
| **Skill 3** | **Church Blessing** | Self | Phase 2 (Buffs) | Self (`0`) | **Heal:** `25` + `(30% END)` | `30 Mana` | `5t` | `[HEAL]` `[BUFF]` Cleanses all `[DEBUFF]` on self and cuts Church service costs by 30% for `3 turns`. |
| **Skill 4** | **Seal Breaker** | Single Enemy | Phase 4 (Combat) | Range `3` (Single) | **Magical:** `20` + `(50% MC)` | `35 Mana` | `5t` | `[MAGICAL]` `[DEBUFF]` Drains `50 Mana` from a target Master and cuts their Mana transfer to their Servant by 50% for `2 turns`. **Ranged Evasion:** if target moves out of targeted tile, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |

---

### 3. Tohsaka Head *(Tokiomi Tohsaka)*
* **Role:** Magical Artillery, Jewel Economy & Mana Support
* **Stats (`300 pts`):** STR `10 (E)` | AGI `30 (D+)` | MC `95 (S)` | END `45 (C+)` | INT `55 (B)` | AIM `65 (B+)`
* **Derived Status:** HP `213` | Mana `385` | Stamina `168` | Mov `5` | Hit M `59%` / R `81%` | Dodge `14%` | Notebook `1.14x`
* **Starting Gear/Ammo:** `3` Mana Jewels *(discounted conversion at Arcane Jeweler)*.

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Noble Lineage** | Passive | Always | — | — | `—` | `—` | `[UTILITY]` Receives `+30%` daily stipend and `25%` discount when buying Mana Jewels at the Jeweler. |
| **Skill 1** | **Gandr** | Single Enemy | Phase 4 (Combat) | Range `5` (Single, LOS) | **Magical:** `20` + `(45% MC)` | `20 Mana` | `1t` | `[MAGICAL]` `[DEBUFF]` Uses `AIM`. Quick curse shot applying `-15% AGI` and `-10% AIM` for `2 turns`. **Ranged Evasion:** if target moves out of targeted tile, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 2** | **Jewel Burst (Fire)** | Tile Area (`3×3`) | Phase 4 (Combat) | Range `6` (Skillshot `3×3`) | **Magical:** `50` + `(95% MC)` | `1 Mana Jewel + 40 Mana` | `3t` | `[MAGICAL]` High-damage arcane blast ignoring partial cover and scorching ground for `1 turn`. **Ranged Evasion:** if target moves out of the 3×3 area, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 3** | **Elegant Barrier** | Self or Own Servant | Phase 2 (Buffs) | Range `4` (Self or Servant) | **Shield:** `45` + `(70% MC)` | `55 Mana` | `4t` | `[SHIELD]` Grants a magical absorption barrier for `2 turns`. |
| **Skill 4** | **Aristocrat's Flow** | Own Servant | Phase 2 (Buffs) | Range `6` (Own Servant) | **Mana:** Transfers `80` + `(60% MC)` | `60 Mana` | `5t` | `[BUFF]` `[UTILITY]` Efficiently transfers Mana to own Servant and grants `+1 Range` to their next skill this turn. |

---

### 4. Lord of Clock Tower *(Kayneth El-Melloi)*
* **Role:** Bounded Field Master, Absolute Defense & Area Control
* **Stats (`300 pts`):** STR `10 (E)` | AGI `25 (D)` | MC `100 (S+)` | END `40 (C)` | INT `65 (B+)` | AIM `60 (B+)`
* **Derived Status:** HP `200` | Mana `400` | Stamina `160` | Mov `5` | Hit M `59%` / R `79%` | Dodge `13%` | Notebook `1.22x`
* **Starting Gear/Ammo:** Volumen Hydrargyrum *(passive)*; discount on Bounded Field materials at Florist/Alchemy.

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Volumen Hydrargyrum** | Self | Phase 1 (Auto-Reaction) | Self (`0`) | **Shield:** Blocks `100%` of 1 hit (up to `80 + 50% MC`) | `—` | `5t` *(auto)* | `[SHIELD]` Automatically blocks the first incoming attack; recharges every 5 turns. |
| **Skill 1** | **Mercury Whip** | Single Enemy | Phase 4 (Combat) | Range `4` (Single) | **Magical:** `25` + `(65% MC)` | `30 Mana` | `2t` | `[MAGICAL]` `[CC]` Uses `AIM`. **Pulls or pushes** target `1 tile` (player choice) out of cover. **Ranged Evasion:** if target moves out of targeted tile, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 2** | **Mercury Sensor** | Tile (Radius `3`) | Phase 2 (Utility) | Range `3` (Tile / Radius `3`) | — | `35 Mana` | `4t` | `[VISION]` `[UTILITY]` *(Max 2 active)*. Hidden orb that reveals and marks any unit with Mana/Magic Circuits passing within radius 3 (breaks NPC disguise). |
| **Skill 3** | **Arcane Fortress *(Passive)*** | Passive | Always | Current Building | **Base HP:** `+50%` level base HP (`300 / 600 / 1200 / 1800`) | `0` | `—` | `[SHIELD]` `[UTILITY]` Passively halves **Bounded Field** build/upgrade material and upkeep costs and boosts structural HP by **`+50%`** at every level. |
| **Skill 4** | **Master's Domain** | Self / Own Servant | Phase 2 (Utility) | Inside Bounded Field | — | `80 Mana` | `7t` | `[BUFF]` `[VISION]` `[UTILITY]` Grants `+3 Vision` around base for `3 turns` and instantly teleports own Servant back inside the Bounded Field (from same or adjacent sector). |

---

### 5. The Prodigy *(Waver Velvet)*
* **Role:** Notebook Specialist, Recon & Tactical Servant Support
* **Stats (`300 pts`):** STR `10 (E)` | AGI `60 (B+)` | MC `45 (C+)` | END `40 (C)` | INT `100 (S+)` | AIM `45 (C+)`
* **Derived Status:** HP `200` | Mana `235` | Stamina `160` | Mov `5` | Hit M `59%` / R `73%` | Dodge `23%` | **Notebook `1.50x` (`1.75x` w/ Passive)**
* **Starting Gear/Ammo:** Tactical Field Notebook *(no special ammo)*.

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Analytical Eye** | Passive | Always | — | `+0.25x` Notebook / **`+20`** on Breaches (`100%`) | `—` | `—` | `[UTILITY]` Adds `+0.25x` to INT Notebook speed (**`1.75x`** total) and grants **`+20` on `INT` Breach rolls** against any `100%`-analyzed **Bounded Field**. |
| **Skill 1** | **Field Analysis** | Tile Area (`5×5`) | Phase 2 (Utility) | Range `7` (`5×5` Area) | — | `25 Mana` | `3t` | `[VISION]` `[UTILITY]` Scans target area (piercing thin walls), revealing traps, Bounded Fields, and movement trails from the past 2 turns. |
| **Skill 2** | **Decipher Legend** | Visible Enemy Servant | Phase 2 (Utility) | Range `8` (1 visible Servant) | **Notebook:** `+10%` + `(10% INT)` *(total `+20%`)* | `30 Mana` | `4t` | `[UTILITY]` Observes a Servant in LOS to surge their Notebook bar (`+20%` instantly unlocks `Class`!) and **reveals 1 random skill**. |
| **Skill 3** | **Tactical Plan** | Own Servant | Phase 2 (Buffs) | Range `8` (Own Servant) | — | `25 Stamina` | `3t` | `[BUFF]` Grants `+2 Movement`, `+10% Hit`, and `+10% Dodge` to own Servant this turn. |
| **Skill 4** | **Calculated Retreat** | Self (Click) | Instant (Planning) | Self (`0`) | — | `35 Stamina` | `5t` | `[BUFF]` `[UTILITY]` Instant activation (click Waver): ignores Zone of Control (ZoC) while moving this turn, gains `+2 Movement`, and plants a decoy trail for `2 turns`. |

---

### 6. The Cursed Heir *(Kariya Matou)*
* **Role:** High-Risk Mana Battery, Insect Espionage & Damage Over Time (DoT)
* **Stats (`300 pts`):** STR `20 (D-)` | AGI `55 (B)` | MC `90 (S-)` | END `35 (C-)` | INT `40 (C)` | AIM `60 (B+)`
* **Derived Status:** HP `188` | Mana `370` | Stamina `153` | Mov `5` | Hit M `63%` / R `79%` | Dodge `22%` | Notebook `1.02x`
* **Starting Gear/Ammo:** Crest Worms *(passive HP-to-Mana conversion)*.

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Crest Worms** | Passive | Always | — | `1 HP = 1.5 Mana` / Regen: `9.5 HP/t` out of combat | `—` | `—` | `[UTILITY]` `[HEAL]` May pay any Mana cost with **HP** (cannot self-kill; minimum `1 HP`). Regenerates `9.5 HP/turn` out of combat. |
| **Skill 1** | **Spy Swarm** | Tile (Summon) | Phase 2 (Utility) | Summon: Range `3` / Range: Current + Adjacent Sector | — | `30 Mana` *(or 20 HP)* | `4t` | `[VISION]` `[UTILITY]` *(Max 1 active, lasts 6t)*. Invisible insect familiar (`Mov 6`, `Vision 3`) that patrols or tails a suspect, feeding continuous vision. |
| **Skill 2** | **Blood Sacrifice** | Own Servant | Phase 2 (Buffs) | Range `6` (Own Servant) | **Servant Mana:** `+140` + `(60% MC)` | `60 HP` | `6t` | `[BUFF]` `[UTILITY]` Sacrifices own HP to heavily recharge Servant Mana and grant `+15% STR` and `+15% AGI` for `2 turns`. |
| **Skill 3** | **Insect Plague** | Tile Area (`3×3`) | Phase 4 (Combat) | Range `5` (Skillshot `3×3`, `3t`) | **Magical (DoT):** `15` + `(35% MC)` per turn | `40 Mana` *(or 27 HP)* | `4t` | `[MAGICAL]` `[DEBUFF]` `[VISION]` Infests tiles for 3 turns; enemies inside take magical DoT and become **Revealed** (breaks stealth). **Ranged Evasion:** if target moves out of the 3×3 area on cast turn, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |
| **Skill 4** | **Silent Parasite** | Single Enemy | Phase 4 (Combat) | Range `4` (Single) | **Magical:** `12` + `(30% MC)` /t + Drain `25 Mana/t` | `35 Mana` *(or 24 HP)* | `5t` | `[MAGICAL]` `[DEBUFF]` For `3 turns`, deals DoT and drains `25 Mana/turn` from target directly into own Servant. **Ranged Evasion:** if target moves out of targeted tile, rolls `1d100 < Target AGI` (pass = evade; fail = hit). |

---

### 7. The Serial Killer *(Ryuunosuke Uryuu)*
* **Role:** Night Predator, Civilian Stealth & Physical Ambush
* **Stats (`300 pts`):** STR `80 (A+)` | AGI `90 (S-)` | MC `5 (E-)` | END `65 (B+)` | INT `10 (E)` | AIM `50 (B-)`
* **Derived Status:** HP `263` | Mana `115` | Stamina `198` | Mov `5` | Hit M `87%` / R `75%` | Dodge `32%` | Notebook `0.78x`
* **Starting Gear/Ammo:** Concealed Blade *(uses STR)*.

| Slot | Skill | Target | Phase | Range / Area | Damage & Scaling | Cost | CD | Tags & Effect |
|---|---|---|---|---|---|---|---|---|
| **Passive** | **Profane Mind** | Passive | Always | — | — | `—` | `—` | `[UTILITY]` Almost zero Magic Circuits: **immune to magical sensors** (e.g., Mercury Sensor) and yields 60% less Notebook progress when observed near NPCs. |
| **Skill 1** | **Night Hunt** | Adjacent Night NPC | Phase 2 (Utility) | Range `1` (1 Night NPC, no rival LOS) | **Servant Heal:** `120 HP` + `100 Mana` | `35 Stamina` | `5t` | `[HEAL]` `[UTILITY]` **Nighttime Only.** Kills an isolated Night NPC to sustain own Servant without Leylines *(permanent NPC death — appears in next morning's Newspaper)*. |
| **Skill 2** | **Macabre Ambush** | Single Enemy | Phase 4 (Combat) | Range `1` (Single) | **Physical:** `40` + `(90% STR)` *(Crit `1.5×` if ambushed)* | `30 Stamina` | `4t` | `[PHYSICAL]` `[DEBUFF]` Attacking from an **Interior** or outside enemy LOS guarantees **Crit** and inflicts **Bleed** (`15 physical/t` for 2 turns). |
| **Skill 3** | **Trail of Terror** | Self (10t Lure / Sector) | Phase 2 (Utility) | Range `10` (Nearest 1 NPC) / Sector Sensors | — | `25 Stamina` | `5t` | `[UTILITY]` Lures ONLY the **single nearest active NPC within 10 tiles**, moving it as many tiles as possible toward Ryuunosuke and holding it stationary until the end of the next turn *(even if multiple NPCs are in range)*, and triggers misleading decoy false alarms on rival Mercury Sensors in the sector for `3 turns` without revealing Ryuunosuke's location. |
| **Skill 4** | **Sadistic Adrenaline** | Single Visible Target / Self | Phase 2 (Buffs) | Range `10` (LOS Mark) | — | `30 Stamina` | `4t` | `[BUFF]` Cleanses and ignores slow/root `[CC]` this turn and marks a visible target for `3 turns` total, granting `+3 Movement` while the target stays in LOS *(or up to 1 grace turn after breaking LOS)*. |
