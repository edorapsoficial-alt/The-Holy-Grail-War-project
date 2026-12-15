import type { DaytimeAlertMarker, DayPhase, EndgameEscalationState } from "@hgw/shared";

interface TopWarClockHudProps {
  day: number;
  dayPhase: DayPhase;
  clockText: string;
  turnNumber: number;
  yen: number;
  dailyStipend: number;
  aliveCount: number;
  totalTeams: number;
  daytimeAlerts: DaytimeAlertMarker[];
  endgameEscalation?: EndgameEscalationState | null;
  inGrailDistrict?: boolean;
  onInspectClock?: () => void;
}

/**
 * Top-Center War Clock, Day/Night Phase, Currency (¥) & Daytime Breach Banner (Subphase 1.5.2).
 */
export function TopWarClockHud({
  day,
  dayPhase,
  clockText,
  turnNumber,
  yen,
  dailyStipend,
  aliveCount,
  totalTeams,
  daytimeAlerts,
  endgameEscalation = null,
  inGrailDistrict = false,
  onInspectClock,
}: TopWarClockHudProps) {
  const isDay = dayPhase === "DAY";
  const showGrailPill = Boolean(
    endgameEscalation?.day12Active && endgameEscalation.grailSectorId != null,
  );
  const grailSectorCode = showGrailPill
    ? `S${String(endgameEscalation!.grailSectorId).padStart(2, "0")}`
    : null;
  const showStormWarning = Boolean(endgameEscalation?.day14NightActive && !inGrailDistrict);

  return (
    <div
      data-hud-zone="top-clock"
      className="pointer-events-none fixed inset-x-0 top-2.5 z-20 flex flex-col items-center gap-1.5 px-3"
    >
      <div
        data-tutorial-target="top-clock"
        onClick={onInspectClock}
        onMouseEnter={onInspectClock}
        className={`pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs shadow-2xl backdrop-blur-md ${
          isDay
            ? "border-[#c8aa6e]/65 bg-gradient-to-b from-[#1d170b]/95 to-[#120e07]/95 text-[#f7eed7]"
            : "border-indigo-400/50 bg-gradient-to-b from-[#101628]/95 to-[#090d16]/95 text-[#dce6f7]"
        }`}
      >
        {/* Day / 14 */}
        <span className="font-fate-serif font-bold tracking-wide tabular-nums text-[#facc15]">
          DAY {day} / 14
        </span>

        {/* Day / Night Pill */}
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            isDay
              ? "border-amber-300/60 bg-amber-400/20 text-amber-200"
              : "border-indigo-300/50 bg-indigo-500/20 text-indigo-200"
          }`}
        >
          <span>{isDay ? "☀" : "☾"}</span>
          <span>{isDay ? "Day" : "Night"}</span>
        </span>

        {/* HH:MM Clock & Turn */}
        <span className="font-mono text-xs font-bold tabular-nums text-white">
          {clockText}{" "}
          <span className="text-[10px] font-normal text-[#9ba3b4]">(T{turnNumber})</span>
        </span>

        <span className="h-3.5 w-px bg-white/15" />

        {/* Currency (¥) + Next-Day Daily Stipend Preview */}
        <span
          title={`Current funds: ¥${yen} · Next Dawn daily stipend: +¥${dailyStipend}/day`}
          className="inline-flex items-baseline gap-1 font-mono text-xs font-bold tabular-nums text-emerald-300"
        >
          <span>¥ {yen}</span>
          <span className="text-[10px] font-semibold text-amber-300/90">
            (+¥{dailyStipend}/d)
          </span>
        </span>

        <span className="h-3.5 w-px bg-white/15" />

        {/* Alive Teams */}
        <span className="font-mono text-[11px] tabular-nums text-[#cbd5e1]">
          Alive <strong className="text-white">{aliveCount}</strong>/{totalTeams}
        </span>

        {/* Daytime Secrecy Warning */}
        {isDay ? (
          <span
            title="Attacking during Daytime triggers a 3-turn global alert and +35% Intel leak to all rivals."
            className="rounded border border-rose-400/60 bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-200"
          >
            Daytime Taboo
          </span>
        ) : null}

        {/* Day 12+ Grail Manifestation Sector Pill */}
        {showGrailPill && grailSectorCode ? (
          <span
            title={`Holy Grail Manifestation Site: ${endgameEscalation?.grailSectorName ?? grailSectorCode}`}
            className="rounded border border-amber-300/75 bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200 shadow-[0_0_8px_rgba(250,204,21,0.35)]"
          >
            ★ GRAIL: {grailSectorCode}
          </span>
        ) : null}

        {/* Day 14 Night Grail Storm Drain Warning */}
        {showStormWarning ? (
          <span
            title="Day 14 Grail Storm active: Masters and materialized Servants outside the Grail district lose 15% Max HP/Mana each turn."
            className="animate-pulse rounded border border-rose-400/80 bg-rose-600/35 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-100"
          >
            STORM -15%
          </span>
        ) : null}
      </div>

      {/* Global Daytime Breach Alert Banner */}
      {daytimeAlerts.length > 0 ? (
        <div className="fate-panel-crimson pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg px-3.5 py-1 text-[11px] font-bold text-rose-100 shadow-lg backdrop-blur">
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
          <span className="font-fate-serif uppercase tracking-wider text-rose-300">
            Breach of Magecraft Secrecy!
          </span>
          {daytimeAlerts.map((alert) => (
            <span
              key={alert.id}
              className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-rose-100"
            >
              Slot #{alert.offenderSlotIndex || "?"} @ ({alert.pos.x},{alert.pos.y},z={alert.pos.z}) ·{" "}
              {alert.turnsRemaining}t{alert.repeatOffense ? " · REPEAT!" : ""}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
