import type { Status } from "@/lib/halo";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="13" cy="13" r="6" />
        <path d="M13 3v20M3 13h20" />
      </g>
      <g fill="none" className="stroke-accent" strokeWidth="1.4">
        <circle cx="19" cy="19" r="6" />
        <path d="M19 9v20M9 19h20" />
      </g>
    </svg>
  );
}

/** Patch = solid disc, baseline = hollow ring. Shapes differ so color is never the only cue. */
export function Mark({ side, className = "" }: { side: "base" | "head"; className?: string }) {
  return side === "head" ? (
    <svg viewBox="0 0 12 12" className={`size-3 ${className}`} aria-hidden="true">
      <circle cx="6" cy="6" r="5" className="fill-foreground" />
    </svg>
  ) : (
    <svg viewBox="0 0 12 12" className={`size-3 ${className}`} aria-hidden="true">
      <circle cx="6" cy="6" r="4.6" className="fill-none stroke-foreground" strokeWidth="1.6" />
    </svg>
  );
}

export const STATUS: Record<Status, { glyph: string; label: string; alert: boolean }> = {
  "check-failed": { glyph: "✕", label: "Check failed", alert: true },
  "head-only": { glyph: "◆", label: "Fits on patch only", alert: false },
  "base-only": { glyph: "✕", label: "Patch did not fit", alert: true },
  "no-fit": { glyph: "—", label: "Neither side fit", alert: false },
  noise: { glyph: "≈", label: "Within noise", alert: false },
  faster: { glyph: "▲", label: "Faster", alert: false },
  slower: { glyph: "▼", label: "Slower", alert: true },
  unmeasured: { glyph: "?", label: "Speed unavailable", alert: false },
};

export function StatusTag({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${s.alert ? "text-accent" : status === "head-only" ? "text-signal" : "text-muted-foreground"}`}>
      <span aria-hidden="true">{s.glyph}</span>
      {s.label}
    </span>
  );
}
