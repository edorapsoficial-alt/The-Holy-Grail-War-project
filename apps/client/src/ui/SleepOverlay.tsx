import { useEffect, useState } from "react";
import type { RoomPlayerState, RoomSnapshot } from "@hgw/shared";

interface SleepOverlayProps {
  snapshot: RoomSnapshot;
  me: RoomPlayerState;
  onSetSleepState: (sleeping: boolean, healServant?: boolean) => void;
  onToggleReady: () => void;
}

/**
 * Pure-black sensory deprivation screen (Subphase 2.2.2):
 * - Mutes all HTML media audio while asleep
 * - Hides map, entities, proximity chat, and turn logs
 * - Displays own recovery progress, Servant-heal toggle, Ready toggle, and Wake Up action
 */
export function SleepOverlay({
  snapshot,
  me,
  onSetSleepState,
  onToggleReady,
}: SleepOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    snapshot.turnEndsAt ? Math.max(0, Math.ceil((snapshot.turnEndsAt - Date.now()) / 1000)) : 0,
  );

  useEffect(() => {
    const mediaEls = Array.from(
      document.querySelectorAll<HTMLMediaElement>("audio, video"),
    );
    const prevMuted = new Map<HTMLMediaElement, boolean>();
    for (const el of mediaEls) {
      prevMuted.set(el, el.muted);
      el.muted = true;
    }
    return () => {
      for (const [el, wasMuted] of prevMuted.entries()) {
        el.muted = wasMuted;
      }
    };
  }, []);

  useEffect(() => {
    const update = () => {
      if (snapshot.timerPaused && snapshot.remainingMsWhenPaused !== null) {
        setSecondsLeft(Math.max(0, Math.ceil(snapshot.remainingMsWhenPaused / 1000)));
      } else if (snapshot.turnEndsAt) {
        setSecondsLeft(Math.max(0, Math.ceil((snapshot.turnEndsAt - Date.now()) / 1000)));
      } else {
        setSecondsLeft(0);
      }
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [snapshot.turnEndsAt, snapshot.timerPaused, snapshot.remainingMsWhenPaused]);

  const hpPct = Math.round((me.hp / Math.max(1, me.hpMax)) * 100);
  const manaPct = Math.round((me.mana / Math.max(1, me.manaMax)) * 100);
  const staPct = Math.round((me.stamina / Math.max(1, me.staminaMax)) * 100);
  const srvHpPct = Math.round((me.servantHp / Math.max(1, me.servantHpMax)) * 100);
  const srvManaPct = Math.round((me.servantMana / Math.max(1, me.servantManaMax)) * 100);

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black px-4 text-[#f4ecd8]">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-indigo-400/25 bg-[#06080f] p-6 shadow-2xl">
        {/* Header */}
        <div className="space-y-1 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/35 bg-indigo-500/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-indigo-300">
            🌙 Asleep · Sensory Deprivation Active
          </div>
          <h2 className="font-fate-serif text-xl font-bold text-[#f6eedc]">
            Nighttime Rest — Day {snapshot.day} · {snapshot.clockText}
          </h2>
          <p className="text-[11px] text-[#7e8799]">
            Game audio muted · Map vision &amp; proximity chat disabled while sleeping.
            Beware of Stealth Ambush (100% Hit · 2× Damage).
          </p>
        </div>

        {/* Turn Clock */}
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/60 px-3.5 py-2 font-mono text-xs">
          <span className="text-[#9ba3b4]">
            Turn {snapshot.turnNumber} · {snapshot.dayPhase}
          </span>
          <span className="font-bold text-indigo-300">
            {snapshot.timerPaused ? `PAUSED (${secondsLeft}s)` : `${secondsLeft}s`}
          </span>
        </div>

        {/* Own Recovery Bars */}
        <div className="space-y-2.5 rounded-lg border border-white/10 bg-black/50 p-3.5 text-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Gradual Recovery (+15% HP/Mana min 20 · +35 Sta / turn)
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-emerald-300">Master HP</span>
              <span>
                {me.hp} / {me.hpMax}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${hpPct}%` }} />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-sky-300">Master Mana</span>
              <span>
                {me.mana} / {me.manaMax}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-sky-500 transition-all" style={{ width: `${manaPct}%` }} />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-amber-300">Stamina</span>
              <span>
                {me.stamina} / {me.staminaMax}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${staPct}%` }} />
            </div>
          </div>

          <div className="border-t border-white/10 pt-2 space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-emerald-200/80">Servant HP</span>
              <span>
                {me.servantHp} / {me.servantHpMax}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-emerald-400/80 transition-all"
                style={{ width: `${srvHpPct}%` }}
              />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-[#8f98a8]">
              <span>Servant Mana</span>
              <span>
                {me.servantMana} / {me.servantManaMax} ({srvManaPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Servant Heal Toggle */}
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-indigo-400/25 bg-indigo-950/20 px-3.5 py-2.5 text-xs">
          <div>
            <div className="font-bold text-indigo-200">Heal Servant While Sleeping</div>
            <div className="text-[10px] text-[#9ba3b4]">
              Drains up to 15 Master Mana/t to restore +12% Servant Max HP
            </div>
          </div>
          <input
            type="checkbox"
            checked={me.sleepHealServant}
            onChange={(e) => onSetSleepState(true, e.target.checked)}
            className="h-4 w-4 accent-indigo-400"
          />
        </label>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onToggleReady}
            className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
              me.ready
                ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                : "border-indigo-400/50 bg-indigo-500/15 text-indigo-100 hover:bg-indigo-500/30"
            }`}
          >
            {me.ready ? "Ready ✓ (Sleeping)" : "End Turn (Keep Sleeping)"}
          </button>
          <button
            type="button"
            onClick={() => onSetSleepState(false)}
            className="rounded-lg border border-amber-400/70 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/35"
          >
            Wake Up Now
          </button>
        </div>
      </div>
    </div>
  );
}
