import { useEffect, useState } from "react";
import { PRIMARY, GRID, OK, WARN, DANGER } from "../theme";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { getExecutiveDashboard, getActiveRecommendations, dismissRecommendation, markRecommendationDone } from "../api/client";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import executivePhoto from "../assets/banners/executive.webp";
import KPICard from "../components/KPICard";

const CATEGORY_LABELS = {
  cost_optimization: "Cost Optimization",
  revenue_opportunity: "Revenue Opportunity",
  risk_alert: "Risk Alert",
  operational: "Operational Efficiency",
  compliance: "Compliance",
};

const URGENCY_DOT = {
  high: "bg-red-500",
  medium: "bg-amber-500",
  low: "bg-slate-400",
};

const SUB_SCORE_LABELS = {
  financial: "Financial Health",
  operational: "Operational Efficiency",
  inventory: "Inventory Management",
  compliance: "Compliance Readiness",
  patient_care: "Patient Care Quality",
};

const SEVERITY_STYLE = {
  critical: "bg-rose-50 text-rose-700 border-rose-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  info: "bg-slate-100 text-slate-600 border-slate-200",
};

function scoreColor(score) {
  if (score >= 80) return OK; // emerald
  if (score >= 60) return WARN; // amber
  return DANGER; // red
}

function HealthGauge({ score }) {
  const color = scoreColor(score);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - score / 100);
  return (
    <div className="relative w-40 h-40 mx-auto">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r="54" fill="none" stroke={GRID} strokeWidth="10" />
        <circle
          cx="60" cy="60" r="54" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold text-slate-800">{score}</span>
        <span className="text-xs text-slate-400">/ 100</span>
      </div>
    </div>
  );
}

export default function Executive() {
  const [data, setData] = useState(null);
  const [recs, setRecs] = useState(null);

  useEffect(() => {
    getExecutiveDashboard().then(setData);
    getActiveRecommendations().then(setRecs);
  }, []);

  async function handleDismiss(id) {
    setRecs((prev) => prev.filter((r) => r.id !== id)); // optimistic
    try {
      await dismissRecommendation(id);
    } catch {
      getActiveRecommendations().then(setRecs); // resync on failure
    }
  }

  async function handleDone(id) {
    setRecs((prev) => prev.filter((r) => r.id !== id)); // optimistic
    try {
      await markRecommendationDone(id);
    } catch {
      getActiveRecommendations().then(setRecs);
    }
  }

  if (!data) return <Loading label="Building your command center…" />;

  const { health_score, kpis, revenue_trend, alerts_feed, upcoming_expirations } = data;

  return (
    <div>
      <PhotoBanner
        image={executivePhoto} eyebrow="Insights" icon="activity" position="center 40%"
        title="Executive Dashboard"
        subtitle="Everything that matters, in one place."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Health Score card */}
        <div className="card lg:col-span-1">
          <div className="text-sm font-semibold text-slate-700 mb-2">Hospital Health Score</div>
          <HealthGauge score={health_score.overall_score} />
          <p className="text-xs text-slate-500 text-center mt-3">{health_score.insight}</p>
          <div className="mt-4 space-y-2">
            {Object.entries(health_score.sub_scores).map(([key, val]) => (
              <div key={key} className="flex items-center gap-2 text-xs">
                <span className="w-32 text-slate-500 shrink-0">{SUB_SCORE_LABELS[key] || key}</span>
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${val}%`, backgroundColor: scoreColor(val) }} />
                </div>
                <span className="w-8 text-right font-medium text-slate-600">{val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* KPI cards + revenue trend */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KPICard label="Patients Today" value={kpis.patients_today} />
            <KPICard label="Revenue MTD" value={kpis.revenue_mtd >= 100000 ? `₹${(kpis.revenue_mtd / 100000).toFixed(1)}L` : `₹${Math.round(kpis.revenue_mtd).toLocaleString("en-IN")}`} />
            <KPICard label="Active Admissions" value={kpis.active_admissions} />
            <KPICard label="Critical Alerts" value={kpis.critical_alerts_count} />
          </div>

          <div className="card">
            <div className="text-sm font-semibold text-slate-700 mb-3">Revenue — Last 30 Days</div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={revenue_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => `₹${Math.round(v).toLocaleString("en-IN")}`} />
                <Line type="monotone" dataKey="amount" stroke={PRIMARY} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card mb-6">
        <div className="text-sm font-semibold text-slate-700 mb-3">AI Recommendations</div>
        {recs === null ? (
          <p className="text-sm text-slate-400 py-4 text-center">Loading recommendations…</p>
        ) : recs.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No open recommendations — everything looks on track.</p>
        ) : (
          <div className="space-y-2">
            {recs.map((r) => (
              <div key={r.id} className="flex items-start gap-3 border border-slate-100 rounded-lg px-3 py-2.5">
                <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${URGENCY_DOT[r.urgency] || URGENCY_DOT.medium}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mb-0.5">
                    {CATEGORY_LABELS[r.category] || r.category}
                  </div>
                  <div className="text-sm text-slate-700">{r.text}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => handleDone(r.id)} className="text-xs font-medium text-emerald-600 hover:underline">
                    Mark Done
                  </button>
                  <button onClick={() => handleDismiss(r.id)} className="text-xs font-medium text-slate-400 hover:underline">
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alerts feed */}
        <div className="card">
          <div className="text-sm font-semibold text-slate-700 mb-3">Recent Alerts</div>
          {alerts_feed.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No recent alerts.</p>
          ) : (
            <div className="space-y-2">
              {alerts_feed.map((a) => (
                <div key={a.id} className={`text-xs border rounded-lg px-3 py-2 ${SEVERITY_STYLE[a.severity] || SEVERITY_STYLE.info}`}>
                  <div className="font-semibold uppercase tracking-wide text-[10px] mb-0.5">{a.alert_type?.replace(/_/g, " ")}</div>
                  {a.message}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming expirations */}
        <div className="card">
          <div className="text-sm font-semibold text-slate-700 mb-3">Upcoming License Expirations (30 days)</div>
          {upcoming_expirations.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Nothing expiring soon.</p>
          ) : (
            <div className="space-y-2">
              {upcoming_expirations.map((e, i) => (
                <div key={i} className="flex items-center justify-between text-sm border-b border-slate-100 last:border-0 py-2">
                  <span className="text-slate-700">{e.type}</span>
                  <span className={`text-xs font-semibold ${e.days_left <= 7 ? "text-red-600" : "text-amber-600"}`}>
                    {e.days_left} day{e.days_left === 1 ? "" : "s"} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
