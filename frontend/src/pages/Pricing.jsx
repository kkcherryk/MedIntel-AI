import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPlans, getCurrentSubscription, setPlan, getPaymentConfig, createOrder, verifyPayment } from "../api/client";
import { usePlan } from "../context/PlanContext";
import { useAuth } from "../context/AuthContext";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import pricingImg from "../assets/banners/pricing.webp";

const FEATURE_LABELS = {
  patients: "Patient Analytics",
  beds: "Bed Occupancy",
  revenue: "Revenue Analytics",
  blood: "Blood Inventory + AI Forecasting",
  medicine: "Medicine Inventory + AI Forecasting",
  compliance: "Compliance & Audit Dashboard",
  copilot: "AI Copilot",
  upload: "Data Import (CSV)",
  alerts: "WhatsApp / Email Alerts",
  executive: "Executive Dashboard + AI Recommendations",
};

const ALL_FEATURE_KEYS = Object.keys(FEATURE_LABELS);

export default function Pricing() {
  const [plans, setPlans] = useState(null);
  const [current, setCurrent] = useState(null);
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [busyPlan, setBusyPlan] = useState(null);
  const [payError, setPayError] = useState("");
  const { refreshPlan } = usePlan();
  const { user, isAdmin } = useAuth();

  function loadAll() {
    getPlans().then(setPlans);
    getCurrentSubscription().then(setCurrent);
    getPaymentConfig().then(setPaymentConfig);
  }

  useEffect(loadAll, []);

  async function handleFreeActivate(planKey) {
    setPayError("");
    setBusyPlan(planKey);
    try {
      await setPlan(planKey);
      await refreshPlan();
      loadAll();
    } catch (err) {
      setPayError(err.response?.data?.detail || "Could not change plan.");
    } finally {
      setBusyPlan(null);
    }
  }

  async function handleCheckout(plan) {
    setPayError("");
    setBusyPlan(plan.key);
    try {
      const order = await createOrder(plan.key);

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount_paise,
        currency: order.currency,
        name: "MedIntel AI",
        description: `${order.plan_name} Plan - Monthly Subscription`,
        order_id: order.order_id,
        prefill: { name: user?.name || "" },
        theme: { color: "#2563eb" },
        handler: async (response) => {
          try {
            await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await refreshPlan();
            loadAll();
          } catch {
            setPayError("Payment verification failed. If money was deducted, it will be refunded - contact support.");
          } finally {
            setBusyPlan(null);
          }
        },
        modal: {
          ondismiss: () => setBusyPlan(null),
        },
      });
      rzp.on("payment.failed", () => {
        setPayError("Payment failed or was cancelled. No charge was made.");
        setBusyPlan(null);
      });
      rzp.open();
    } catch (err) {
      setPayError(err.response?.data?.detail || "Could not start checkout.");
      setBusyPlan(null);
    }
  }

  function handleChoose(plan) {
    // Free/zero-price plans (or if Razorpay isn't configured yet) skip
    // payment entirely and activate immediately - same manual flow from
    // Sprint 1. Paid plans go through real Razorpay checkout.
    if (plan.price_inr_per_month <= 0 || !paymentConfig?.payments_live) {
      handleFreeActivate(plan.key);
    } else {
      handleCheckout(plan);
    }
  }

  if (!plans || !current || !paymentConfig) return <Loading />;

  return (
    <div>
      <PhotoBanner
        image={pricingImg} eyebrow="Administration" icon="sparkle" position="center 60%"
        title="Pricing Plans"
        subtitle="Choose the plan that fits your hospital. Upgrade or downgrade anytime."
      >
        <Link to="/billing"
          className="rounded-full bg-white/15 ring-1 ring-white/25 backdrop-blur px-3 py-1 text-xs font-semibold text-white hover:bg-white/25">
          View billing history →
        </Link>
      </PhotoBanner>

      {!isAdmin && (
        <div className="mb-6 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
          Only your hospital admin can change the plan.
        </div>
      )}
      {isAdmin && !paymentConfig.payments_live && (
        <div className="mb-6 text-sm text-slate-500 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          Online payment isn't live yet — selecting a plan below activates it immediately for demo purposes.
        </div>
      )}
      {payError && (
        <div className="mb-6 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {payError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((p) => {
          const isCurrent = current.plan === p.key;
          const isEnterprise = p.key === "enterprise";
          const includesAll = p.features.includes("*");
          return (
            <div
              key={p.key}
              className={`rounded-2xl border p-6 flex flex-col ${
                isEnterprise ? "border-brand-500 shadow-lg shadow-brand-100" : "border-slate-200"
              } ${isCurrent ? "ring-2 ring-brand-500" : ""} bg-white`}
            >
              {isEnterprise && (
                <div className="text-xs font-bold text-brand-600 uppercase tracking-wide mb-2">Most complete</div>
              )}
              <h3 className="text-lg font-bold text-slate-800">{p.name}</h3>
              <div className="mt-2 mb-5">
                <span className="text-3xl font-extrabold text-slate-900">₹{p.price_inr_per_month}</span>
                <span className="text-sm text-slate-500">/month per hospital</span>
              </div>

              <ul className="space-y-2 flex-1 mb-6">
                {ALL_FEATURE_KEYS.map((key) => {
                  const has = includesAll || p.features.includes(key);
                  return (
                    <li key={key} className={`flex items-start gap-2 text-sm ${has ? "text-slate-700" : "text-slate-300"}`}>
                      <span className={`mt-0.5 ${has ? "text-emerald-500" : "text-slate-300"}`}>
                        {has ? "✓" : "—"}
                      </span>
                      {FEATURE_LABELS[key]}
                    </li>
                  );
                })}
              </ul>

              <button
                onClick={() => handleChoose(p)}
                disabled={isCurrent || !isAdmin || busyPlan === p.key}
                className={`w-full py-2.5 rounded-lg text-sm font-semibold transition ${
                  isCurrent || !isAdmin
                    ? "bg-slate-100 text-slate-400 cursor-default"
                    : "bg-brand-600 text-white hover:bg-brand-700"
                }`}
              >
                {isCurrent
                  ? "Current Plan"
                  : !isAdmin
                  ? "Admin only"
                  : busyPlan === p.key
                  ? "Please wait…"
                  : p.price_inr_per_month > 0 && paymentConfig.payments_live
                  ? `Pay & Activate — ₹${p.price_inr_per_month}/mo`
                  : `Choose ${p.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
