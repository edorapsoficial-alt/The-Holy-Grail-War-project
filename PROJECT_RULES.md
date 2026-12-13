# Permanent Project Rules — The Holy Grail War

These rules are mandatory for every phase, subphase, pull request, document, and feature across the entire project:

1. **Mandatory Manual & Visual Verification + Debug Tools:**
   - Every Phase and Subphase MUST be manually and visually testable by the user directly in the browser before moving on.
   - Whenever a feature depends on slow, random, or multi-player conditions (e.g., jumping to Day 12, forcing `1d100` outcomes, inspecting multi-client Fog of Knowledge, forcing Bounded Field percentages, or testing Sleep ambush), dedicated controls MUST be added to `DevPanel (F9)` in that same subphase.
   - All debug UI and debug server handlers are gated behind `ENABLE_DEBUG_TOOLS=true` (`VITE_ENABLE_DEBUG_TOOLS`) and completely disabled in production builds.

2. **6-Second Task Verification Window:**
   - Always use at least a **6-second wait window** (`WaitMsBeforeAsync: 6000`) when executing commands or verifying tasks, and proactively inspect running background tasks so no stray tasks are left unverified.

3. **English-Only Code, Comments & Player-Facing UI:**
   - All code, identifiers, stat keys, code comments (so collaborators can easily contribute), data JSONs, tests, and ALL player-facing in-game UI/text MUST be written strictly in **English**.
   - Direct conversation with the project owner stays in Portuguese unless requested otherwise.

4. **Reaction Attribute Check Standard (`1d100 < Attribute`):**
   - Whenever a Reaction-phase or reactive attribute test is rolled (such as Gilgamesh's *Enkidu*, ranged-attack movement evasion, or future reactive checks), it MUST use the `1d100` roll-under model (`roll = 1..100`, strictly `roll < Attribute`).
   - Master attributes use their native `1–100` scale; Servant attributes are normalized onto the `1–100` scale via `Math.round(stat / 10)`.
   - Whenever such a test resolves, both involved players (attacker and defender) MUST receive a clear timed visual notification (respecting Fog of Knowledge redaction) so neither player mistakes the outcome for a bug.
