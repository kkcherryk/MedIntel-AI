import { useEffect, useState } from "react";
import { PRIMARY, GRID, WARN, DANGER, CATEGORICAL } from "../theme";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { getPatientKPIs, getBedStatus, getBloodStock, getRevenueSummary, getAlerts, getOnboarding } from "../api/client";
import GetStarted, { isSetupComplete } from "../components/GetStarted";
import { useAuth } from "../context/AuthContext";
import KPICard from "../components/KPICard";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import overviewPhoto from "../assets/banners/overview.webp";
import { usePlan } from "../context/PlanContext";

const COLORS = CATEGORICAL;

// Each Overview section, the module (feature key) it needs, and its loader.
// Only sections the user can access are fetched - requesting a plan-locked
// module would trigger the app-wide "402 -> Pricing" redirect and bounce
// Starter users off their own home page.
const SECTIONS = [
  ["patients", getPatientKPIs],
  ["beds", getBedStatus],
  ["blood", getBloodStock],
  ["revenue", () => getRevenueSummary(30)],
  ["alerts", getAlerts],
];

function LockedCard({ title, feature, canSee }) {
  if (!canSee(feature)) return null;
  return (
    <div className="card flex flex-col items-center justify-center text-center py-10">
      <div className="font-semibold text-slate-700">{title}</div>
      <p className="text-sm text-slate-400 mt-1">Not included in your current plan.</p>
      <Link to="/pricing" className="text-sm text-brand-600 font-medium mt-3 hover:underline">See plans →</Link>
    </div>
  );
}

export default function Overview() {
  const { loaded, canAccess, canSee } = usePlan();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [onboarding, setOnboarding] = useState(null);
  const { isAdmin } = useAuth();

  useEffect(() => {
    getOnboarding().then(setOnboarding).catch(() => setOnboarding(null));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const wanted = SECTIONS.filter(([key]) => canAccess(key));
    Promise.allSettled(wanted.map(([, fn]) => fn())).then((results) => {
      const out = {};
      const failed = [];
      results.forEach((r, i) => {
        const key = wanted[i][0];
        if (r.status === "fulfilled") out[key] = r.value;
        else failed.push(key);
      });
      if (failed.length && failed.length === wanted.length) {
        setLoadError("Could not load dashboard data. Check that the backend is running and reachable.");
        return;
      }
      setData(out);
    });
    // canAccess changes identity every render; `loaded` is the real trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (loadError) return <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{loadError}</div>;
  if (!data) return <Loading label="Loading dashboard…" />;

  const { patients, beds, blood, revenue, alerts } = data;
  const criticalAlerts = (alerts || []).filter((a) => a.severity === "critical").slice(0, 5);
  const bloodChartData = (blood || []).map((b) => ({ name: b.blood_group, units: b.available_units }));
  const nothingVisible = Object.keys(data).length === 0;
  const banner = (
    <PhotoBanner
      image={overviewPhoto} eyebrow="Insights" icon="grid" position="center 45%"
      title="Hospital Overview"
      subtitle="Real-time snapshot across patients, beds, inventory, and revenue"
    />
  );

  // A brand-new hospital: show the setup checklist instead of empty charts.
  if (onboarding && !onboarding.has_any_data && !isSetupComplete(onboarding)) {
    return (
      <div>
        {banner}
        {isAdmin ? (
          <GetStarted status={onboarding} canUpload={canAccess("upload")} onSaved={setOnboarding} />
        ) : (
          <div className="card text-center py-14">
            <div className="font-semibold text-slate-800">No data yet</div>
            <p className="text-sm text-slate-500 mt-1">Your hospital admin hasn't imported any data. Dashboards fill in as soon as they do.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {banner}
      {isAdmin && onboarding && <GetStarted status={onboarding} canUpload={canAccess("upload")} compact onSaved={setOnboarding} />}

      {nothingVisible && (
        <div className="card text-center py-12 text-slate-500 text-sm">
          Use the sidebar to open the modules for your role.
        </div>
      )}

      {(patients || beds || revenue) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {patients && (
            <>
              <KPICard label="Total Patients" value={patients.total_patients.toLocaleString()} sublabel="registered" />
              <KPICard label="30-Day Footfall" value={patients.footfall_last_30_days} trend={patients.footfall_trend_pct} />
            </>
          )}
          {beds && (
            <KPICard
              label="Bed Occupancy" value={`${beds.overall_occupancy_pct}%`}
              sublabel={`${beds.total_occupied} of ${beds.total_beds} beds occupied`}
            />
          )}
          {revenue && (
            <KPICard
              label="30-Day Revenue" value={`₹${(revenue.total_revenue / 100000).toFixed(1)}L`}
              trend={revenue.trend_pct_vs_prior_period}
            />
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {blood ? (
          <div className="lg:col-span-2 card">
            <h3 className="font-semibold text-slate-700 mb-4">Blood Stock by Group (units)</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={bloodChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="units" radius={[6, 6, 0, 0]}>
                  {bloodChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.units < 5 ? DANGER : entry.units < 15 ? WARN : PRIMARY} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="lg:col-span-2"><LockedCard title="Blood Stock" feature="blood" canSee={canSee} /></div>
        )}

        {alerts ? (
          <div className="card">
            <h3 className="font-semibold text-slate-700 mb-4">Critical Alerts</h3>
            {criticalAlerts.length === 0 ? (
              <p className="text-sm text-slate-400">No critical alerts right now.</p>
            ) : (
              <div className="space-y-3">
                {criticalAlerts.map((a) => (
                  <div key={a.id} className="text-sm border-l-2 border-red-500 pl-3">
                    <div className="font-medium text-slate-700 capitalize">{a.alert_type.replace(/_/g, " ")}</div>
                    <div className="text-slate-500 text-xs mt-0.5">{a.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <LockedCard title="Critical Alerts" feature="alerts" canSee={canSee} />
        )}
      </div>

      {(revenue || beds) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {revenue && (
            <div className="card">
              <h3 className="font-semibold text-slate-700 mb-4">Revenue by Department (30d)</h3>
              {revenue.by_department.length === 0 ? (
                <p className="text-sm text-slate-400 py-16 text-center">No revenue recorded in the last 30 days.</p>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={revenue.by_department} dataKey="revenue" nameKey="department"
                      cx="50%" cy="50%" outerRadius={85} label={(e) => e.department}
                    >
                      {revenue.by_department.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          )}

          {beds && (
            <div className="card">
              <h3 className="font-semibold text-slate-700 mb-4">Bed Occupancy by Department</h3>
              <div className="space-y-3 mt-2">
                {beds.by_department.map((d) => (
                  <div key={d.department}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-600">{d.department}</span>
                      <span className="text-slate-400">{d.occupied}/{d.total_beds}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div className="h-2 rounded-full bg-brand-500" style={{ width: `${d.occupancy_pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
