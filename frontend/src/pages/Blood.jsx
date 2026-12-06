import { useEffect, useState } from "react";
import { PRIMARY, PRIMARY_SOFT, GRID } from "../theme";
import { Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Area, AreaChart, Legend } from "recharts";
import { getBloodStock, getBloodForecast, getBloodAccuracy } from "../api/client";
import { Loading, StatusBadge } from "../components/Common";
import PhotoBanner, { BannerChip } from "../components/PhotoBanner";
import bloodPhoto from "../assets/banners/blood.webp";

export default function Blood() {
  const [stock, setStock] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState("O+");
  const [forecast, setForecast] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [loadingForecast, setLoadingForecast] = useState(false);

  useEffect(() => {
    getBloodStock().then(setStock);
  }, []);

  useEffect(() => {
    setLoadingForecast(true);
    Promise.all([getBloodForecast(selectedGroup, 7), getBloodAccuracy(selectedGroup)])
      .then(([f, a]) => { setForecast(f); setAccuracy(a); })
      .finally(() => setLoadingForecast(false));
  }, [selectedGroup]);

  if (!stock) return <Loading />;

  const totalUnits = stock.reduce((sum, s) => sum + (s.available_units || 0), 0);
  const critical = stock.filter((s) => s.status === "CRITICAL").length;

  return (
    <div>
      <PhotoBanner
        image={bloodPhoto} eyebrow="Blood Bank" icon="droplet" shade="blood" motion="zoom" effect="blood" position="center 45%"
        title="Blood Inventory Intelligence"
        subtitle="Live stock, expiry tracking, and AI-powered 7-day demand forecasting (Prophet)"
      >
        <BannerChip>{totalUnits.toFixed(1)} units in stock</BannerChip>
        <BannerChip tone={critical ? "alert" : "plain"}>{critical} {critical === 1 ? "group" : "groups"} critical</BannerChip>
      </PhotoBanner>

      <div className="card mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">Current Stock by Blood Group</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {stock.map((s) => (
            <button
              key={s.blood_group}
              onClick={() => setSelectedGroup(s.blood_group)}
              className={`rounded-xl p-3 text-center border-2 transition ${
                selectedGroup === s.blood_group ? "border-brand-500 bg-brand-50" : "border-slate-100 hover:border-slate-200"
              }`}
            >
              <div className="font-bold text-lg text-slate-800">{s.blood_group}</div>
              <div className="text-xs text-slate-500 mt-0.5">{s.available_units} units</div>
              <div className="mt-1.5"><StatusBadge status={s.status} /></div>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-700">
            AI Demand Forecast — {selectedGroup} <span className="text-xs text-slate-400 font-normal">(Prophet, 80% confidence interval)</span>
          </h3>
          {accuracy?.accuracy_pct != null && (
            <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-medium">
              Backtested accuracy: {accuracy.accuracy_pct}%
            </span>
          )}
        </div>

        {loadingForecast || !forecast ? (
          <Loading label="Training forecast model…" />
        ) : forecast.error ? (
          <p className="text-sm text-slate-400 py-8 text-center">{forecast.error}</p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={forecast.forecast}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="upper_bound" stroke="none" fill={PRIMARY_SOFT} fillOpacity={0.3} name="Upper bound (80% CI)" />
                <Area type="monotone" dataKey="lower_bound" stroke="none" fill="#ffffff" fillOpacity={1} name="Lower bound (80% CI)" />
                <Line type="monotone" dataKey="predicted_units" stroke={PRIMARY} strokeWidth={2.5} name="Predicted demand (units)" dot={{ r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
            <div className="flex items-center justify-between mt-3 text-sm">
              <span className="text-slate-500">
                7-day predicted total: <strong className="text-slate-800">{forecast.total_predicted_units} units</strong>
              </span>
              <span className="text-slate-400 text-xs">Trained on {forecast.trained_on_days} days of history</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
