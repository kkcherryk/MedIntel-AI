import { useEffect, useRef, useState } from "react";
import { scanStockIn, scanStockOut, getMedicineTransactions } from "../api/client";
import PhotoBanner from "../components/PhotoBanner";
import scannerPhoto from "../assets/banners/scanner.webp";

/**
 * Works with real USB/Bluetooth barcode scanners: hardware scanners act as
 * a keyboard, "typing" the barcode's digits very fast and then sending
 * Enter. This input just needs to always be focused so those keystrokes
 * land here - no special driver or library needed, same trick every
 * point-of-sale / supermarket web app uses.
 */
export default function MedicineScan() {
  const [mode, setMode] = useState("in"); // "in" | "out"
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [needsNewBatchInfo, setNeedsNewBatchInfo] = useState(false);
  const [newBatch, setNewBatch] = useState({ medicine_name: "", batch_number: "", expiry_date: "", unit_price: "" });
  const [status, setStatus] = useState(null); // { type: "success"|"error", text }
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const inputRef = useRef(null);

  function refreshHistory() {
    getMedicineTransactions().then(setHistory).catch(() => {});
  }

  useEffect(() => {
    refreshHistory();
    inputRef.current?.focus();
  }, []);

  // Re-focus the barcode input whenever the page is clicked anywhere else,
  // so the scanner's keystrokes always land in the right place even if a
  // staff member accidentally clicks elsewhere on the page.
  // Clicks on another form control (Quantity box, mode buttons, new-batch
  // form) must keep their focus, otherwise staff can't type a quantity.
  useEffect(() => {
    function refocus(e) {
      if (needsNewBatchInfo) return;
      if (e.target.closest("input, textarea, select, button, label, a")) return;
      inputRef.current?.focus();
    }
    document.addEventListener("click", refocus);
    return () => document.removeEventListener("click", refocus);
  }, [needsNewBatchInfo]);

  async function submitScan(scannedBarcode, extra = {}) {
    setBusy(true);
    setStatus(null);
    try {
      const payload = { barcode: scannedBarcode, quantity: Number(quantity), ...extra };
      const res = mode === "in" ? await scanStockIn(payload) : await scanStockOut(payload);
      setStatus({ type: "success", text: `${mode === "in" ? "Received" : "Dispensed"} ${quantity} × ${res.medicine_name} (batch ${res.batch_number}). New quantity: ${res.quantity}.` });
      setBarcode("");
      setQuantity(1);
      setNeedsNewBatchInfo(false);
      setNewBatch({ medicine_name: "", batch_number: "", expiry_date: "", unit_price: "" });
      refreshHistory();
    } catch (err) {
      const detail = err.response?.data?.detail || "Something went wrong.";
      // Backend tells us explicitly when a Stock In barcode is unrecognized -
      // switch to asking for the new-batch details instead of just erroring.
      if (mode === "in" && detail.includes("hasn't been seen before")) {
        setNeedsNewBatchInfo(true);
        setStatus({ type: "error", text: "New barcode - fill in the batch details below, then submit." });
      } else {
        setStatus({ type: "error", text: detail });
      }
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function handleBarcodeKeyDown(e) {
    if (e.key === "Enter" && barcode.trim()) {
      e.preventDefault();
      submitScan(barcode.trim());
    }
  }

  function handleNewBatchSubmit(e) {
    e.preventDefault();
    submitScan(barcode.trim(), {
      medicine_name: newBatch.medicine_name,
      batch_number: newBatch.batch_number,
      expiry_date: newBatch.expiry_date,
      unit_price: newBatch.unit_price ? Number(newBatch.unit_price) : undefined,
    });
  }

  return (
    <div>
      <PhotoBanner
        image={scannerPhoto} eyebrow="Pharmacy" icon="scan" effect="scan" position="center 55%"
        title="Barcode Scanner"
        subtitle="Scan medicine barcodes to receive bulk stock or record what's dispensed to patients."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-xl bg-slate-100">
            <button
              onClick={() => { setMode("in"); setNeedsNewBatchInfo(false); setStatus(null); }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                mode === "in" ? "bg-white text-brand-700 shadow-card" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Receive Stock (In)
            </button>
            <button
              onClick={() => { setMode("out"); setNeedsNewBatchInfo(false); setStatus(null); }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                mode === "out" ? "bg-white text-brand-700 shadow-card" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Dispense (Out)
            </button>
          </div>

          <label className="text-xs font-medium text-slate-500 mb-1 block">
            Scan barcode (or type it and press Enter)
          </label>
          <input
            ref={inputRef}
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            onKeyDown={handleBarcodeKeyDown}
            disabled={busy || needsNewBatchInfo}
            placeholder="Waiting for scan…"
            autoFocus
            className="w-full border-2 border-dashed border-brand-300 focus:border-solid focus:border-brand-500 bg-brand-50/40 px-4 py-3.5 text-lg font-mono tracking-wider mb-4"
          />

          <label className="text-xs font-medium text-slate-500 mb-1 block">Quantity</label>
          <input
            type="number" min="1" value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            disabled={busy}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mb-2"
          />

          {needsNewBatchInfo && (
            <form onSubmit={handleNewBatchSubmit} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">This barcode hasn't been scanned before — register it:</p>
              <input
                required placeholder="Medicine name"
                value={newBatch.medicine_name}
                onChange={(e) => setNewBatch({ ...newBatch, medicine_name: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                required placeholder="Batch number"
                value={newBatch.batch_number}
                onChange={(e) => setNewBatch({ ...newBatch, batch_number: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                required type="date" placeholder="Expiry date"
                value={newBatch.expiry_date}
                onChange={(e) => setNewBatch({ ...newBatch, expiry_date: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                type="number" step="0.01" placeholder="Unit price (optional)"
                value={newBatch.unit_price}
                onChange={(e) => setNewBatch({ ...newBatch, unit_price: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <button type="submit" disabled={busy} className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 rounded-lg text-sm font-semibold">
                Register &amp; Add Stock
              </button>
            </form>
          )}

          {status && (
            <div className={`mt-4 text-sm rounded-lg px-3 py-2 ${
              status.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}>
              {status.text}
            </div>
          )}
        </div>

        <div className="card">
          <div className="text-sm font-semibold text-slate-700 mb-3">Recent Scans</div>
          {history.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No scans yet.</p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between text-sm border-b border-slate-100 last:border-0 py-2">
                  <div>
                    <div className="font-medium text-slate-700">{h.medicine_name}</div>
                    <div className="text-xs text-slate-400 font-mono">{h.barcode}</div>
                  </div>
                  <div className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    h.type === "stock_in" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"
                  }`}>
                    {h.type === "stock_in" ? "+" : "-"}{h.quantity}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
