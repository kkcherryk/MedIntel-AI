import { useEffect, useState } from "react";
import { PRIMARY, GRID } from "../theme";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { getBedStatus, getRevenueLoss } from "../api/client";
import KPICard from "../components/KPICard";
import { Loading } from "../components/Common";
import PhotoBanner, { BannerChip } from "../components/PhotoBanner";
import wardPhoto from "../assets/banners/ward.webp";

export default function Beds() {
  const [status, setStatus] = useState(null);
  const [loss, setLoss] = useState(null);

  useEffect(() => {
    getBedStatus().then(setStatus);
    getRevenueLoss().then(setLoss);
  }, []);

  if (!status || !loss) return <Loading />;

  return (
    <div>
      <PhotoBanner
        image={wardPhoto} eyebrow="Bed Management" icon="bed" effect="pulse" position="center 55%"
        title="Smart Bed Occupancy Management"
        subtitle="Real-time bed availability, department load, and empty-bed revenue impact"
      >
        <BannerChip>{status.total_beds - status.total_occupied} beds free right now</BannerChip>
        <BannerChip>{status.overall_occupancy_pct}% occupied</BannerChip>
      </PhotoBanner>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KPICard label="Overall Occupancy" value={`${status.overall_occupancy_pct}%`} />
        <KPICard label="Beds Occupied" value={`${status.total_occupied} / ${status.total_beds}`} />
        <KPICard
          label="Est. Daily Revenue Loss"
          value={`₹${loss.total_estimated_daily_revenue_loss.toLocaleString()}`}
          sublabel="from empty beds today"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">Occupancy by Department</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={status.by_department}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis dataKey="department" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} unit="%" />
              <Tooltip />
              <Bar dataKey="occupancy_pct" fill={PRIMARY} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">Empty-Bed Revenue Loss by Department</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-100">
                <th className="pb-2 font-medium">Department</th>
                <th className="pb-2 font-medium">Empty Beds</th>
                <th className="pb-2 font-medium">Daily Loss (est.)</th>
              </tr>
            </thead>
            <tbody>
              {loss.by_department.map((d) => (
                <tr key={d.department} className="border-b border-slate-50">
                  <td className="py-2.5 font-medium text-slate-700">{d.department}</td>
                  <td className="py-2.5 text-slate-500">{d.empty_beds}</td>
                  <td className="py-2.5 text-slate-500">₹{d.estimated_daily_revenue_loss.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
