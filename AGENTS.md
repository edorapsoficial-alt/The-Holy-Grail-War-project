# Workspace Rules — The Holy Grail War (Project Wargarurumon)

Follow these mandatory rules on every prompt and task in this workspace:

1. **Mandatory Visual & Manual Verification + Debug Tools:**
   - Every Phase and Subphase MUST be manually and visually testable by the user directly in the browser before proceeding.
   - Whenever a mechanic depends on slow, random, or multi-player conditions (e.g., jumping to Day 12, forcing `1d100` rolls, inspecting multi-client Fog of Knowledge, forcing Bounded Field %, or testing Sleep ambushes), add dedicated controls to `DevPanel (F9)` in that same subphase.
   - Gate all debug UI and debug server handlers behind `ENABLE_DEBUG_TOOLS=true` (`VITE_ENABLE_DEBUG_TOOLS`) so they are completely disabled in production builds.

2. **6-Second Task Verification Window:**
   - Always use at least a **6-second wait window** (`WaitMsBeforeAsync: 6000`) when running or verifying commands/tasks, and proactively check running background tasks (`manage_task list`) so no stray tasks are left unverified.

3. **Language Standard (English Code/Comments/UI, Portuguese Conversation):**
   - Write all **code, identifiers, stat keys, code comments** (so international collaborators can easily read and contribute), **game data JSONs, tests, and ALL player-facing in-game UI/text** strictly in **English**.
   - Keep **direct chat responses and planning conversations** with the user in **Portuguese** (unless explicitly requested otherwise). Internal non-player planning notes may also use Portuguese if helpful, though keeping code & game assets strictly English is mandatory.

4. **Reaction Attribute Check Standard (`1d100 < Attribute`):**
   - Whenever a Reaction-phase or reactive attribute test is rolled (such as Gilgamesh's *Enkidu*, ranged-attack movement evasion, or future reactive checks), it MUST use the `1d100` roll-under model (`roll = 1..100`, strictly `roll < Attribute`).
   - Master attributes use their native `1–100` scale; Servant attributes are normalized onto the `1–100` scale via `Math.round(stat / 10)`.
   - Whenever such a test resolves, both involved players (attacker and defender) MUST receive a clear timed visual notification (respecting Fog of Knowledge redaction) so neither player mistakes the outcome for a bug.
