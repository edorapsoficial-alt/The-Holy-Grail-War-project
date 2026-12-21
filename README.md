# Infinite Grail War

**Play Free in Browser:** https://infinite-grail-war.pages.dev

> [!NOTE]
> **100% Vibecoded & Open to Everyone**
>
> This entire project is **100% vibecoded**. Everything in this repository is published openly under the [MIT License](LICENSE) — anyone is completely free to **fork, study, modify, improve, remake, or build new games and tools** using any code, systems, 3D models, shaders, UI, audio, or other resources found here.
>
> *Infinite Grail War is a non-commercial fan-made project inspired by the **Fate** universe. All original IP rights for Fate characters and lore belong to TYPE-MOON and their respective owners.*

---

## What Is Infinite Grail War?

**Infinite Grail War** is a browser-based, **7-player simultaneous-turn (WEGO) tactical social-deduction multiplayer game** set in a 3D **Fuyuki City** divided into 9 interconnected districts.

Seven Masters fight in secret across a living city of **180 civilians**. You can't simply charge in and swing — you have to blend into the crowd, investigate suspects, track footprints, sense magic signatures, form fragile whispered alliances, lay Bounded Field traps, and unleash devastating **Noble Phantasms** when the moment is right.

### Core Gameplay Features

- **7 Hidden Masters & 180 Living Civilians:** Navigate 9 distinct 3D sectors (Commercial Center, Industrial District, Park & Temple, Bohemian District, Shopping Mall, Church Hill, Residential District, Harbor / Docks, and School District) with dynamic **Day / Sunset / Night** lighting, interiors, rooftops, subways, buses, and ferries.
- **Fog of Knowledge & Social Deduction:** Every Master wears a civilian disguise with a generated cover identity. Use **Investigate (People + Life)**, **Civilian Dossiers**, **Sense Magic** radar pulses, and **Footprint Tracking** to push rival discovery in your Notebook from `0%` to `100%`.
- **Proximity Chat & Alliances:** Speak within `3 tiles` or whisper `(in parentheses)` within `2 tiles` (isolated indoors per room/floor) — sender names stay hidden until you uncover them.
- **Simultaneous-Turn (WEGO) Tactical Combat:** Orders resolve simultaneously across 4 phases with a smooth **animated End-Turn LOS Replay** (`30–60 FPS`), asymmetric Master & Servant kits, **Command Seals**, **Deathstruck** fatal-damage protection tokens, **Spirit Form / Tether** mana upkeep, **Bounded Fields**, and **PixiJS VFX** for Noble Phantasms.
- **Dual 3D Camera Modes:** Switch freely between the rotatable **Tactical 3D Camera** and an immersive **First-Person Camera (`[C]`)**, with **Low / Medium / High** 3D graphics quality presets.
- **Interactive Offline Tutorial & Endgame Escalation:** Learn every system in a guided offline sandbox, then survive the real war through **Day 10 district roster reveals** and the **Day 12 Holy Grail Site manifestation**.

---

## Tech Stack & Monorepo Structure

```text
packages/
  shared/     TypeScript game rules, map generation, Fog of Knowledge, WEGO engine, tests (Vitest)
apps/
  server/     Cloudflare Workers + Durable Objects (MatchRoomDO, RoomDirectoryDO)
  client/     React + Vite + Tailwind + Three.js (3D city/rigs/water) + PixiJS (VFX)
```

---

## Running Locally

### Prerequisites
- Node.js 20+
- npm 10+

### Install & Run
```bash
npm install

# Terminal 1 — Local multiplayer server (Wrangler on port 8787)
npm run dev:server

# Terminal 2 — Vite client (port 5173)
npm run dev:client
```

### Verification & Builds
```bash
npm run typecheck   # TypeScript check across shared, server, and client
npm test            # Shared rules & engine test suite (Vitest)
npm run build       # Production build (client + server)
npm run build:prod  # Build with debug tools disabled (VITE_ENABLE_DEBUG_TOOLS=false)
```

---

## Contributing & Remixing

Feel free to fork this repo, open PRs, strip it down for parts, or turn it into your own multiplayer tactical game. No attribution barriers beyond the standard MIT License.
