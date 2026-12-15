# $0 Production Deploy Guide (Cloudflare Pages + Workers/Durable Objects)

This guide covers deploying **The Holy Grail War** on Cloudflare's free tier (`$0`) with all debug tools stripped.

## 1. Environment Flags

- **Client (`@hgw/client`)**:
  - `VITE_ENABLE_DEBUG_TOOLS=false` — Disables `DevPanel (F9)`, debug lobby controls, and debug-only UI tabs at compile time.
  - `VITE_SERVER_HTTP_URL=https://<your-worker-url>` — Base HTTP origin for room status and public room listing (`/api/rooms/...` in `apps/client/src/net/roomClient.ts`).
  - `VITE_SERVER_WS_URL=wss://<your-worker-url>` — Base WebSocket origin for room connections (`/api/rooms/<code>/ws` in `apps/client/src/net/roomClient.ts`).
- **Server (`@hgw/server`)**: `ENABLE_DEBUG_TOOLS=false`
  - Configured under `[env.production]` in `apps/server/wrangler.toml`.
  - Strips/rejects all debug server handlers in `MatchRoomDO`.

## 2. Build & Verify Locally

Run the production build from the repository root:

```bash
npm run build:prod
```

This sets `VITE_ENABLE_DEBUG_TOOLS=false` and builds both `@hgw/client` (`apps/client/dist`) and `@hgw/server` (`wrangler deploy --dry-run`).

## 3. Deploy Server (Cloudflare Workers + Durable Objects)

```bash
cd apps/server
npx wrangler deploy --env production
```

Verify that `ENABLE_DEBUG_TOOLS` is `"false"` in the deployed environment and that both Durable Object bindings (`MATCH_ROOM`, `ROOM_DIRECTORY`) are active.

## 4. Deploy Client (Cloudflare Pages)

Configure your Cloudflare Pages project with:
- **Build command**: `npm run build:prod` (or `npm --workspace=@hgw/client run build` with `VITE_ENABLE_DEBUG_TOOLS=false`)
- **Build output directory**: `apps/client/dist`
- **Environment variables**:
  - `VITE_ENABLE_DEBUG_TOOLS=false`
  - `VITE_SERVER_HTTP_URL=https://<your-worker-url>`
  - `VITE_SERVER_WS_URL=wss://<your-worker-url>`

Or deploy directly via Wrangler CLI from the repository root after building with those environment variables:

```bash
npx wrangler pages deploy apps/client/dist --project-name the-holy-grail-war
```

## 5. Post-Deploy Verification Checklist

1. **Debug Tools Stripped**:
   - Press `F9` in the live client: `DevPanel` must NOT open.
   - Verify the Waiting Room does NOT show debug lobby controls.
2. **Lazy Servant Sprite Chunk (Network Tab)**:
   - Open DevTools **Network** tab on initial load / lobby / early exploration with no revealed Servants.
   - Confirm the heavy `servantSprites` chunk is **not** downloaded on initial page load.
   - Materialize or reveal a Servant (or open the Servant Sprite Showcase) and confirm the `servantSprites` chunk is fetched on demand.
3. **Anti-Multi-Boxing / Reconnect Guard**:
   - Join a match from Browser Tab A (receiving a `reconnectToken`).
   - Attempt to join the same room again with the same `reconnectToken` in Browser Tab B: confirm Tab A's stale WebSocket is closed (`4001: Replaced by reconnected session`) and an already-started match rejects new joins without a valid `reconnectToken`.
