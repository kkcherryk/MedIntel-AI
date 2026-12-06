export function StatusBadge({ status }) {
  const map = {
    OK: "badge-ok", LOW: "badge-low", LOW_STOCK: "badge-low",
    CRITICAL: "badge-critical", EXPIRED: "badge-critical", EXPIRING_SOON: "badge-warning", WARNING: "badge-warning",
  };
  return <span className={`badge ${map[status] || "badge-ok"}`}>{String(status).replace(/_/g, " ")}</span>;
}

export function Loading({ label = "Loading…" }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-400 text-sm gap-3">
      <div className="relative w-8 h-8">
        <div className="absolute inset-0 rounded-full border-[3px] border-brand-100" />
        <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-brand-500 animate-spin" />
      </div>
      {label}
    </div>
  );
}

export function SectionTitle({ children, subtitle }) {
  return (
    <div className="mb-6">
      <h1 className="text-[26px] leading-tight font-bold text-slate-900 tracking-tight">{children}</h1>
      {subtitle && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{subtitle}</p>}
    </div>
  );
}

export function NoAccess({ title = "No access", message }) {
  return (
    <div className="card text-center py-20">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </div>
      <div className="text-lg font-semibold text-slate-800">{title}</div>
      <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
        {message || "Your role doesn't include this module. Ask your hospital admin if you need access."}
      </p>
    </div>
  );
}
