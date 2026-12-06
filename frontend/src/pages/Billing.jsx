import { useEffect, useState } from "react";
import { getInvoices } from "../api/client";
import { Loading } from "../components/Common";
import PhotoBanner, { BannerChip } from "../components/PhotoBanner";
import billingImg from "../assets/banners/billing.webp";

const STATUS_STYLE = {
  paid: "bg-emerald-100 text-emerald-700",
  created: "bg-slate-100 text-slate-600",
  failed: "bg-red-100 text-red-700",
};

export default function Billing() {
  const [invoices, setInvoices] = useState(null);

  useEffect(() => {
    getInvoices().then(setInvoices);
  }, []);

  if (!invoices) return <Loading />;

  return (
    <div>
      <PhotoBanner
        image={billingImg} eyebrow="Administration" icon="receipt" position="center 55%"
        title="Billing History"
        subtitle="Every payment attempt for your hospital, most recent first."
      >
        <BannerChip>{invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}</BannerChip>
      </PhotoBanner>

      {invoices.length === 0 ? (
        <div className="text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl py-16 text-center">
          No payments yet. Visit the Pricing page to upgrade your plan.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-left">
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Plan</th>
                <th className="px-4 py-2.5 font-medium">Amount</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Payment ID</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 text-slate-600">
                    {new Date(inv.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{inv.plan_name}</td>
                  <td className="px-4 py-2.5 text-slate-600">₹{inv.amount_inr}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[inv.status] || "bg-slate-100 text-slate-600"}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-400 text-xs font-mono">{inv.razorpay_payment_id || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
