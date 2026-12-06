export default function KPICard({ label, value, unit = "", trend, sublabel }) {
  const hasTrend = trend !== undefined && trend !== null;
  const up = hasTrend && trend >= 0;
  return (
    <div className="card relative overflow-hidden">
      <div className="text-[11.5px] uppercase tracking-[0.08em] font-semibold text-slate-400">{label}</div>
      <div className="flex items-baseline gap-1 mt-2.5">
        <span className="kpi-value">{value}</span>
        {unit && <span className="text-sm text-slate-400">{unit}</span>}
      </div>
      {hasTrend ? (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 mt-2.5">
          <span className={`inline-flex items-center gap-0.5 whitespace-nowrap text-[11.5px] font-semibold px-1.5 py-0.5 rounded-md ${
            up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
          }`}>
            {up ? "↑" : "↓"} {Math.abs(trend)}%
          </span>
          <span className="text-xs text-slate-400 whitespace-nowrap">{sublabel || "vs. prior period"}</span>
        </div>
      ) : (
        sublabel && <div className="text-xs text-slate-400 mt-2.5">{sublabel}</div>
      )}
    </div>
  );
}
