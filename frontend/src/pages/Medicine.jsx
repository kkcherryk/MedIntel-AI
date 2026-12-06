import { useEffect, useState } from "react";
import { PRIMARY, GRID } from "../theme";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { getMedicineStock, getABCAnalysis, getMedicineForecast } from "../api/client";
import { Loading, StatusBadge } from "../components/Common";
import PhotoBanner, { BannerChip } from "../components/PhotoBanner";
import pharmacyPhoto from "../assets/banners/pharmacy.webp";

export default function Medicine() {
  const [stock, setStock] = useState(null);
  const [abc, setAbc] = useState(null);
  const [selected, setSelected] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(false);

  useEffect(() => {
    getMedicineStock().then((data) => {
      setStock(data);
      if (data.length) setSelected(data[0].medicine_name);
    });
    getABCAnalysis().then(setAbc);
  }, []);

  useEffect(() => {
    if (!selected) return;
    setForecastLoading(true);
    getMedicineForecast(selected, 30).then(setForecast).finally(() => setForecastLoading(false));
  }, [selected]);

  if (!stock || !abc) return <Loading />;

  const uniqueMedicines = [...new Set(stock.map((s) => s.medicine_name))];
  const expiringSoon = stock.filter((s) => s.days_to_expiry !== undefined && s.days_to_expiry <= 30).length;

  return (
    <div>
      <PhotoBanner
        image={pharmacyPhoto} eyebrow="Pharmacy" icon="package" placement="right"
        title="Medicine Inventory Optimization"
        subtitle="Batch tracking, expiry alerts, ABC value analysis, and AI demand forecasting (ARIMA)"
      >
        <BannerChip>{uniqueMedicines.length} medicines · {stock.length} batches</BannerChip>
        {expiringSoon > 0 && <BannerChip tone="warn">{expiringSoon} expiring within 30 days</BannerChip>}
      </PhotoBanner>

      <div className="card mb-6 overflow-x-auto">
        <h3 className="font-semibold text-slate-700 mb-4">Batch-Level Stock</h3>
        <table className="w-full text-sm min-w-[600px]">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-100">
              <th className="pb-2 font-medium">Medicine</th>
              <th className="pb-2 font-medium">Batch</th>
              <th className="pb-2 font-medium">Qty</th>
              <th className="pb-2 font-medium">Expiry</th>
              <th className="pb-2 font-medium">Days Left</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {stock.slice(0, 12).map((s) => (
              <tr key={s.medicine_id} className="border-b border-slate-50">
                <td className="py-2.5 font-medium text-slate-700">{s.medicine_name}</td>
                <td className="py-2.5 text-slate-500">{s.batch_number}</td>
                <td className="py-2.5 text-slate-500">{s.quantity}</td>
                <td className="py-2.5 text-slate-500">{s.expiry_date}</td>
                <td className="py-2.5 text-slate-500">{s.days_to_expiry}</td>
                <td className="py-2.5"><StatusBadge status={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">ABC Value Analysis</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-100">
                <th className="pb-2 font-medium">Medicine</th>
                <th className="pb-2 font-medium">Value</th>
                <th className="pb-2 font-medium">Category</th>
              </tr>
            </thead>
            <tbody>
              {abc.slice(0, 8).map((a) => (
                <tr key={a.medicine_name} className="border-b border-slate-50">
                  <td className="py-2.5 font-medium text-slate-700">{a.medicine_name}</td>
                  <td className="py-2.5 text-slate-500">₹{a.inventory_value.toLocaleString()}</td>
                  <td className="py-2.5">
                    <span className={`badge ${a.category === "A" ? "badge-critical" : a.category === "B" ? "badge-warning" : "badge-ok"}`}>
                      {a.category}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-700">AI Demand Forecast (ARIMA)</h3>
            <select
              value={selected || ""} onChange={(e) => setSelected(e.target.value)}
              className="text-sm border border-slate-200 rounded-lg px-2 py-1"
            >
              {uniqueMedicines.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          {forecastLoading || !forecast ? (
            <Loading label="Training model…" />
          ) : forecast.error ? (
            <p className="text-sm text-slate-400 py-8 text-center">{forecast.error}</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={forecast.forecast}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
                  <XAxis dataKey="date" tick={{ fontSize: 9 }} interval={4} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="predicted_quantity" stroke={PRIMARY} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
              <div className="text-sm text-slate-500 mt-2">
                30-day predicted demand: <strong className="text-slate-800">{forecast.total_predicted_quantity} units</strong>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
