import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./AppShell";
import { saveOnboardingMarks } from "../api/client";

// "Get started" checklist for a hospital that has just signed up.
// A step is done when its data exists, or when an admin ticks it by hand
// (e.g. "we don't run a blood bank") and saves.
const STEPS = [
  { key: "patients", label: "Upload your patients", hint: "Name, age, gender, blood group", icon: "users" },
  { key: "admissions", label: "Upload admissions", hint: "Fills in bed occupancy and department load", icon: "bed" },
  { key: "medicine_inventory", label: "Upload medicine stock", hint: "Unlocks expiry and reorder alerts", icon: "package" },
  { key: "blood_inventory", label: "Upload blood stock", hint: "Unlocks 7-day demand forecasts", icon: "droplet" },
  { key: "revenue_transactions", label: "Upload revenue", hint: "Unlocks revenue trends and the health score", icon: "trending-up" },
];

const TickIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>
);

function Check({ state, onToggle, label }) {
  // state: "auto" (data exists), "on" (ticked), "off"
  if (state === "auto") {
    return (
      <span title="Done: data uploaded" className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
        <TickIcon />
      </span>
    );
  }
  const on = state === "on";
  return (
    <button
      type="button" onClick={onToggle} role="checkbox" aria-checked={on}
      aria-label={`${on ? "Untick" : "Tick"} "${label}"`}
      className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 ${
        on ? "bg-brand-600 text-white" : "ring-2 ring-slate-300 hover:ring-brand-500 hover:bg-brand-50"
      }`}
    >
      {on && <TickIcon />}
    </button>
  );
}

function stepItems(status) {
  const marked = new Set(status.marked_done || []);
  return [
    ...STEPS.map((s) => ({ ...s, auto: (status.datasets[s.key] || 0) > 0, to: `/import?type=${s.key}` })),
    { key: "team", label: "Invite your team", hint: "Give each person the right role", icon: "user-plus", auto: status.team_size > 1, to: "/team" },
  ].map((i) => ({ ...i, saved: i.auto || marked.has(i.key) }));
}

// True once every step is either backed by data or ticked by an admin.
export function isSetupComplete(status) {
  return stepItems(status).every((i) => i.saved);
}

export default function GetStarted({ status, canUpload, compact = false, onSaved }) {
  const items = stepItems(status);
  const savedMarks = (status.marked_done || []).slice().sort();
  const [ticked, setTicked] = useState(() => new Set(savedMarks));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const doneCount = items.filter((i) => i.saved).length;
  if (doneCount === items.length) return null;

  const draft = [...ticked].sort();
  const dirty = draft.join() !== savedMarks.join();
  const shown = compact ? items.filter((i) => !i.saved) : items;

  const toggle = (key) => {
    setError("");
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await saveOnboardingMarks(draft);
      onSaved?.({ ...status, marked_done: res.marked_done });
    } catch (e) {
      setError(e?.response?.data?.detail || "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card mb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">Get started</div>
          <h2 className="mt-1.5 text-xl font-semibold text-slate-900">
            {compact ? "Finish setting up your hospital" : "Welcome! Let's bring your hospital's data in."}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-xl">
            {!compact && "Upload CSV exports from your current systems. Each file lights up more of the dashboard. "}
            Steps tick themselves when data arrives. If one doesn't apply to you, tick it and save.
          </p>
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
          const state = item.auto ? "auto" : ticked.has(item.key) ? "on" : "off";
          const done = state !== "off";
          const text = (
            <>
              <span className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0"><Icon name={item.icon} size={17} /></span>
              <span className="min-w-0">
                <span className={`block text-sm font-semibold ${done ? "text-slate-400 line-through" : "text-slate-900"}`}>{item.label}</span>
                <span className="block text-xs text-slate-500 truncate">{item.hint}</span>
              </span>
            </>
          );
          return (
            <div key={item.key} className={`flex items-center gap-3 rounded-xl ring-1 px-4 py-3 transition ${state === "on" ? "ring-brand-200 bg-brand-50/40" : "ring-slate-100"}`}>
              <Check state={state} label={item.label} onToggle={() => toggle(item.key)} />
              {item.auto || locked ? (
                <div className={`flex items-center gap-3 min-w-0 ${locked && !done ? "opacity-60" : ""}`}>{text}</div>
              ) : (
                <Link to={item.to} className="flex items-center gap-3 min-w-0 flex-1 rounded-lg hover:opacity-80 transition">{text}</Link>
              )}
            </div>
          );
        })}
      </div>

      {(dirty || error) && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {error && <span className="text-sm text-red-600 mr-auto">{error}</span>}
          {dirty && (
            <>
              <button type="button" onClick={() => { setTicked(new Set(savedMarks)); setError(""); }}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">
                Cancel
              </button>
              <button type="button" onClick={save} disabled={saving}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60">
                {saving ? "Saving…" : "Save progress"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
