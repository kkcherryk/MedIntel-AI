import { useEffect, useState } from "react";
import { getComplianceChecklist, getComplianceSummary, updateChecklistItem, getLicenses } from "../api/client";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import compliancePhoto from "../assets/banners/compliance.webp";

const STATUS_STYLE = {
  compliant: "bg-emerald-100 text-emerald-700",
  pending: "bg-slate-100 text-slate-600",
  non_compliant: "bg-red-100 text-red-700",
};

const URGENCY_STYLE = {
  OK: "bg-emerald-100 text-emerald-700",
  WARNING: "bg-amber-100 text-amber-700",
  CRITICAL: "bg-red-100 text-red-700",
  EXPIRED: "bg-red-200 text-red-900",
};

export default function Compliance() {
  const [summary, setSummary] = useState(null);
  const [checklist, setChecklist] = useState(null);
  const [licenses, setLicenses] = useState(null);
  const [filter, setFilter] = useState("All");

  function loadAll() {
    getComplianceSummary().then(setSummary);
    getComplianceChecklist().then(setChecklist);
    getLicenses().then(setLicenses);
  }

  useEffect(loadAll, []);

  async function toggleStatus(item) {
    const next = item.status === "compliant" ? "pending" : "compliant";
    await updateChecklistItem(item.id, next);
    loadAll();
  }

  if (!summary || !checklist || !licenses) return <Loading />;

  const standards = ["All", ...new Set(checklist.map((c) => c.standard))];
  const visibleItems = filter === "All" ? checklist : checklist.filter((c) => c.standard === filter);

  return (
    <div>
      <PhotoBanner
        image={compliancePhoto} eyebrow="Risk" icon="shield" position="center 50%"
        title="Compliance & Audit Dashboard"
        subtitle="NABH/NABL readiness tracking, licence expiry monitoring, and audit trail"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="card">
          <div className="text-sm text-slate-500 font-medium">Overall Readiness</div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="kpi-value">{summary.overall_readiness_pct}%</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2 mt-3">
            <div
              className={`h-2 rounded-full ${summary.overall_readiness_pct >= 80 ? "bg-emerald-500" : summary.overall_readiness_pct >= 50 ? "bg-amber-500" : "bg-red-500"}`}
              style={{ width: `${summary.overall_readiness_pct}%` }}
            />
          </div>
        </div>

        <div className="card">
          <div className="text-sm text-slate-500 font-medium mb-2">Readiness by Standard</div>
          <div className="space-y-2">
            {summary.by_standard.map((s) => (
              <div key={s.standard} className="flex items-center justify-between text-sm">
                <span className="text-slate-600 font-medium">{s.standard}</span>
                <span className="text-slate-400">{s.compliant_items}/{s.total_items} · {s.readiness_pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">License & Registration Expiry</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-100">
              <th className="pb-2 font-medium">License</th>
              <th className="pb-2 font-medium">Authority</th>
              <th className="pb-2 font-medium">Expiry Date</th>
              <th className="pb-2 font-medium">Days Left</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {licenses.map((l) => (
              <tr key={l.id} className="border-b border-slate-50">
                <td className="py-2.5 font-medium text-slate-700">{l.license_type}</td>
                <td className="py-2.5 text-slate-500">{l.issuing_authority}</td>
                <td className="py-2.5 text-slate-500">{l.expiry_date}</td>
                <td className="py-2.5 text-slate-500">{l.days_to_expiry}</td>
                <td className="py-2.5">
                  <span className={`badge ${URGENCY_STYLE[l.urgency]}`}>{l.urgency}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-700">Audit Checklist</h3>
          <select
            value={filter} onChange={(e) => setFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-2 py-1"
          >
            {standards.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          {visibleItems.map((item) => (
            <div key={item.id} className="flex items-start justify-between border-b border-slate-50 pb-2.5">
              <div className="flex-1 pr-4">
                <div className="text-xs text-slate-400 font-medium">{item.standard} · {item.category}</div>
                <div className="text-sm text-slate-700 mt-0.5">{item.item}</div>
                {item.last_reviewed && (
                  <div className="text-xs text-slate-400 mt-0.5">Last reviewed: {item.last_reviewed}</div>
                )}
              </div>
              <button
                onClick={() => toggleStatus(item)}
                className={`badge shrink-0 ${STATUS_STYLE[item.status]} cursor-pointer hover:opacity-80`}
              >
                {item.status.replace("_", " ")}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}