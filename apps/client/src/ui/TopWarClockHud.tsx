import type { DaytimeAlertMarker, DayPhase } from "@hgw/shared";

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
}: TopWarClockHudProps) {
  const isDay = dayPhase === "DAY";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-20 flex flex-col items-center gap-1.5 px-3">
      <div
        className={`pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-xl border px-3.5 py-1.5 text-xs shadow-xl backdrop-blur ${
          isDay
            ? "border-amber-400/55 bg-[#19150b]/92 text-[#f7eed7]"
            : "border-indigo-400/45 bg-[#0b101d]/92 text-[#dce6f7]"
        }`}
      >
        {/* Day / 14 */}
        <span className="font-fate-serif font-bold tracking-wide text-[#facc15]">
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
        <span className="font-mono text-xs font-bold text-white">
          {clockText} <span className="text-[10px] font-normal text-[#9ba3b4]">(T{turnNumber})</span>
        </span>

        <span className="h-3.5 w-px bg-white/15" />

        {/* Currency (¥) + Next-Day Daily Stipend Preview */}
        <span
          title={`Current funds: ¥${yen} · Next Dawn daily stipend: +¥${dailyStipend}/day`}
          className="inline-flex items-baseline gap-1 font-mono text-xs font-bold text-emerald-300"
        >
          <span>¥ {yen}</span>
          <span className="text-[10px] font-semibold text-amber-300/90">
            (+¥{dailyStipend}/d)
          </span>
        </span>

        <span className="h-3.5 w-px bg-white/15" />

        {/* Alive Teams */}
        <span className="font-mono text-[11px] text-[#cbd5e1]">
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
      </div>

      {/* Global Daytime Breach Alert Banner */}
      {daytimeAlerts.length > 0 ? (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-rose-500/80 bg-[#2a0912]/95 px-3.5 py-1 text-[11px] font-bold text-rose-100 shadow-lg backdrop-blur">
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
          <span className="uppercase tracking-wider text-rose-300">
            Breach of Magecraft Secrecy!
          </span>
          {daytimeAlerts.map((alert) => (
            <span
              key={alert.id}
              className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-rose-100"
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
