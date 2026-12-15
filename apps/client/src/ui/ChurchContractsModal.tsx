import type { VisibleChurchContract } from "@hgw/shared";

interface ChurchContractsModalProps {
  isOpen: boolean;
  onClose: () => void;
  contracts: VisibleChurchContract[];
  insideChurch: boolean;
  onAcceptContract: (contractId: string) => void;
}

/**
 * Church Mediator Seal Contracts modal (Subphase 2.2.2):
 * - View active/completed anti-camping & repeat-offense bounties from anywhere
 * - Accepting a contract requires standing inside Sector 06 Church (Neutral Zone)
 */
export function ChurchContractsModal({
  isOpen,
  onClose,
  contracts,
  insideChurch,
  onAcceptContract,
}: ChurchContractsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
      <div className="fate-panel-crimson fate-corner-ornament flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl shadow-2xl">
        {/* Overseer Header */}
        <div className="px-6 pt-5 pb-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-rose-400/70 bg-rose-950/80 font-fate-serif text-[11px] font-bold text-rose-200 shadow-inner">
                  ✠
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-rose-300">
                  Holy Church Overseer · Sector 06 Sanctuary
                </span>
              </div>
              <h2 className="mt-1 font-fate-serif text-2xl font-bold tracking-wide text-[#faf2e4]">
                Church Command Seal Contracts
              </h2>
              <p className="mt-0.5 text-[11px] text-[#cbbec4]">
                Complete an accepted contract by destroying the camper&apos;s Bounded Field or
                eliminating the target to earn{" "}
                <strong className="tabular-nums text-rose-300">+1 Command Seal</strong> and{" "}
                <strong className="tabular-nums text-amber-300">+¥200</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-rose-300/30 bg-black/35 px-2.5 py-1 text-xs font-semibold text-[#e6d6da] transition hover:border-[#c8aa6e] hover:bg-white/10"
            >
              Close [Esc]
            </button>
          </div>
          <div className="fate-gold-divider mt-3" />
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-5">
          {!insideChurch ? (
            <div className="mb-4 rounded-lg border border-amber-400/40 bg-amber-950/30 px-3.5 py-2 text-[11px] text-amber-200">
              Read-only preview: walk inside the <strong>Church (Sector 06)</strong> to formally
              accept active Seal Contracts. Combat is disabled inside the Church Neutral Zone.
            </div>
          ) : (
            <div className="mb-4 rounded-lg border border-emerald-400/40 bg-emerald-950/30 px-3.5 py-2 text-[11px] text-emerald-200">
              Inside Church Neutral Zone — Overseer authority confirmed. You may accept active Seal
              Contracts below.
            </div>
          )}

          {contracts.length === 0 ? (
            <div className="rounded-xl border border-rose-300/15 bg-black/35 p-5 text-xs text-[#b5a7ad]">
              No Seal Contracts issued yet. Contracts appear automatically when a Master goes more
              than 24 consecutive turns without fighting another Master or Servant, or commits repeat
              Daytime offenses.
            </div>
          ) : (
            <div className="space-y-3">
              {contracts.map((c) => {
                const reasonLabel =
                  c.reason === "CAMPING"
                    ? "No PvP Combat (>24 Consecutive Turns)"
                    : "Repeat Daytime Secrecy Breach";
                const statusBadge =
                  c.status === "ACTIVE"
                    ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                    : c.status === "COMPLETED"
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-white/15 bg-white/5 text-[#94a3b8]";

                return (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c8aa6e]/30 bg-black/40 p-4 text-xs shadow-inner"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-fate-serif text-base font-bold text-[#faf2e4]">
                          {c.targetLabel}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${statusBadge}`}
                        >
                          {c.status}
                        </span>
                        {c.acceptedBySelf && c.status === "ACTIVE" ? (
                          <span className="rounded-full border border-emerald-400/55 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                            Seal Pledged
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[#cbbec4]">
                        Location:{" "}
                        {c.detailsRevealed && c.sectorId !== undefined ? (
                          <strong className="tabular-nums text-amber-300">
                            Sector 0{c.sectorId} ({c.sectorName})
                          </strong>
                        ) : (
                          <strong className="text-slate-300">
                            Classified — Visit Sector 06 Church to reveal
                          </strong>
                        )}{" "}
                        · Cause: <span className="text-[#f1e6e9]">{reasonLabel}</span>
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-[#9c8c93]">
                        Issued Turn {c.createdTurn} · Hunters Assigned: {c.acceptedCount} · Reward:{" "}
                        <span className="font-bold text-rose-300">+{c.rewardSeals} Seal</span> +{" "}
                        <span className="font-bold text-amber-300">¥{c.rewardYen}</span>
                      </div>
                    </div>

                    {c.status === "ACTIVE" && !c.isTargetSelf ? (
                      <button
                        type="button"
                        disabled={!insideChurch || c.acceptedBySelf}
                        onClick={() => onAcceptContract(c.id)}
                        className={`rounded-lg border px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition ${
                          c.acceptedBySelf
                            ? "cursor-default border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                            : insideChurch
                              ? "border-[#c8aa6e]/75 bg-gradient-to-b from-rose-700/80 to-rose-900/90 text-[#faf2e4] shadow-lg hover:border-[#facc15] hover:brightness-110"
                              : "cursor-not-allowed border-white/15 bg-black/45 text-[#64748b]"
                        }`}
                      >
                        {c.acceptedBySelf
                          ? "Contract Active"
                          : insideChurch
                            ? "Accept Contract"
                            : "Visit Church"}
                      </button>
                    ) : c.isTargetSelf && c.status === "ACTIVE" ? (
                      <span className="rounded-lg border border-rose-400/55 bg-rose-950/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                        Bounty on You
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
