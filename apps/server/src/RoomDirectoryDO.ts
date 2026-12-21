import { DurableObject } from "cloudflare:workers";

interface PublicRoomRow {
  [key: string]: SqlStorageValue;
  room_code: string;
  room_name: string;
  host_name: string;
  player_count: number;
  max_players: number;
  status: string;
  is_public: number;
  updated_at: number;
}

export interface RegisterRoomPayload {
  roomCode?: unknown;
  roomName?: unknown;
  hostName?: unknown;
  playerCount?: unknown;
  maxPlayers?: unknown;
  status?: unknown;
  isPublic?: unknown;
}

export interface UnregisterRoomPayload {
  roomCode?: unknown;
}

export interface DirectoryRoomEntry {
  roomCode: string;
  roomName: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: string;
  isPublic: boolean;
  updatedAt: number;
}

const STALE_ROOM_TTL_MS = 7_200_000; // 2 hours

type DirectoryEnv = Record<string, unknown>;

/**
 * SQLite-backed Durable Object maintaining the global public lobby directory.
 */
export class RoomDirectoryDO extends DurableObject<DirectoryEnv> {
  private lastPruneAt = 0;

  constructor(ctx: DurableObjectState, env: DirectoryEnv) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS public_rooms (
          room_code TEXT PRIMARY KEY,
          room_name TEXT NOT NULL,
          host_name TEXT NOT NULL,
          player_count INTEGER NOT NULL,
          max_players INTEGER NOT NULL,
          status TEXT NOT NULL,
          is_public INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_public_rooms_updated_at
          ON public_rooms(updated_at);
      `);
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/register") {
      return this.handleRegister(request);
    }

    if (request.method === "POST" && url.pathname === "/unregister") {
      return this.handleUnregister(request);
    }

    if (request.method === "GET" && url.pathname === "/list") {
      return this.handleList();
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  }

  private async handleRegister(request: Request): Promise<Response> {
    let body: RegisterRoomPayload;
    try {
      body = (await request.json()) as RegisterRoomPayload;
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const roomCode =
      typeof body.roomCode === "string" ? body.roomCode.trim().toUpperCase() : "";
    if (!roomCode) {
      return Response.json({ error: "roomCode is required" }, { status: 400 });
    }

    const isPublic = Boolean(body.isPublic);
    const status = typeof body.status === "string" ? body.status.trim() : "";
    const playerCount = Number(body.playerCount ?? 0);
    const maxPlayers = Number(body.maxPlayers ?? 0);

    const shouldRemove =
      !isPublic ||
      status !== "LOBBY" ||
      !Number.isFinite(playerCount) ||
      !Number.isFinite(maxPlayers) ||
      playerCount <= 0 ||
      playerCount >= maxPlayers;

    if (shouldRemove) {
      this.ctx.storage.sql.exec(
        "DELETE FROM public_rooms WHERE room_code = ?",
        roomCode,
      );
      return Response.json({ ok: true, registered: false, roomCode });
    }

    const rawRoomName =
      typeof body.roomName === "string" ? body.roomName.trim() : "";
    const rawHostName =
      typeof body.hostName === "string" ? body.hostName.trim() : "";
    const roomName = rawRoomName || `Room ${roomCode}`;
    const hostName = rawHostName || "Host";
    const updatedAt = Date.now();

    this.ctx.storage.sql.exec(
      `
        INSERT INTO public_rooms (
          room_code,
          room_name,
          host_name,
          player_count,
          max_players,
          status,
          is_public,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(room_code) DO UPDATE SET
          room_name = excluded.room_name,
          host_name = excluded.host_name,
          player_count = excluded.player_count,
          max_players = excluded.max_players,
          status = excluded.status,
          is_public = excluded.is_public,
          updated_at = excluded.updated_at
      `,
      roomCode,
      roomName,
      hostName,
      Math.trunc(playerCount),
      Math.trunc(maxPlayers),
      status,
      1,
      updatedAt,
    );

    return Response.json({
      ok: true,
      registered: true,
      roomCode,
      updatedAt,
    });
  }

  private async handleUnregister(request: Request): Promise<Response> {
    let body: UnregisterRoomPayload;
    try {
      body = (await request.json()) as UnregisterRoomPayload;
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const roomCode =
      typeof body.roomCode === "string" ? body.roomCode.trim().toUpperCase() : "";
    if (!roomCode) {
      return Response.json({ error: "roomCode is required" }, { status: 400 });
    }

    this.ctx.storage.sql.exec(
      "DELETE FROM public_rooms WHERE room_code = ?",
      roomCode,
    );

    return Response.json({ ok: true, roomCode });
  }

  private handleList(): Response {
    const now = Date.now();
    const cutoff = now - STALE_ROOM_TTL_MS;
    if (now - this.lastPruneAt >= 300_000) {
      this.lastPruneAt = now;
      this.ctx.storage.sql.exec(
        "DELETE FROM public_rooms WHERE updated_at < ?",
        cutoff,
      );
    }

    const rows = this.ctx.storage.sql
      .exec<PublicRoomRow>(
        `
          SELECT
            room_code,
            room_name,
            host_name,
            player_count,
            max_players,
            status,
            is_public,
            updated_at
          FROM public_rooms
          WHERE is_public = 1
            AND status = 'LOBBY'
            AND player_count > 0
            AND player_count < max_players
            AND updated_at >= ?
          ORDER BY updated_at DESC
        `,
        cutoff,
      )
      .toArray();

    const rooms: DirectoryRoomEntry[] = rows.map((row) => ({
      roomCode: row.room_code,
      roomName: row.room_name,
      hostName: row.host_name,
      playerCount: Number(row.player_count),
      maxPlayers: Number(row.max_players),
      status: row.status,
      isPublic: Boolean(row.is_public),
      updatedAt: Number(row.updated_at),
    }));

    return Response.json({ rooms });
  }
}
