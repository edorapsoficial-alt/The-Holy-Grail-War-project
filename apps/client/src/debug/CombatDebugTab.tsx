import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeTetherUpkeepForServant,
  type DeterministicReactionCheckMode,
  type DeterministicRngMode,
  type RoomSnapshot,
} from "@hgw/shared";

interface CombatDebugTabProps {
  roomSnapshot: RoomSnapshot | null;
  roomPlayerId: string | null;
  showTetherRadius: boolean;
  onToggleTetherRadius: (value: boolean) => void;
  onRefillResources: (targetAll?: boolean) => void;
  onResetCooldowns: (targetAll?: boolean) => void;
  onSetRngMode: (mode: DeterministicRngMode) => void;
  onSetReactionCheckMode: (mode: DeterministicReactionCheckMode) => void;
  onResetInvestigationStreak: (targetAll?: boolean) => void;
  onToggleDayNight: () => void;
  onAdvanceDay: () => void;
  onSpawnDummy: (remove?: boolean, masterId?: string, servantMaterialized?: boolean) => void;
  onSwapMaster: (masterId: string) => void;
  onSwapServant: (servantId: string) => void;
  onFillServantMana: () => void;
  onRefillBlackKeys: () => void;
  onGrantManaJewels: () => void;
  onDrainServantMana: () => void;
  onDrainMasterMana: () => void;
  onSpawnNearbyNpc: () => void;
  onDamageDummy: () => void;
}

const RNG_MODES: ReadonlyArray<{ mode: DeterministicRngMode; label: string; hint: string }> = [
  { mode: "NORMAL", label: "Normal RNG", hint: "Standard 1d100 rolls" },
  { mode: "FORCE_HIT", label: "Force Hit", hint: "Guaranteed Hit (No Crit)" },
  { mode: "FORCE_CRIT", label: "Force Crit", hint: "Guaranteed Hit + Crit" },
  { mode: "FORCE_MISS", label: "Force Miss", hint: "Always Misses" },
];

const REACTION_CHECK_MODES: ReadonlyArray<{
  mode: DeterministicReactionCheckMode;
  label: string;
  hint: string;
}> = [
  { mode: "NORMAL", label: "Normal 1d100", hint: "roll < Target Attr" },
  { mode: "FORCE_PASS", label: "Force Pass", hint: "roll = 1 < Attr" },
  { mode: "FORCE_FAIL", label: "Force Fail", hint: "roll = 100 ≥ Attr" },
];

