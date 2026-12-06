import { useEffect, useState } from "react";
import { PRIMARY, GRID, CATEGORICAL } from "../theme";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from "recharts";
import { getRevenueSummary, getDailyTrend } from "../api/client";
import KPICard from "../components/KPICard";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import revenuePhoto from "../assets/banners/revenue.webp";

const COLORS = CATEGORICAL;

export default function Revenue() {
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState(null);

  useEffect(() => {
    getRevenueSummary(30).then(setSummary);
    getDailyTrend(60).then(setTrend);
  }, []);

  if (!summary || !trend) return <Loading />;

  return (
    <div>
      <PhotoBanner
        image={revenuePhoto} eyebrow="Finance" icon="trending-up" position="center 50%"
        title="Revenue & Cost Analytics"
        subtitle="Department profitability, service mix, and payment trends"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KPICard
          label="30-Day Revenue" value={`₹${(summary.total_revenue / 100000).toFixed(1)}L`}
          trend={summary.trend_pct_vs_prior_period}
        />
        <KPICard label="Top Department" value={summary.by_department[0]?.department || "—"} />
        <KPICard label="Top Payment Mode" value={summary.by_payment_mode.sort((a, b) => b.revenue - a.revenue)[0]?.payment_mode || "—"} />
      </div>

      <div className="card mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">Daily Revenue Trend (60 days)</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis dataKey="date" tick={{ fontSize: 9 }} interval={6} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
            <Line type="monotone" dataKey="revenue" stroke={PRIMARY} strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">By Service Type</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={summary.by_service_type}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis dataKey="service_type" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
              <Bar dataKey="revenue" fill={PRIMARY} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-4">By Payment Mode</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={summary.by_payment_mode} dataKey="revenue" nameKey="payment_mode" cx="50%" cy="50%" outerRadius={80} label={(e) => e.payment_mode}>
                {summary.by_payment_mode.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
