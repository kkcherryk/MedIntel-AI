import { useEffect, useState } from "react";
import { PRIMARY, GRID, CATEGORICAL } from "../theme";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { getPatientKPIs, getDemographics, getDiseaseTrends } from "../api/client";
import KPICard from "../components/KPICard";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import patientsPhoto from "../assets/banners/patients.webp";

const COLORS = CATEGORICAL;

export default function Patients() {
  const [kpis, setKpis] = useState(null);
  const [demo, setDemo] = useState(null);
  const [trends, setTrends] = useState(null);

  useEffect(() => {
    getPatientKPIs().then(setKpis);
    getDemographics().then(setDemo);
    getDiseaseTrends().then(setTrends);
  }, []);

  if (!kpis || !demo || !trends) return <Loading />;

  return (
    <div>
      <PhotoBanner
        image={patientsPhoto} eyebrow="Clinical" icon="users" position="center 35%"
        title="Patient Analytics"
        subtitle="Demographics, footfall, readmissions, and department-level trends"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard label="Total Patients" value={kpis.total_patients.toLocaleString()} />
        <KPICard label="30-Day Footfall" value={kpis.footfall_last_30_days} trend={kpis.footfall_trend_pct} />
        <KPICard label="Readmission Rate" value={`${kpis.readmission_rate_pct}%`} sublabel="last 30 days" />
        <KPICard label="Avg. Cost / Admission" value={`₹${kpis.avg_cost_per_admission.toLocaleString()}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">By Gender</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={demo.by_gender} dataKey="count" nameKey="gender" cx="50%" cy="50%" outerRadius={75} label={(e) => e.gender}>
                {demo.by_gender.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">By Age Group</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={demo.by_age_group}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis dataKey="age_group" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill={PRIMARY} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">By Blood Group</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={demo.by_blood_group} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="blood_group" tick={{ fontSize: 11 }} width={35} />
              <Tooltip />
              <Bar dataKey="count" fill={CATEGORICAL[1]} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card mt-6">
        <h3 className="font-semibold text-slate-700 mb-4">Department Load & Avg. Cost (90 days)</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-100">
              <th className="pb-2 font-medium">Department</th>
              <th className="pb-2 font-medium">Admissions</th>
              <th className="pb-2 font-medium">Avg. Cost</th>
            </tr>
          </thead>
          <tbody>
            {trends.map((t) => (
              <tr key={t.department} className="border-b border-slate-50">
                <td className="py-2.5 font-medium text-slate-700">{t.department}</td>
                <td className="py-2.5 text-slate-500">{t.admissions_90d}</td>
                <td className="py-2.5 text-slate-500">₹{t.avg_cost.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
