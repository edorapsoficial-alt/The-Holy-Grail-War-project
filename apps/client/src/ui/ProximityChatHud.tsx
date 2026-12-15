import { useEffect, useMemo, useRef, useState } from "react";
import { parseChatInput, type ProximityChatMessage } from "@hgw/shared";

interface ProximityChatHudProps {
  messages: ProximityChatMessage[];
  onSendChat: (text: string) => void;
}

/**
 * Bottom-Left Proximity Chat HUD (Subphase 1.4.2):
 * - Plain text transmits within 3 tiles ([3t Speech]), isolated indoors per building/floor
 * - Text wrapped in parentheses `(...)` whispers within 2 tiles ([2t Whisper])
 * - Server suppresses sender names until 50% Master Notebook discovery
 */
export function ProximityChatHud({ messages, onSendChat }: ProximityChatHudProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const previewMode = useMemo(() => parseChatInput(draft), [draft]);
  const isWhisper =
    previewMode?.mode === "WHISPER" ||
    (draft.trim().startsWith("(") && draft.trim().length >= 1);

  useEffect(() => {
    if (collapsed) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, collapsed]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseChatInput(draft);
    if (!parsed) return;
    onSendChat(draft);
    setDraft("");
  };

  return (
    <div
      data-hud-zone="proximity-chat"
      data-tutorial-target="proximity-chat"
      className="fate-panel pointer-events-auto fixed bottom-3 left-3 z-30 flex w-[296px] flex-col overflow-hidden rounded-xl backdrop-blur-md"
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="flex items-center justify-between border-b border-[#c8aa6e]/20 bg-black/25 px-3 py-1.5 text-left transition hover:bg-white/5"
      >
        <div className="flex items-center gap-2 text-[11px]">
          <span className="font-fate-serif font-bold uppercase tracking-wider text-[#f4ecd8]">
            Proximity Chat
          </span>
          <span
            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold tabular-nums ${
              isWhisper
                ? "border-purple-400/40 bg-purple-500/20 text-purple-300"
                : "border-sky-400/40 bg-sky-500/20 text-sky-300"
            }`}
          >
            {isWhisper ? "2t Whisper" : "3t Speech"}
          </span>
        </div>
        <span className="font-mono text-[10px] tabular-nums text-[#8f98a8]">
          {collapsed ? `Open (${messages.length})` : "Hide"}
        </span>
      </button>

      {!collapsed ? (
        <>
          {/* Message Feed */}
          <div
            ref={scrollRef}
            className="h-32 space-y-1.5 overflow-y-auto px-3 py-2 text-[11px]"
          >
            {messages.length === 0 ? (
              <div className="pt-6 text-center text-[10px] text-[#6d7688]">
                No messages heard nearby. Plain text reaches 3 tiles (isolated indoors); wrap in
                (parentheses) to whisper within 2 tiles.
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded px-2 py-1 leading-snug ${
                    msg.mode === "WHISPER"
                      ? "border border-purple-500/25 bg-purple-950/35 italic text-purple-200"
                      : "bg-white/5 text-[#e7dec8]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[9px] text-[#8f98a8]">
                    <span
                      className={`font-bold ${
                        msg.isSelf
                          ? "text-amber-300"
                          : msg.senderLabel === "Unknown"
                            ? "text-[#94a3b8]"
                            : "text-emerald-300"
                      }`}
                    >
                      {msg.senderLabel}
                      {msg.mode === "WHISPER" ? " [whisper]" : ""}
                    </span>
                    <span className="font-mono tabular-nums">
                      {msg.clockText} · {msg.distanceTiles}t
                    </span>
                  </div>
                  <div className="mt-0.5 break-words">{msg.text}</div>
                </div>
              ))
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-white/10 bg-black/40 p-2"
          >
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={240}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  isWhisper ? "(Whisper within 2 tiles...)" : "Speak (3t) or (whisper) (2t)..."
                }
                className={`w-full rounded border bg-[#11151f] px-2.5 py-1.5 text-[11px] text-[#f4ecd8] placeholder-[#667085] focus:outline-none ${
                  isWhisper
                    ? "border-purple-400/60 focus:border-purple-400"
                    : "border-white/15 focus:border-[#c8aa6e]"
                }`}
              />
              <button
                type="submit"
                disabled={!previewMode}
                className={`shrink-0 rounded px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-40 ${
                  isWhisper
                    ? "bg-purple-500 text-white hover:bg-purple-400"
                    : "bg-[#c8aa6e] text-[#0b0e14] hover:bg-[#dfc185]"
                }`}
              >
                Send
              </button>
            </div>
          </form>
        </>
      ) : null}
    </div>
  );
}
