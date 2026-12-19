import { NodeType } from "@/lib/types";

/** The small icon that identifies a block type. Inherits its color from the parent. */
export function NodeIcon({ type, size = 15 }: { type: NodeType; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 20 20" className="shrink-0">
      {(type === "scope" || type === "decision") && (
        <path d="M10 1.5L18.5 10L10 18.5L1.5 10Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      )}
      {type === "scope" && <path d="M10 6L14 10L10 14L6 10Z" fill="currentColor" />}
      {type === "decision" && <circle cx="10" cy="10" r="2.2" fill="currentColor" />}
      {type === "process" && <path d="M3 3H17V17H3Z" fill="currentColor" />}
      {type === "output" && (
        <>
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="10" cy="10" r="4.4" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export const MINI_SHAPE: Record<NodeType, string> = {
  scope: "M1 13L9 1H35L43 13L35 25H9Z",
  process: "M2 2H42V24H2Z",
  decision: "M1 13L22 1L43 13L22 25Z",
  output: "M13 1H31A12 12 0 0 1 31 25H13A12 12 0 0 1 13 1Z",
};

/** The block's shape and color at a small size, as it appears on the map. */
export function MiniShape({ type, width = 44, className }: { type: NodeType; width?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={width} height={(width * 26) / 44} viewBox="0 0 44 26" className={`shrink-0 ${className ?? ""}`}>
      <path d={MINI_SHAPE[type]} fill={`var(--accent-${type})`} />
    </svg>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none"
      stroke="currentColor" strokeWidth="2" className={`shrink-0 ${open ? "rotate-180" : ""}`}
    >
      <path d="M2 4L6 8L10 4" />
    </svg>
  );
}
