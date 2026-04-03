import { percentWidth } from "@/lib/utils";

export function TrendChart({
  title,
  description,
  data,
}: {
  title: string;
  description: string;
  data: Array<{ label: string; value: number }>;
}) {
  const maxValue = Math.max(1, ...data.map((entry) => entry.value));

  return (
    <div className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5">
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
      <div className="mt-5 space-y-3">
        {data.map((entry) => (
          <div key={entry.label} className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="uppercase tracking-[0.18em] text-slate-200">{entry.label}</span>
              <span className="text-slate-400">{entry.value}</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/5">
              <div
                className="h-2.5 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-lime-300"
                style={{ width: percentWidth(entry.value, maxValue) }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
