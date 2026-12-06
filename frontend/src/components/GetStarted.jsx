import { Link } from "react-router-dom";
import { Icon } from "./AppShell";

// "Get started" checklist for a hospital that has just signed up.
const STEPS = [
  { key: "patients", label: "Upload your patients", hint: "Name, age, gender, blood group", icon: "users" },
  { key: "admissions", label: "Upload admissions", hint: "Fills in bed occupancy and department load", icon: "bed" },
  { key: "medicine_inventory", label: "Upload medicine stock", hint: "Unlocks expiry and reorder alerts", icon: "package" },
  { key: "blood_inventory", label: "Upload blood stock", hint: "Unlocks 7-day demand forecasts", icon: "droplet" },
  { key: "revenue_transactions", label: "Upload revenue", hint: "Unlocks revenue trends and the health score", icon: "trending-up" },
];

function Check({ done }) {
  return done ? (
    <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>
    </span>
  ) : (
    <span className="w-6 h-6 rounded-full ring-2 ring-slate-200 shrink-0" />
  );
}

export default function GetStarted({ status, canUpload, compact = false }) {
  const items = [
    ...STEPS.map((s) => ({ ...s, done: (status.datasets[s.key] || 0) > 0, to: `/import?type=${s.key}` })),
    { key: "team", label: "Invite your team", hint: "Give each person the right role", icon: "user-plus", done: status.team_size > 1, to: "/team" },
  ];
  const doneCount = items.filter((i) => i.done).length;
  if (doneCount === items.length) return null;
  const shown = compact ? items.filter((i) => !i.done) : items;

  return (
    <div className="card mb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">Get started</div>
          <h2 className="mt-1.5 text-xl font-semibold text-slate-900">
            {compact ? "Finish setting up your hospital" : "Welcome! Let's bring your hospital's data in."}
          </h2>
          {!compact && (
            <p className="text-sm text-slate-500 mt-1 max-w-xl">
              Upload CSV exports from your current systems. Each file lights up more of the dashboard. Every upload
              page has a template you can download.
            </p>
          )}
        </div>
        <div className="text-right">
          <div className="text-sm font-semibold text-slate-900">{doneCount} of {items.length} done</div>
          <div className="mt-2 w-40 h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(doneCount / items.length) * 100}%` }} />
          </div>
        </div>
      </div>

      {!canUpload && (
        <div className="mt-5 text-sm text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-4 py-3">
          Data import is included from the Professional plan. <Link to="/pricing" className="font-semibold underline">See plans</Link>
        </div>
      )}

      <div className={`mt-5 grid gap-3 ${compact ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}>
        {shown.map((item) => {
          const locked = item.key !== "team" && !canUpload;
          const body = (
            <>
              <Check done={item.done} />
              <span className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0"><Icon name={item.icon} size={17} /></span>
              <span className="min-w-0">
                <span className={`block text-sm font-semibold ${item.done ? "text-slate-400 line-through" : "text-slate-900"}`}>{item.label}</span>
                <span className="block text-xs text-slate-500 truncate">{item.hint}</span>
              </span>
            </>
          );
          const cls = "flex items-center gap-3 rounded-xl ring-1 ring-slate-100 px-4 py-3";
          return item.done || locked ? (
            <div key={item.key} className={`${cls} ${locked ? "opacity-60" : ""}`}>{body}</div>
          ) : (
            <Link key={item.key} to={item.to} className={`${cls} hover:ring-brand-300 hover:bg-brand-50/40 transition`}>{body}</Link>
          );
        })}
      </div>
    </div>
  );
}
