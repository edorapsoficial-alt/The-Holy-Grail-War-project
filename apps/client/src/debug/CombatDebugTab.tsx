import { useState } from "react";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeProgressiveTetherUpkeep,
  type CombatActorKind,
  type DeterministicReactionCheckMode,
  type DeterministicRngMode,
  type GridCoord,
  type QueuedCombatAction,
  type RoomSnapshot,
} from "@hgw/shared";

const DEBUG_TOOLS_ENABLED = import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "true";

type DummyDebuffKind =
  | "ROOTED"
  | "SILENCED"
  | "GANDR_CURSE"
  | "CURSED_WOUND"
  | "LOVE_SPOT"
  | "STUNNED";

const DUMMY_DEBUFF_OPTIONS: ReadonlyArray<{ kind: DummyDebuffKind; label: string }> = [
  { kind: "ROOTED", label: "ROOTED" },
  { kind: "SILENCED", label: "SILENCED" },
  { kind: "GANDR_CURSE", label: "GANDR_CURSE" },
  { kind: "CURSED_WOUND", label: "CURSED_WOUND" },
  { kind: "LOVE_SPOT", label: "LOVE_SPOT" },
  { kind: "STUNNED", label: "STUNNED" },
];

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
  onDebugConfigureDummy?: (opts: {
    masterId?: string;
    servantId?: string;
    servantMaterialized?: boolean;
    hpPct?: number;
    servantHpPct?: number;
    distanceTiles?: number;
  }) => void;
  onDebugSetDummyAction?: (
    action: QueuedCombatAction | null,
    actor?: CombatActorKind,
    movePath?: GridCoord[],
  ) => void;
  onDebugSpawnEnemyBounded?: (opts?: {
    level?: 1 | 2 | 3 | 4;
    targetSlotIndex?: number;
    buildingId?: string;
  }) => void;
  onDebugInspectEnemyView?: (enabled?: boolean, targetSlotIndex?: number) => void;
  onDebugForceDawn?: () => void;
  onDebugAddEnemyNotebook?: (opts: {
    targetSlotIndex?: number;
    masterPts?: number;
    servantPts?: number;
    basePts?: number;
  }) => void;
  onDebugSimulateTetherOut?: (distanceTiles?: number, consecutiveTurnsOut?: number) => void;
  onDebugTestDeathstruck?: (lethalDamage?: number) => void;
  onDebugResetDeathstruck?: (tokens?: number) => void;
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
  onDebugConfigureDummy,
  onDebugSetDummyAction,
  onDebugSpawnEnemyBounded,
  onDebugInspectEnemyView,
  onDebugForceDawn,
  onDebugAddEnemyNotebook,
  onDebugSimulateTetherOut,
  onDebugTestDeathstruck,
  onDebugResetDeathstruck,
}: CombatDebugTabProps) {
  const [dummyMasterId, setDummyMasterId] = useState(FATE_ZERO_MASTERS[1]?.id ?? "tokiomi");
  const [dummyServantId, setDummyServantId] = useState(FATE_ZERO_SERVANTS[1]?.id ?? "gilgamesh");
  const [dummyServantMat, setDummyServantMat] = useState(true);
  const [dummyHpPct, setDummyHpPct] = useState(100);
  const [debuffKind, setDebuffKind] = useState<DummyDebuffKind>("ROOTED");
  const [dummyScriptStatus, setDummyScriptStatus] = useState<string>("Idle");

  if (!DEBUG_TOOLS_ENABLED) return null;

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
  const tetherOutTurns = Math.max(1, me?.tetherOutTurns ?? 1);
  const projectedUpkeep =
    me && servantDef && me.servantMaterialized
      ? computeProgressiveTetherUpkeep(me.servantId, tetherDist, tetherLimit, tetherOutTurns)
      : 0;

  const phases = roomSnapshot?.lastTurnLog?.phases ?? [];
  const enemyPov = roomSnapshot?.debugEnemyPov ?? null;

  return (
    <div className="space-y-4">
      {/* Solo Skill Sandbox (1-Tab Tester) */}
      <div className="space-y-3 rounded-lg border border-violet-400/35 bg-[#121626] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wider text-violet-300">
            Solo Skill Sandbox (1-Tab Tester)
          </span>
          {me && servantDef ? (
            <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">
              {servantDef.trueName} · {me.servantMana}/{me.servantManaMax}M
            </span>
          ) : null}
        </div>

        {!roomSnapshot || !me ? (
          <p className="text-[11px] text-[#8f98a8]">
            Connect to a room to test all 8 Servants, configurable Dummy scripts, Bounded Fields, and Enemy POV in 1 tab.
          </p>
        ) : (
          <div className="space-y-3">
            {/* Quick Servant Switcher */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Quick Servant Switcher (All 8 Fate/Zero)
              </div>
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
              <button
                type="button"
                onClick={() => {
                  onFillServantMana();
                  onResetCooldowns(false);
                }}
                className="w-full rounded border border-amber-400/55 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
              >
                Fill Servant Mana 100% + Reset CDs
              </button>
            </div>

            {/* Configurable Target Dummy */}
            <div className="space-y-2 rounded border border-rose-400/25 bg-black/35 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  Configurable Target Dummy
                </span>
                <span className="font-mono text-[9px] text-[#9ba3b4]">
                  Script: <strong className="text-rose-200">{dummyScriptStatus}</strong>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <label className="space-y-0.5">
                  <span className="text-[#9ba3b4]">Dummy Master</span>
                  <select
                    value={dummyMasterId}
                    onChange={(e) => setDummyMasterId(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[#f4ecd8]"
                  >
                    {FATE_ZERO_MASTERS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.canonName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-0.5">
                  <span className="text-[#9ba3b4]">Dummy Servant</span>
                  <select
                    value={dummyServantId}
                    onChange={(e) => setDummyServantId(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[#f4ecd8]"
                  >
                    {FATE_ZERO_SERVANTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.trueName} ({s.servantClass})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-0.5">
                  <span className="text-[#9ba3b4]">Dummy HP%</span>
                  <select
                    value={dummyHpPct}
                    onChange={(e) => setDummyHpPct(Number(e.target.value))}
                    className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[#f4ecd8]"
                  >
                    {[100, 75, 50, 25, 10].map((pct) => (
                      <option key={pct} value={pct}>
                        {pct}% HP
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-end gap-1.5 pb-1 text-[#cbd5e1]">
                  <input
                    type="checkbox"
                    checked={dummyServantMat}
                    onChange={(e) => setDummyServantMat(e.target.checked)}
                    className="accent-rose-400"
                  />
                  Servant Materialized
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  onDebugConfigureDummy?.({
                    masterId: dummyMasterId,
                    servantId: dummyServantId,
                    servantMaterialized: dummyServantMat,
                    hpPct: dummyHpPct,
                    servantHpPct: dummyHpPct,
                  });
                }}
                className="w-full rounded border border-rose-400/60 bg-rose-500/20 px-2.5 py-1 text-[10px] font-bold text-rose-100 hover:bg-rose-500/30"
              >
                Apply Dummy Config
              </button>

              <div className="space-y-1 pt-1">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#9ba3b4]">
                  1-Click Dummy Script Action
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDummyScriptStatus("Idle");
                      onDebugSetDummyAction?.(null, "MASTER", []);
                    }}
                    className="rounded border border-white/15 bg-black/45 px-2 py-1 text-[10px] font-semibold text-[#cbd5e1] hover:bg-white/10"
                  >
                    Idle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDummyScriptStatus("Attack Me");
                      const actor: CombatActorKind = dummyServantMat ? "SERVANT" : "MASTER";
                      onDebugSetDummyAction?.(
                        {
                          actor,
                          slot: "BASIC",
                          targetEntityId: me.publicEntityId,
                          targetTile: me.pos,
                        },
                        actor,
                      );
                    }}
                    className="rounded border border-rose-400/50 bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    Attack Me
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDummyScriptStatus("Move Away 3t");
                      onDebugSetDummyAction?.(
                        {
                          actor: "MASTER",
                          slot: "BASIC",
                          targetEntityId: "DEBUG_MOVE_AWAY",
                        },
                        "MASTER",
                        [],
                      );
                    }}
                    className="rounded border border-sky-400/50 bg-sky-500/15 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    Move Away 3t (Ranged Evade)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDummyScriptStatus("Buff Golden Armor");
                      onDebugSetDummyAction?.(
                        {
                          actor: "SERVANT",
                          slot: "SKILL_3",
                          targetEntityId: "DEBUG_BUFF_GOLDEN_ARMOR",
                        },
                        "SERVANT",
                      );
                    }}
                    className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    Buff Golden Armor / Barrier
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDummyScriptStatus("Shop Buy");
                      onDebugSetDummyAction?.(
                        {
                          actor: "MASTER",
                          slot: "USE_ITEM",
                          targetEntityId: "DEBUG_SHOP_BUY:",
                        },
                        "MASTER",
                      );
                    }}
                    className="col-span-2 rounded border border-fuchsia-400/50 bg-fuchsia-500/15 px-2 py-1 text-[10px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25"
                  >
                    Dummy Shop Buy (Test Bug Injection)
                  </button>
                </div>
                <div className="flex gap-1.5 pt-0.5">
                  <select
                    value={debuffKind}
                    onChange={(e) => setDebuffKind(e.target.value as DummyDebuffKind)}
                    className="flex-1 rounded border border-white/15 bg-[#0b0e14] px-2 py-1 font-mono text-[10px] text-[#f4ecd8]"
                  >
                    {DUMMY_DEBUFF_OPTIONS.map((opt) => (
                      <option key={opt.kind} value={opt.kind}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setDummyScriptStatus(`Debuff Me: ${debuffKind}`);
                      onDebugSetDummyAction?.(
                        {
                          actor: "MASTER",
                          slot: "SKILL_1",
                          targetEntityId: `DEBUG_DEBUFF:${debuffKind}`,
                        },
                        "MASTER",
                      );
                    }}
                    className="rounded border border-purple-400/60 bg-purple-500/20 px-2.5 py-1 text-[10px] font-bold text-purple-200 hover:bg-purple-500/30"
                  >
                    Inflict Debuff On Me
                  </button>
                </div>
              </div>
            </div>

            {/* World & Edge-Case Triggers */}
            <div className="space-y-1.5 rounded border border-cyan-400/25 bg-black/35 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                World & Edge-Case Triggers
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onDebugSpawnEnemyBounded?.({ level: 4 })}
                  className="rounded border border-cyan-400/50 bg-cyan-500/15 px-2 py-1.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Spawn Enemy Bounded (Lv.4)
                </button>
                <button
                  type="button"
                  onClick={() => onDebugSimulateTetherOut?.(25, 3)}
                  className="rounded border border-rose-400/50 bg-rose-500/15 px-2 py-1.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  Simulate Tether Out (25t / 3t)
                </button>
                <button
                  type="button"
                  onClick={() => onDebugAddEnemyNotebook?.({ servantPts: 400, basePts: 400 })}
                  className="rounded border border-violet-400/50 bg-violet-500/15 px-2 py-1.5 text-[10px] font-bold text-violet-200 hover:bg-violet-500/25"
                >
                  Add Enemy Notebook (+400)
                </button>
                <button
                  type="button"
                  onClick={() => onDebugForceDawn?.()}
                  className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  Force Dawn Rollover
                </button>
                <button
                  type="button"
                  onClick={() => onDebugInspectEnemyView?.(!enemyPov)}
                  className={`col-span-2 rounded border px-2 py-1.5 text-[10px] font-bold transition ${
                    enemyPov
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                      : "border-white/20 bg-white/5 text-[#cbd5e1] hover:bg-white/10"
                  }`}
                >
                  {enemyPov ? "Enemy POV Inspector: ON (Refresh / Toggle Off)" : "Toggle Enemy POV Inspector"}
                </button>
              </div>

              {enemyPov ? (
                <div className="space-y-1.5 rounded border border-emerald-400/40 bg-[#081210] p-2 font-mono text-[10px] text-emerald-100">
                  <div className="flex items-center justify-between border-b border-white/10 pb-1">
                    <span className="font-bold text-emerald-300">Enemy POV Snapshot</span>
                    <span
                      className={
                        enemyPov.stealthVisible ? "font-bold text-rose-300" : "font-bold text-emerald-300"
                      }
                    >
                      {enemyPov.stealthVisible ? "VISIBLE" : "CONCEALED"} ({enemyPov.stealthReason})
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9px]">
                    <div>Master NB: {Math.round(enemyPov.enemyNotebookPct.masterPts / 10)}%</div>
                    <div>Servant NB: {Math.round(enemyPov.enemyNotebookPct.servantPts / 10)}%</div>
                    <div>Base NB: {Math.round(enemyPov.enemyNotebookPct.basePts / 10)}%</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-[#9ba3b4]">
                      Visible Summons/Clones ({enemyPov.visibleSummons.length}):
                    </div>
                    {enemyPov.visibleSummons.length === 0 ? (
                      <div className="text-[9px] text-[#64748b]">None visible to enemy</div>
                    ) : (
                      <div className="space-y-0.5">
                        {enemyPov.visibleSummons.map((vs) => (
                          <div key={vs.publicEntityId} className="text-[9px] text-cyan-200">
                            • {vs.kind} at ({vs.pos.x},{vs.pos.y}) — Shown HP: {vs.hp}/{vs.hpMax}
                            {vs.spoofOwnerHp ? " [Spoofed]" : ""}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {enemyPov.recentEnemyAlerts.length > 0 ? (
                    <div className="text-[9px] text-amber-200">
                      Alerts: {enemyPov.recentEnemyAlerts.join(" | ")}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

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

      {/* Deathstruck (Master Only) Debug Controls */}
      <div className="space-y-2 rounded-lg border border-amber-400/35 bg-[#121722] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Deathstruck (Master Only)
          </span>
          {me ? (
            <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
              Tokens: {me.deathstruckTokens ?? 3}/3 · UsedDay: {me.deathstruckUsedDay ?? "—"}
            </span>
          ) : null}
        </div>
        {!me ? (
          <p className="text-[11px] text-[#8f98a8]">Join an active match to test Deathstruck.</p>
        ) : (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onDebugTestDeathstruck?.(999)}
              className="rounded border border-rose-400/60 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-100 hover:bg-rose-500/30"
            >
              Deal Lethal Hit (Test Deathstruck)
            </button>
            <button
              type="button"
              onClick={() => onDebugResetDeathstruck?.(3)}
              className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              Reset Deathstruck (3/3)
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
