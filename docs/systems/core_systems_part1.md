# Core Systems (Part 1) — Command Seals, Sleep/Rest, Bounded Fields & Notebook

> **Purpose:** Modular specification of the 4 core survival, territory, and social-deduction systems. Referenced by [GDD.md](../GDD.md).

---

## 1. Command Seals

* Every Master starts the War with **3 Command Seals**.
* **Turn Cost:** Activating a Command Seal **consumes the turn's primary action** (resolved with top priority during **Phase 1 — Reactions & Command Seals**).
* **Fixed Effects (identical for all Masters — choose 1 of 3 per use):**
  1. **Emergency Recharge:** Restores **50% of the Servant's Max Mana**.
  2. **Tactical Teleport:** Teleports **both Master and Servant** up to **10 tiles away** *(measured from the Master's current position)*.
  3. **Power Overdrive:** Increases **all Servant Stats by `+30%`** for **3 turns**.

### Recovering Seals & Anti-Camping (Church Contracts)
* Spent Seals **do not** regenerate naturally.
* New Seals can only be earned by accepting and completing **Seal Contracts at the Church**.
* **Anti-Camping Trigger:** Whenever a player camps inside their Bounded Field for too long without engaging on the map, the Mediator (Church) automatically posts a **Seal Contract** bounty targeting that camper/base. Completing the contract awards **`+1 Command Seal`** (plus `¥ 200`).

---

## 2. Sleep & Rest

### Allowed Rest Locations
1. **Public Hotels / Rest Spots (`1` per sector — `8` total):**
   * Open to any player without setup.
   * **High Risk:** Fixed, well-known locations prone to night ambushes.
2. **Personal Base (Completed Bounded Field):**
   * Built inside an **empty enterable building** *(at least `2` of the `4` enterable buildings per sector are empty)*.
   * **Per-Match Randomization:** To prevent memorized spots, at match start the server randomizes each sector's 4 enterable buildings from **up to 3 preset layouts**.

### Rest Rules (Nighttime Only)
* Resting can only be initiated during the **Night** phase.
* **Sensory Deprivation:** While sleeping, **the player's screen turns completely black and game audio is muted** — they cannot see map activity, hear footsteps, or read proximity chat.
* **Gradual Recovery:** Each sleeping turn restores a portion of Master **HP**, **Mana**, and **Stamina** *(and, if the player's toggle is enabled, slowly heals **Servant HP** by draining Master Mana)*. Players may wake up at the start of any turn or sleep the entire night.
* **Ambush While Sleeping:**
  * If an enemy attacks a sleeping player *(in a Hotel or after **silently breaching** a Bounded Field)*:
    * The strike has **Guaranteed Hit (`100%`)** and **Double Damage (`2×`)**;
    * The victim **wakes up immediately** after taking the hit.
  * If an enemy attacks a Bounded Field barrier by **brute force**, the alarm triggers and **wakes the owner immediately** before physical entry.

---

## 3. Base & Bounded Field

### Creation & Upgrades (4 Levels)
* Entering an empty, unclaimed enterable building displays the **"Build Bounded Field"** action.
* **Coverage Radius:** `10 tiles` surrounding the building.
* **Level 1:** Costs **Master Mana only** and takes **1 turn** to construct.
* **Levels 2–4:** Require **materials bought at the Florist / Alchemy Shop**, higher daily Mana upkeep, and longer build times.

| Level | Barrier HP | Upkeep (Mana/Day) | Build / Upgrade Time | Breach `INT` Roll Penalty |
|---|---|---|---|---|
| **Level 1** | `200 HP` | `25 Mana/Day` | `1 turn` *(Mana only)* | `-20` |
| **Level 2** | `400 HP` | `50 Mana/Day` *(baseline)* | `2 turns` *(+ materials)* | `-35` |
| **Level 3** | `800 HP` | `85 Mana/Day` *(baseline)* | `3 turns` *(+ materials)* | `-50` |
| **Level 4** | `1200 HP` | `130 Mana/Day` *(baseline)* | `4 turns` *(+ materials)* | `-70` |

> *(Anti-barrier Master/Servant skills — such as `Gáe Dearg`, `Enuma Elish`, `Excalibur`, `C4`, and `Crushing Blow` — carry high `%` bonus damage multipliers against Bounded Field HP).*

### Detecting a Bounded Field
* To detect a hidden base, a player must stand at least **`2 tiles` away** from the Bounded Field perimeter and trigger the circular **"Inspect Bounded Field"** action button *(centered above the Master/Servant HP/Mana HUD; scans `3 tiles` around the player)*.
* Fills the **Base** bar in the Notebook (`0 to 1000 points`, where `1000 = 100%`), scaled by the Master's Notebook speed (`INT` + passives).
* **Visibility Threshold:** The Bounded Field remains **invisible until `70%` (`700/1000`)**.

### Two Ways to Invade
1. **Brute Force (`≥ 70%`):**
   * Once visible, players can attack the barrier with spells/skills to deplete its HP (`200 / 400 / 800 / 1200`).
   * **Alert:** Immediately notifies and **wakes** the owner if sleeping.
2. **Silent Breach (`100%` Required):**
   * At **`100%` (`1000/1000`)** Base analysis, the intruder may attempt a silent infiltration via an **Intelligence Roll**:
     * **Formula:** `Target = INT - Level_Penalty + Bonus` → roll **`1d100`** → **Success if `1d100 < Target`**.
     * **Waver's Bonus (*Analytical Eye*):** Gains **`+20`** to the target number when breaching any `100%`-analyzed Bounded Field *(e.g., against Level 4 `(-70)`, Waver with `INT 100` rolls against `100 - 70 + 20 = 50`)*.
   * **Success:** Crosses the barrier silently without alerting or waking the owner.

### Barrier Concealment & Building Interaction (Official Rule)
To prevent players from accidentally discovering bases by bumping into "invisible walls" on the street, Bounded Fields separate **Influence Zone** from **Entry Seal**:
1. **Influence Zone (`10 tiles` around the building):** Remains **walkable** on the street; grants the owner field buffs/sensors and allows rivals to run *Inspect Bounded Field* near it without hitting an invisible wall.
2. **Entry Seal (Building Door):** Physical blocking exists solely at the base building's door. For any player with `< 70%` Base analysis, the entrance looks and behaves identically to a **standard locked/unavailable city building**.
3. **Synergy with 3 Preset Layouts:** Because each match randomizes the 4 enterable buildings per sector from **3 presets**, encountering a locked door does **not** reveal whether it is closed by map RNG or by a Bounded Field — requiring active *Inspect Bounded Field* turns to confirm.
4. **Reveal (`≥ 70%`):** Reaching `70%` (`700/1000`) dispels the illusion, revealing both the door seal and the 10-tile perimeter (enabling brute-force attacks).

---

## 4. Notebook & Investigation (`0 to 1000 points` = `0% to 100%`)

All discovered knowledge persists **permanently** in each player's individual Notebook (enforced via server-side per-client filtering). In State 2, the 3 interactive investigation actions (**Investigate People**, **Inspect Bounded Field**, and **Search Footprints**) are placed in a **centered row above the Master/Servant HP/Mana HUD** using the **exact same circular icon button style** as the Map (`M`) and Notebook (`N`) Quick Drawers.

### A. `Base` Bar (`0–1000`)
* Fills via the circular **Inspect Bounded Field** button near a Bounded Field (scaled by Notebook speed).
* **`70%` (`700`):** Visually reveals the Bounded Field and enables brute-force attacks.
* **`100%` (`1000`):** Unlocks **Silent Breach** (`INT` roll).

### B. `Master` Bar (`0–1000`)
* **"Investigate People" Action:** Triggered via the circular **Investigate People** button centered above the Master/Servant HP/Mana HUD (rather than clicking directly on a person/NPC); evaluates all rival Masters currently inside your line of sight. Grants base **`100 points` (`10%`)** scaled by the investigator's Notebook speed multiplier (`INT` + passives, e.g., Waver `1.75x = +175 pts`).
* **Counter-Intelligence Risk & Consecutive Penalty:** Every *Investigate People* action rolls **`1d100 < INT - (consecutiveTests × 15)`**. Each consecutive test becomes **`15` points harder**; the consecutive counter resets to `0` after **`3` consecutive turns without investigating**.
* **Outcome Privacy & Leak on Failure:** The investigator privately learns whether the test **succeeded (unnoticed)** or **was noticed (failed)**. On **failure**, every rival Master in that line of sight receives ONLY the private alert **`"You are being watched."`** and gains **`+5%` (`+50 pts`)** Master Notebook knowledge on the investigator.
* **Daily Global Progress:** At the **end of every Day**, every player's Master investigation bar against all other players increases automatically by **`+5%` (`+50 pts`)**.
* **Unlock Thresholds:**
  * **`50%` (`500`):** Reveals the **Master's Name** *(chosen by that player for the match)*.
  * **`75%` (`750`):** Reveals the **Master's Archetype** *(e.g., Magus Killer, The Executor)*.
  * **`100%` (`1000`):** Permanently **highlights** that Master on the map whenever they enter this player's line of sight.

### C. `Servant` Bar (`0–1000`) & 3 Progressive Sprite States
The server sends **1 of 3 visual states** per enemy Servant based on each client's Notebook:

| Visual State | Unlock Condition | What the Client Sees |
|---|---|---|
| **1. `Hidden`** | `0% – 19%` (`0–199`) | Standard **Servant shadow silhouette** (identical across **all** Servants — you know it's a Servant, not even its Class). |
| **2. `Class`** | `20%` (`200+`) | Generic **Class sprite** (Saber, Lancer, Archer, etc.). *(Waver's `Decipher Legend` grants `+20%` directly, unlocking Class instantly!)* |
| **3. `Servant`** | `100%` (`1000`) **or** successful *Identify Servant* | True **Servant sprite**, **True Name**, and full access to **read all skills and stats** in the Notebook. |

* **Servant Bar Progress Sources:**
  * **Dealing damage** to a Servant inside your line of sight;
  * **Taking damage** from a Servant inside your line of sight *(protects Archers/Assassins firing from stealth/outside LOS)*;
  * **Witnessing a Noble Phantasm** inside your LOS: **`+95%` (`+950 pts`)**;
  * **Noble Phantasm fired in the same district** (outside your LOS): **`+50%` (`+500 pts`)**;
  * Investigation skills (e.g., Waver's *Decipher Legend*) or Informant Bar dossiers.

* **Active Roll — "Identify Servant" (`INT` Test):**
  * Attempts to identify a Servant before reaching `100%` by rolling **`1d100 < INT - Penalty`**:

| Servant Bar Progress | `INT` Roll Penalty | Example: Waver (`INT 100`) | Example: Kayneth (`INT 65`) |
|---|---|---|---|
| **`20%` (`200+`)** | **`-90`** | `< 10` (`9%`) | Impossible (`0%`) |
| **`40%` (`400+`)** | **`-80`** | `< 20` (`19%`) | Impossible (`0%`) |
| **`60%` (`600+`)** | **`-70`** | `< 30` (`29%`) | Impossible (`0%`) |
| **`80%` (`800+`)** | **`-60`** | `< 40` (`39%`) | `< 5` (`4%`) |
| **`100%` (`1000`)** | *Automatic* | `100%` | `100%` |

### D. `Search Footprints` (Movement Tracking — Nighttime Only)
* **Restriction:** Usable **only during the Night** via the circular **Search Footprints** button centered above the Master/Servant HP/Mana HUD.
* **Roll Formula:** Rolls **`1d100 < INT - 20`** *(base penalty `20`)*.
* **Success:** Reveals **how many tiles away** the closest enemy Mage in the **same district** currently is *(if any)*.
