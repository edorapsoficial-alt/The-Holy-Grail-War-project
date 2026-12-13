# Core Systems (Part 3) — Communication, Endgame Escalation (Days 10–14) & Online Session

> **Purpose:** Modular specification of proximity chat (alliances & eavesdropping), late-game escalation milestones up to the Day 14 Grail Descent, and online session/reconnection rules for 2–3h matches. Referenced by [GDD.md](../GDD.md).

---

## 1. Communication & Diplomacy (Proximity Chat)

To enable **temporary alliances, tense negotiations, betrayals, and eavesdropping** without breaking tactical immersion, in-game chat is strictly filtered by **tile distance on the server**:

| Speech Mode | Syntax | Hearing Radius | Tactical Implications |
|---|---|---|---|
| **Normal Speech** | Plain text | **Up to `5 tiles`** around Master | Any player within `5 tiles` receives the message (including hidden/invisible rivals nearby). |
| **Whisper** | Text in parentheses:<br>`(I'm attacking the Harbor tonight)` | **Up to `2 tiles`** around Master | Only players right next to you (`≤ 2 tiles`) can read it. Ideal for secret pacts — yet still risky if an *Assassin* lurks right beside you. |

### Chat Security & Immersion Rules
* **Server-Side Filtering:** The server only delivers chat packets to clients whose Master (or active recon unit) is within the valid radius (`5` or `2` tiles).
* **Sleep Deprivation:** Sleeping players *(black screen & muted audio)* **do not receive** chat messages while asleep.
* **Speaker Identity:** Until a listener reaches `50%` Notebook discovery on the speaker (Master Name), messages appear under a neutral label *(e.g., "Unknown" / world speech bubble over the sprite)*.

---

## 2. Endgame Escalation (Days 10, 12 & 14 — Descent of the Holy Grail)

To prevent stalemates and guarantee an intense climax inside the **2–3 hour** session window, **3 fixed escalation milestones** occur:

### Day 10 Onward — *Resonance of Masters (Permanent through Day 14)*
* Opening the **City Map** displays in real time **how many Masters** are currently inside each of the **8 districts**.
* **Notebook Integration:** Depending on the player's individual Notebook progression, the map also lists **which known Masters and/or Servants** are inside each district.
* **Information Cap:** Reveals only the **district**, **never the exact tile** — driving targeted hunts and strategic rotation.

### Day 12 Onward — *Prophecy of the Grail & End of Disguises*
1. **Grail District Announcement:** The server randomly selects and broadcasts to **all players** which of the **8 districts** the Holy Grail will descend into on Day 14 *(giving 2 days to set ambushes or last-minute bases)*.
2. **Universal LOS Highlight:** Starting Day 12, **all Masters become permanently highlighted** whenever they enter any player's line of sight — ending civilian stealth and launching the final open-war phase.

### Day 14 (Nightfall) — *The Night of the Holy Grail*
* At **Day 14 Nightfall**, the Holy Grail manifests in the district announced on Day 12.
* **Lethal Out-of-Zone Drain:** Any team located **outside the Grail district** suffers, every Night turn:
  * **`-15%` of Max HP** (to **both Master and Servant**);
  * **`-15%` of Max Mana** (to **both Master and Servant**).
* **Victory Condition:** The last surviving team wins the Holy Grail War. If 2+ teams survive past the end of Day 14 Night, the ritual collapses *(draw / no winner, or sudden-death drain until 1 team remains)*.

---

## 3. Online Session Flow (`7 Players` | `2h–3h`)

* **Lobby & Hidden Blind Pick:**
  1. Host creates a 7-player room (direct link or room code).
  2. Each player sets their **Master Name** and secretly selects 1 of the **7 Archetypes** within `20s` *(if 2+ players pick the same archetype, the server randomly awards it to one and only the displaced players repick from remaining options)*.
  3. Server assigns **7 distinct Servant classes** out of the 8 available, randomizes each sector's **4 enterable buildings** from 3 presets, assigns random civilian sprites to all 7 Masters, and starts **Day 1**.
* **Lossless Reconnection:** Each player receives a local `reconnectToken`. Closing the tab or dropping connection allows instant return to the exact turn, position, and Notebook state via Durable Object SQLite persistence.
* **AFK / Disconnect Policy:** The **`30-second`** clock never pauses for the other 6 players; disconnected/AFK players hold position defensively until reconnected.
* **Elimination:** When either Master HP or Servant HP hits `0`, the team is eliminated and the player may leave immediately *(or stay as Spectator if enabled in room settings)*.
