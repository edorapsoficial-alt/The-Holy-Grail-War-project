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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#c8aa6e]/55 bg-[#0d1119] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Mediator Bounty Board · Sector 06 Church
            </span>
            <h2 className="font-fate-serif text-xl font-bold text-[#f6eedc]">
              Church Command Seal Contracts
            </h2>
            <p className="mt-0.5 text-[11px] text-[#9ba3b4]">
              Complete an accepted contract by destroying the camper&apos;s Bounded Field or
              eliminating the target to earn <strong className="text-rose-300">+1 Command Seal</strong>{" "}
              and <strong className="text-amber-300">+¥200</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 px-2.5 py-1 text-xs text-[#b8b09c] hover:bg-white/10"
          >
            Close
          </button>
        </div>

        {!insideChurch ? (
          <div className="mt-3 rounded-lg border border-amber-400/35 bg-amber-950/25 px-3 py-2 text-[11px] text-amber-200">
            Read-only preview: walk inside the <strong>Church (Sector 06)</strong> to formally accept
            active Seal Contracts. Combat is disabled inside the Church Neutral Zone.
          </div>
        ) : (
          <div className="mt-3 rounded-lg border border-emerald-400/35 bg-emerald-950/25 px-3 py-2 text-[11px] text-emerald-200">
            Inside Church Neutral Zone — you may accept active Seal Contracts below.
          </div>
        )}

        {contracts.length === 0 ? (
          <div className="mt-4 rounded-lg border border-white/10 bg-[#121722] p-4 text-xs text-[#9ba3b4]">
            No Seal Contracts issued yet. Contracts appear automatically when a Master goes more
            than 24 consecutive turns without fighting another Master or Servant, or commits repeat
            Daytime offenses.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {contracts.map((c) => {
              const reasonLabel =
                c.reason === "CAMPING"
                  ? "No PvP Combat (>24 Consecutive Turns)"
                  : "Repeat Daytime Secrecy Breach";
              const statusBadge =
                c.status === "ACTIVE"
                  ? "border-rose-400/50 bg-rose-500/15 text-rose-200"
                  : c.status === "COMPLETED"
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-white/15 bg-white/5 text-[#94a3b8]";

              return (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#11151f] p-3.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-fate-serif text-sm font-bold text-[#f4ecd8]">
                        {c.targetLabel}
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${statusBadge}`}>
                        {c.status}
                      </span>
                      {c.acceptedBySelf && c.status === "ACTIVE" ? (
                        <span className="rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                          Accepted
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-[#9ba3b4]">
                      Location:{" "}
                      {c.detailsRevealed && c.sectorId !== undefined ? (
                        <strong className="text-amber-300">
                          Sector 0{c.sectorId} ({c.sectorName})
                        </strong>
                      ) : (
                        <strong className="text-slate-300">
                          Classified — Visit Sector 06 Church to reveal
                        </strong>
                      )}{" "}
                      · Cause: <span className="text-[#cbd5e1]">{reasonLabel}</span>
                    </div>
                    <div className="font-mono text-[10px] text-[#7e8799]">
                      Issued Turn {c.createdTurn} · Hunters Assigned: {c.acceptedCount} · Reward:{" "}
                      <span className="text-rose-300">+{c.rewardSeals} Seal</span> +{" "}
                      <span className="text-amber-300">¥{c.rewardYen}</span>
                    </div>
                  </div>

                  {c.status === "ACTIVE" && !c.isTargetSelf ? (
                    <button
                      type="button"
                      disabled={!insideChurch || c.acceptedBySelf}
                      onClick={() => onAcceptContract(c.id)}
                      className={`rounded border px-3 py-1.5 text-[11px] font-bold transition ${
                        c.acceptedBySelf
                          ? "cursor-default border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                          : insideChurch
                            ? "border-[#c8aa6e]/70 bg-[#c8aa6e]/20 text-[#f6eedc] hover:bg-[#c8aa6e]/35"
                            : "cursor-not-allowed border-white/15 bg-black/40 text-[#64748b]"
                      }`}
                    >
                      {c.acceptedBySelf
                        ? "Contract Active"
                        : insideChurch
                          ? "Accept Contract"
                          : "Visit Church"}
                    </button>
                  ) : c.isTargetSelf && c.status === "ACTIVE" ? (
                    <span className="rounded border border-rose-400/40 bg-rose-950/50 px-2.5 py-1 text-[10px] font-bold text-rose-200">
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
  );
}