export function CombatDebugTab({
  roomSnapshot,
  roomPlayerId,
  showTetherRadius,
  onToggleTetherRadius,
  onRefillResources,
  onResetCooldowns,
  onSetRngMode,
  onSetReactionCheckMode,
  onResetInvestigationStreak,
  onToggleDayNight,
  onAdvanceDay,
  onSpawnDummy,
  onSwapMaster,
  onSwapServant,
  onFillServantMana,
  onRefillBlackKeys,
  onGrantManaJewels,
  onDrainServantMana,
  onDrainMasterMana,
  onSpawnNearbyNpc,
  onDamageDummy,
}: CombatDebugTabProps) {
  const me = roomSnapshot?.players.find((p) => p.playerId === roomPlayerId) ?? null;
  const masterDef = me
    ? FATE_ZERO_MASTERS.find((m) => m.id === me.masterId) ?? FATE_ZERO_MASTERS[0]
    : null;
  const servantDef = me
    ? FATE_ZERO_SERVANTS.find((s) => s.id === me.servantId) ?? FATE_ZERO_SERVANTS[0]
    : null;
  const currentRng: DeterministicRngMode = roomSnapshot?.deterministicRng ?? "NORMAL";
  const currentReactionMode: DeterministicReactionCheckMode =
    roomSnapshot?.deterministicReactionCheck ?? "NORMAL";

  const tetherDist =
    me && me.servantPos
      ? Math.abs(me.pos.x - me.servantPos.x) + Math.abs(me.pos.y - me.servantPos.y)
      : 0;
  const tetherLimit = servantDef?.tetherRange ?? 15;
  const projectedUpkeep =
    me && servantDef && me.servantMaterialized
      ? computeTetherUpkeepForServant(me.servantId, tetherDist, tetherLimit)
      : 0;

  const phases = roomSnapshot?.lastTurnLog?.phases ?? [];

  return (
    <div className="space-y-4">
      {/* Servant Archetype Live Swap & NP Mana (2.4.6) */}
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Servant Archetype Swap & NP Mana (2.4.6)
          </span>
          {me && servantDef ? (
            <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
              {servantDef.servantClass} · {servantDef.trueName} ({me.servantMana}/{me.servantManaMax}M)
            </span>
          ) : null}
        </div>
        {!roomSnapshot || !me ? (
          <p className="text-[11px] text-[#8f98a8]">
            Connect to a room to swap your Servant live or fill Mana for Noble Phantasms.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {FATE_ZERO_SERVANTS.map((s) => {
                const active = me.servantId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSwapServant(s.id)}
                    className={`rounded border px-2 py-1 text-left transition ${
                      active
                        ? "border-amber-400 bg-amber-500/25 text-amber-100"
                        : "border-white/10 bg-black/35 text-[#cbd5e1] hover:border-amber-400/40 hover:text-white"
                    }`}
                  >
                    <div className="truncate text-[10px] font-bold">{s.trueName}</div>
                    <div className="truncate text-[9px] opacity-75">{s.servantClass}</div>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onFillServantMana}
                className="rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
              >
                Fill Mana for NP (100% + Reset NP CD)
              </button>
              {me.servantId === "diarmuid" ? (
                <span className="font-mono text-[10px] text-amber-200/90">
                  Eye of the Mind (+10% 1v1) · Gáe Buidhe / Gáe Dearg / Love Spot / Twin Spear
                </span>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Master Archetype Live Swap & Ammo (2.4.1) */}
      <div className="space-y-2 rounded-lg border border-sky-400/25 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-sky-300">
            Master Archetype Swap & Keys (2.4.1)
          </span>
          {me ? (
            <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-sky-200">
              {masterDef?.canonName ?? me.masterId} · Keys {me.ammo.blackKeys ?? 0}
            </span>
          ) : null}
        </div>
        {!roomSnapshot || !me ? (
          <p className="text-[11px] text-[#8f98a8]">
            Connect to a room to swap your Master archetype live or refill Black Keys.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {FATE_ZERO_MASTERS.map((m) => {
                const active = me.masterId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSwapMaster(m.id)}
                    className={`rounded border px-2 py-1 text-left transition ${
                      active
                        ? "border-sky-400 bg-sky-500/25 text-sky-100"
                        : "border-white/10 bg-black/35 text-[#cbd5e1] hover:border-sky-400/40 hover:text-white"
                    }`}
                  >
                    <div className="truncate text-[10px] font-bold">{m.canonName}</div>
                    <div className="truncate text-[9px] opacity-75">{m.title}</div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={onRefillBlackKeys}
                className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
              >
                Refill Black Keys (6)
              </button>
              <button
                type="button"
                onClick={onGrantManaJewels}
                className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
              >
                Grant +3 Mana Jewels
              </button>
              <button
                type="button"
                onClick={onDrainServantMana}
                className="rounded border border-sky-400/50 bg-sky-500/15 px-2 py-1.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
              >
                Drain Srv Mana (-200)
              </button>
              <button
                type="button"
                onClick={onDrainMasterMana}
                className="rounded border border-purple-400/50 bg-purple-500/15 px-2 py-1.5 text-[10px] font-bold text-purple-200 hover:bg-purple-500/25"
              >
                Drain Master Mana (0)
              </button>
            </div>
            {me.masterId === "kariya" ? (
              <div className="rounded border border-emerald-400/30 bg-black/40 px-2.5 py-1.5 font-mono text-[10px] text-emerald-200">
                <div>
                  Crest Worms Reserve: {Math.floor(Math.max(0, me.hp - 1) * 1.5)} Mana (1 HP =
                  1.5M, leaves 1 HP) · OOC Regen: +9.5 HP/t
                </div>
                <div className="text-[#9ba3b4]">
                  Spy Swarm:{" "}
                  {roomSnapshot.ownSpySwarm
                    ? `Active at (${roomSnapshot.ownSpySwarm.pos.x},${roomSnapshot.ownSpySwarm.pos.y},z=${roomSnapshot.ownSpySwarm.pos.z}) · ${roomSnapshot.ownSpySwarm.turnsRemaining}t left${roomSnapshot.ownSpySwarm.tailTargetPlayerId || roomSnapshot.ownSpySwarm.tailTargetNpcId ? " · Tailing Suspect" : ""}`
                    : "None deployed"}
                </div>
              </div>
            ) : null}
            {me.masterId === "ryuunosuke" ? (
              <div className="rounded border border-rose-400/30 bg-black/40 px-2.5 py-1.5 font-mono text-[10px] text-rose-200">
                <div>
                  Profane Mind: Immune to Magic Sensors · -60% Notebook near NPCs (≤4.5t) · Trail of
                  Terror zones: {roomSnapshot.trailOfTerrorZones?.length ?? 0}
                </div>
                <div className="text-[#9ba3b4]">
                  Statuses:{" "}
                  {me.masterStatuses.length > 0
                    ? me.masterStatuses.map((s) => `${s.kind}(${s.turnsRemaining}t)`).join(", ")
                    : "None"}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Resource & Cooldown Reset Controls */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-emerald-300">
          Combat Resources & Cooldowns
        </div>
        {!roomSnapshot ? (
          <p className="text-[11px] text-[#8f98a8]">
            Connect to a room to refill live Master/Servant HP, Mana, Stamina, Ammo, or reset
            cooldowns.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRefillResources(false)}
              className="rounded border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              Refill Me (HP/Mana/Ammo)
            </button>
            <button
              type="button"
              onClick={() => onRefillResources(true)}
              className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              Refill All Players
            </button>
            <button
              type="button"
              onClick={() => onResetCooldowns(false)}
              className="rounded border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
            >
              Reset My Cooldowns
            </button>
            <button
              type="button"
              onClick={() => onResetCooldowns(true)}
              className="rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              Reset All Cooldowns
            </button>
          </div>
        )}
      </div>

      {/* Deterministic RNG Override */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Deterministic 1d100 Combat RNG
          </span>
          <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
            {currentRng}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {RNG_MODES.map((entry) => {
            const active = currentRng === entry.mode;
            return (
              <button
                key={entry.mode}
                type="button"
                disabled={!roomSnapshot}
                onClick={() => onSetRngMode(entry.mode)}
                className={`rounded border px-2 py-1.5 text-left transition ${
                  active
                    ? "border-amber-400 bg-amber-500/20 text-amber-100"
                    : "border-white/10 bg-black/35 text-[#9ba3b4] hover:border-white/25 hover:text-white"
                } disabled:opacity-45`}
              >
                <div className="text-[11px] font-bold">{entry.label}</div>
                <div className="text-[9px] opacity-80">{entry.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Deterministic Reaction 1d100 Attribute Check Override */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Reaction 1d100 Attribute Check RNG
          </span>
          <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
            {currentReactionMode}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {REACTION_CHECK_MODES.map((entry) => {
            const active = currentReactionMode === entry.mode;
            return (
              <button
                key={entry.mode}
                type="button"
                disabled={!roomSnapshot}
                onClick={() => onSetReactionCheckMode(entry.mode)}
                className={`rounded border px-2 py-1.5 text-left transition ${
                  active
                    ? "border-amber-400 bg-amber-500/20 text-amber-100"
                    : "border-white/10 bg-black/35 text-[#9ba3b4] hover:border-white/25 hover:text-white"
                } disabled:opacity-45`}
              >
                <div className="text-[11px] font-bold">{entry.label}</div>
                <div className="text-[9px] opacity-80">{entry.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tether & Tactical Overlay */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-cyan-300">
            Servant Tether & ZoC Telemetry
          </span>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-cyan-200">
            <input
              type="checkbox"
              checked={showTetherRadius}
              onChange={(e) => onToggleTetherRadius(e.target.checked)}
            />
            Draw Tether Radius
          </label>
        </div>

        {me ? (
          <div className="grid grid-cols-2 gap-1.5 rounded bg-black/40 p-2 font-mono text-[10px]">
            <div>
              Master HP:{" "}
              <strong className="text-emerald-300">
                {me.hp}/{me.hpMax}
              </strong>{" "}
              {me.shield > 0 ? <span className="text-cyan-300">(+{me.shield})</span> : null}
            </div>
            <div>
              Master Mana:{" "}
              <strong className="text-sky-300">
                {me.mana}/{me.manaMax}
              </strong>
            </div>
            <div>
              Servant HP:{" "}
              <strong className="text-emerald-300">
                {me.servantHp}/{me.servantHpMax}
              </strong>{" "}
              {me.servantShield > 0 ? (
                <span className="text-cyan-300">(+{me.servantShield})</span>
              ) : null}
            </div>
            <div>
              Tether:{" "}
              <strong className={tetherDist > tetherLimit ? "text-rose-400" : "text-cyan-300"}>
                {tetherDist}/{tetherLimit}t
              </strong>{" "}
              ({projectedUpkeep} Mana/t)
            </div>
            <div>
              ZOC Tiles:{" "}
              <strong className="text-rose-300">{roomSnapshot?.zocTiles.length ?? 0}</strong>
            </div>
            <div>
              Traps Visible:{" "}
              <strong className="text-amber-300">{roomSnapshot?.visibleTraps.length ?? 0}</strong>
            </div>
            {me.masterId === "kayneth" ? (
              <>
                <div>
                  Volumen:{" "}
                  <strong className={(me.volumenCooldownTurns ?? 0) <= 0 ? "text-cyan-300" : "text-amber-300"}>
                    {(me.volumenCooldownTurns ?? 0) <= 0
                      ? "READY (130)"
                      : `CD ${me.volumenCooldownTurns}t`}
                  </strong>
                </div>
                <div>
                  Sensors:{" "}
                  <strong className="text-cyan-300">
                    {roomSnapshot?.ownMercurySensors?.length ?? 0}/2
                  </strong>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Investigation People Streak Telemetry */}
      {me && masterDef ? (
        <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-violet-300">
              Investigate People Counter-Intel
            </span>
            <button
              type="button"
              onClick={() => onResetInvestigationStreak(false)}
              className="rounded border border-violet-400/50 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200 hover:bg-violet-500/25"
            >
              Reset Streak
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded bg-black/40 p-2 font-mono text-[10px]">
            <div>
              Streak:{" "}
              <strong className="text-rose-300">
                {me.investigationStreak} (-{me.investigationStreak * 15})
              </strong>
            </div>
            <div>
              Next Roll:{" "}
              <strong className="text-emerald-300">
                &lt; {Math.max(0, masterDef.stats.int - me.investigationStreak * 15)}
              </strong>
            </div>
            <div>
              Idle Turns:{" "}
              <strong className="text-amber-300">{me.turnsSinceInvestigation}/3</strong>
            </div>
          </div>
        </div>
      ) : null}

      {/* Day / Night & Sign-Off Controls (Subphase 1.5.2) */}
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Day / Night & Sign-Off (1.5.2)
          </span>
          {roomSnapshot ? (
            <span className="font-mono text-[10px] text-[#cbd5e1]">
              Day {roomSnapshot.day} · {roomSnapshot.dayPhase} ({roomSnapshot.clockText})
            </span>
          ) : null}
        </div>
        {!roomSnapshot ? (
          <p className="text-[11px] text-[#8f98a8]">
            Connect to an active room to toggle Day/Night, advance days, or spawn a Combat Dummy.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleDayNight}
              className="rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
            >
              Toggle Day / Night
            </button>
            <button
              type="button"
              onClick={onAdvanceDay}
              className="rounded border border-indigo-400/50 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/25"
            >
              Advance +1 Day (+¥)
            </button>
            <button
              type="button"
              onClick={() => onSpawnDummy(false)}
              className="rounded border border-rose-400/50 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25"
            >
              Spawn Combat Dummy
            </button>
            <button
              type="button"
              onClick={() => onSpawnDummy(true)}
              className="rounded border border-white/20 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#cbd5e1] hover:bg-white/10"
            >
              Remove Dummy
            </button>
            <button
              type="button"
              onClick={() => onSpawnDummy(false, "tokiomi", false)}
              className="rounded border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              Spawn Tokiomi Dummy
            </button>
            <button
              type="button"
              onClick={() => onSpawnDummy(false, "ryuunosuke", false)}
              className="rounded border border-fuchsia-400/50 bg-fuchsia-500/15 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
            >
              Spawn Ryuunosuke Dummy
            </button>
            <button
              type="button"
              onClick={onSpawnNearbyNpc}
              className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              Spawn Nearby Night NPC
            </button>
            <button
              type="button"
              onClick={onDamageDummy}
              className="rounded border border-rose-400/50 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25"
            >
              Damage Dummy (50% HP)
            </button>
          </div>
        )}
      </div>

      {/* Phase 1-4 Resolution Log */}
      <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-[#c8aa6e]">
          Last Turn Resolution Log (Phases 1–4)
        </div>
        {phases.length === 0 ? (
          <p className="text-[11px] text-[#8f98a8]">
            Resolve a turn with combat actions, traps, or skills to inspect Phase 1–4 events here.
          </p>
        ) : (
          <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
            {phases.map((phase) => (
              <div
                key={phase.phase}
                className="rounded border border-white/5 bg-black/45 px-2 py-1 text-[#d7cfbc]"
              >
                <div>
                  <span className="font-bold text-amber-300">
                    [P{phase.phase} · {phase.phaseName}]
                  </span>{" "}
                  {phase.summary}
                </div>
                {phase.details.length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[9px] text-[#9ba3b4]">
                    {phase.details.map((detail, idx) => (
                      <li key={idx}>{detail}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
