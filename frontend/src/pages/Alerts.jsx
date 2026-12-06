import { useEffect, useState } from "react";
import { getAlerts, scanAlerts, getHospitalSettings, updateHospitalSettings } from "../api/client";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import alertsPhoto from "../assets/banners/alerts.webp";
import { useAuth } from "../context/AuthContext";

const SEVERITY_STYLE = {
  critical: "border-l-rose-500",
  warning: "border-l-amber-500",
  info: "border-l-slate-300",
};

export default function Alerts() {
  const [alerts, setAlerts] = useState(null);
  const [scanning, setScanning] = useState(false);
  const { isAdmin } = useAuth();
  const [phone, setPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [scanMsg, setScanMsg] = useState("");

  function load() {
    getAlerts().then(setAlerts);
  }

  useEffect(() => {
    load();
    getHospitalSettings().then((s) => {
      setPhone(s.alert_phone || "");
      setContactEmail(s.alert_email || "");
    });
  }, []);

  async function saveSettings() {
    setSavingSettings(true);
    setSavedMsg("");
    try {
      await updateHospitalSettings({ alert_phone: phone || null, alert_email: contactEmail || null });
      setSavedMsg("Saved.");
    } catch (err) {
      setSavedMsg(err.response?.data?.detail || "Could not save.");
    } finally {
      setSavingSettings(false);
      setTimeout(() => setSavedMsg(""), 3000);
    }
  }

  async function handleScan() {
    setScanning(true);
    try {
      const res = await scanAlerts();
      const total = Object.values(res).reduce((a, b) => a + b, 0);
      setSavedMsg("");
      setScanMsg(total ? `${total} new alert${total === 1 ? "" : "s"} raised.` : "No new alerts - everything already reported in the last 24h.");
      load();
    } finally {
      setScanning(false);
    }
  }

  if (!alerts) return <Loading />;

  return (
    <div>
      <PhotoBanner
        image={alertsPhoto} eyebrow="Monitoring" icon="bell" effect="pulse" position="center 50%"
        title="Alerts"
        subtitle="Automated alerts from AI thresholds: blood low stock, medicine expiry, anomalies"
      >
        <button
          onClick={handleScan} disabled={scanning}
          className="bg-white text-slate-900 hover:bg-brand-50 text-sm font-semibold px-4 py-2 rounded-full disabled:opacity-60"
        >
          {scanning ? "Scanning…" : "Run Scan Now"}
        </button>
      </PhotoBanner>

      <div className="card mb-5 bg-gradient-to-br from-brand-50 to-white border-brand-100">
        <p className="text-sm text-brand-800 mb-3">
          <strong>Alert delivery:</strong> if you set a phone number and/or email below, new alerts get sent there
          via WhatsApp/email (once the backend has real Twilio/SMTP credentials configured — otherwise they're
          logged only, safely, with no errors).
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-600">WhatsApp number (with country code)</label>
            <input
              value={phone} onChange={(e) => setPhone(e.target.value)}
              disabled={!isAdmin}
              placeholder="+919876543210"
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Alert email</label>
            <input
              value={contactEmail} onChange={(e) => setContactEmail(e.target.value)}
              disabled={!isAdmin}
              placeholder="pharmacy@yourhospital.com"
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 mt-3">
          {!isAdmin && <span className="text-xs text-slate-500">Only your hospital admin can change these.</span>}
          {isAdmin && <button
            onClick={saveSettings} disabled={savingSettings}
            className="bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg disabled:opacity-60"
          >
            {savingSettings ? "Saving…" : "Save contact info"}
          </button>}
          {savedMsg && <span className="text-xs text-emerald-700">{savedMsg}</span>}
        </div>
      </div>

      {scanMsg && (
        <div className="mb-4 text-sm text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2">{scanMsg}</div>
      )}

      {alerts.length === 0 ? (
        <div className="card text-center py-12 text-slate-400">
          No alerts yet. Click "Run Scan Now" to check thresholds.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div key={a.id} className={`card border-l-4 ${SEVERITY_STYLE[a.severity] || SEVERITY_STYLE.info}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800 capitalize text-sm">
                      {a.alert_type.replace(/_/g, " ")}
                    </span>
                    <span className={`badge ${a.severity === "critical" ? "badge-critical" : a.severity === "warning" ? "badge-warning" : "badge-ok"}`}>
                      {a.severity}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{a.message}</p>
                </div>
                <div className="text-right shrink-0 ml-4">
                  <div className="text-xs text-slate-400">{new Date(a.created_at).toLocaleString()}</div>
                  <div className="text-xs text-slate-400 mt-0.5">via {a.channel} · {a.sent_status}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
