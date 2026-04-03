import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const toneMap = {
  "SOC 2": "bg-cyan-500/15 text-cyan-100 ring-cyan-400/30",
  "ISO 27001": "bg-teal-500/15 text-teal-100 ring-teal-400/30",
  "NIST CSF": "bg-blue-500/15 text-blue-100 ring-blue-400/30",
  "PCI DSS": "bg-amber-500/15 text-amber-100 ring-amber-400/30",
  HIPAA: "bg-fuchsia-500/15 text-fuchsia-100 ring-fuchsia-400/30",
  daily: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
  weekly: "bg-lime-500/15 text-lime-100 ring-lime-400/30",
  monthly: "bg-cyan-500/15 text-cyan-100 ring-cyan-400/30",
  quarterly: "bg-indigo-500/15 text-indigo-100 ring-indigo-400/30",
  annual: "bg-slate-500/15 text-slate-200 ring-slate-400/30",
  planned: "bg-slate-500/15 text-slate-200 ring-slate-400/30",
  active: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
  "needs-review": "bg-amber-500/15 text-amber-100 ring-amber-400/30",
  deficient: "bg-rose-500/15 text-rose-100 ring-rose-400/30",
  draft: "bg-slate-500/15 text-slate-200 ring-slate-400/30",
  requested: "bg-cyan-500/15 text-cyan-100 ring-cyan-400/30",
  "in-review": "bg-blue-500/15 text-blue-100 ring-blue-400/30",
  fulfilled: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
  overdue: "bg-rose-500/15 text-rose-100 ring-rose-400/30",
  low: "bg-sky-500/15 text-sky-100 ring-sky-400/30",
  medium: "bg-cyan-500/15 text-cyan-100 ring-cyan-400/30",
  high: "bg-orange-500/15 text-orange-100 ring-orange-400/30",
  critical: "bg-rose-500/15 text-rose-100 ring-rose-400/30",
  open: "bg-amber-500/15 text-amber-100 ring-amber-400/30",
  "in-progress": "bg-blue-500/15 text-blue-100 ring-blue-400/30",
  monitoring: "bg-indigo-500/15 text-indigo-100 ring-indigo-400/30",
  remediated: "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
  closed: "bg-slate-500/15 text-slate-200 ring-slate-400/30",
  "control-created": "bg-cyan-500/15 text-cyan-100 ring-cyan-400/30",
  "control-updated": "bg-teal-500/15 text-teal-100 ring-teal-400/30",
  "request-created": "bg-blue-500/15 text-blue-100 ring-blue-400/30",
  "request-updated": "bg-indigo-500/15 text-indigo-100 ring-indigo-400/30",
  "request-completed": "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
  "finding-created": "bg-orange-500/15 text-orange-100 ring-orange-400/30",
  "finding-updated": "bg-amber-500/15 text-amber-100 ring-amber-400/30",
  "finding-remediated": "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30",
} as const;

export function Badge({
  tone,
  children,
  className,
}: {
  tone: keyof typeof toneMap;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] ring-1 ring-inset",
        toneMap[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
