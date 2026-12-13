import { FATE_ZERO_MASTERS, FATE_ZERO_SERVANTS } from "@hgw/shared";
import { MatchRoomDO, type ServerEnv } from "./MatchRoomDO.js";

export { MatchRoomDO };

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: ServerEnv): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json(
        {
          ok: true,
          debugEnabled: env.ENABLE_DEBUG_TOOLS === "true",
          sets: {
            masters: FATE_ZERO_MASTERS.length,
            servants: FATE_ZERO_SERVANTS.length,
          },
        },
        { headers: CORS_HEADERS },
      );
    }

    // Room routes: /api/rooms/:code/ws or /api/rooms/:code/status
    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9_-]+)(?:\/(.*))?$/);
    if (roomMatch) {
      const roomCode = roomMatch[1].toUpperCase();
      const subPath = roomMatch[2] ?? "status";
      const stub = env.MATCH_ROOM.get(env.MATCH_ROOM.idFromName(roomCode));

      const forwardUrl = new URL(request.url);
      forwardUrl.pathname = `/${subPath}`;
      forwardUrl.searchParams.set("roomCode", roomCode);

      const isWsUpgrade =
        request.headers.get("Upgrade")?.toLowerCase() === "websocket";

      const forwardReq = new Request(forwardUrl.toString(), request);
      const res = await stub.fetch(forwardReq);

      // WebSocket 101 upgrades must be returned untouched
      if (isWsUpgrade || res.status === 101) {
        return res;
      }

      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        headers.set(k, v);
      }
      return new Response(res.body, { status: res.status, headers });
    }

    return Response.json(
      {
        name: "Holy Grail War Server",
        status: "online",
        endpoints: [
          "/api/health",
          "/api/rooms/:code/status",
          "/api/rooms/:code/ws",
        ],
      },
      { headers: CORS_HEADERS },
    );
  },
};
