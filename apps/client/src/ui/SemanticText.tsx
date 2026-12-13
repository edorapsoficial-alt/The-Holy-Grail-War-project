import { SEMANTIC_COLORS, parseSemanticText, type SemanticTokenType } from "@hgw/shared";

interface SemanticTextProps {
  text: string;
  className?: string;
}

export function SemanticText({ text, className = "" }: SemanticTextProps) {
  const segments = parseSemanticText(text);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (!seg.token) {
          return <span key={idx}>{seg.text}</span>;
        }
        const meta = SEMANTIC_COLORS[seg.token];
        return (
          <span
            key={idx}
            style={{
              color: meta.hex,
              backgroundColor: meta.bgHex,
              borderColor: `${meta.hex}44`,
            }}
            className="mx-0.5 inline-block rounded border px-1 py-0.2 font-semibold"
          >
            {seg.text}
          </span>
        );
      })}
    </span>
  );
}

export function SemanticTagBadge({ tag }: { tag: SemanticTokenType }) {
  const meta = SEMANTIC_COLORS[tag];
  return (
    <span
      style={{
        color: meta.hex,
        backgroundColor: meta.bgHex,
        borderColor: `${meta.hex}55`,
      }}
      className="rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
    >
      {meta.label}
    </span>
  );
}
