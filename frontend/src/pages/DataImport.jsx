import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { downloadTemplate, previewCSV, importCSV } from "../api/client";
import PhotoBanner from "../components/PhotoBanner";
import recordsPhoto from "../assets/banners/records.webp";

const DATASETS = [
  { key: "patients", label: "Patients", desc: "name, age, gender, blood_group, registration_date" },
  { key: "admissions", label: "Admissions", desc: "patient_id, admission_date, department, total_cost" },
  { key: "blood_inventory", label: "Blood Inventory", desc: "blood_group, quantity_ml, collection_date, expiry_date" },
  { key: "medicine_inventory", label: "Medicine Inventory", desc: "medicine_name, batch_number, quantity, unit_price, expiry_date" },
  { key: "revenue_transactions", label: "Revenue Transactions", desc: "service_type, department, amount, payment_mode, transaction_date" },
];

export default function DataImport() {
  const [params] = useSearchParams();
  const initialType = DATASETS.some((d) => d.key === params.get("type")) ? params.get("type") : "patients";
  const [selectedType, setSelectedType] = useState(initialType);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mode, setMode] = useState("replace");
  const [status, setStatus] = useState(null); // { type: 'error'|'success', message }
  const [busy, setBusy] = useState(false);

  function handleFileChange(e) {
    const f = e.target.files[0];
    setFile(f);
    setPreview(null);
    setStatus(null);
  }

  async function handlePreview() {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await previewCSV(selectedType, file);
      setPreview(result);
    } catch (err) {
      setStatus({ type: "error", message: err.response?.data?.detail || "Failed to read CSV." });
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleImport() {
    if (!file || !preview) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await importCSV(selectedType, file, mode);
      setStatus({
        type: "success",
        message: `Imported ${result.rows_imported} rows into ${result.dataset_type} (mode: ${result.mode}).`,
      });
      setPreview(null);
      setFile(null);
    } catch (err) {
      setStatus({ type: "error", message: err.response?.data?.detail || "Import failed." });
    } finally {
      setBusy(false);
    }
  }

  const activeDataset = DATASETS.find((d) => d.key === selectedType);

  return (
    <div>
      <PhotoBanner
        image={recordsPhoto} eyebrow="Records" icon="upload" effect="scan" position="center 45%"
        title="Data Import"
        subtitle="Upload your hospital's own data. Each dataset is validated and imported separately, so nothing else gets touched by accident."
      />

      <div className="card mb-6 bg-amber-50 border-amber-200">
        <p className="text-sm text-amber-800">
          <strong>Replace</strong> clears only the selected dataset (e.g. just "Patients") and replaces it with your file —
          it never touches Admissions, Blood, Medicine, or Revenue tables. <strong>Append</strong> adds your rows on top
          of what's already there. Always preview before importing.
        </p>
      </div>

      <div className="card mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">1. Choose a dataset</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DATASETS.map((d) => (
            <button
              key={d.key}
              onClick={() => { setSelectedType(d.key); setFile(null); setPreview(null); setStatus(null); }}
              className={`text-left rounded-xl p-4 border-2 transition ${
                selectedType === d.key ? "border-brand-500 bg-brand-50" : "border-slate-100 hover:border-slate-200"
              }`}
            >
              <div className="font-semibold text-sm text-slate-800">{d.label}</div>
              <div className="text-xs text-slate-500 mt-1">{d.desc}</div>
            </button>
          ))}
        </div>
        <button
          onClick={() =>
            downloadTemplate(selectedType).catch(() =>
              setStatus({ type: "error", message: "Could not download the template." }))
          }
          className="mt-4 text-sm text-brand-600 hover:text-brand-700 font-medium underline"
        >
          Download CSV template for "{activeDataset.label}"
        </button>
      </div>

      <div className="card mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">2. Upload your file</h3>
        <input
          type="file" accept=".csv" onChange={handleFileChange}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 w-full"
        />
        {file && (
          <button
            onClick={handlePreview} disabled={busy}
            className="mt-3 bg-slate-700 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-60"
          >
            {busy ? "Reading…" : "Preview File"}
          </button>
        )}
      </div>

      {status && (
        <div className={`card mb-6 ${status.type === "error" ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200"}`}>
          <p className={`text-sm ${status.type === "error" ? "text-red-700" : "text-emerald-700"}`}>{status.message}</p>
        </div>
      )}

      {preview && (
        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-2">3. Review & confirm</h3>
          <p className="text-sm text-slate-500 mb-4">
            Found <strong>{preview.row_count}</strong> rows, columns: {preview.columns_found.join(", ")}
          </p>

          <div className="overflow-x-auto mb-4">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-100">
                  {preview.columns_found.map((c) => <th key={c} className="pb-2 pr-4 font-medium">{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {preview.sample_rows.map((row, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    {preview.columns_found.map((c) => <td key={c} className="py-2 pr-4 text-slate-600">{String(row[c] ?? "")}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-slate-400 mt-1">Showing first 5 rows of {preview.row_count}.</p>
          </div>

          <div className="flex items-center gap-4 mb-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={mode === "replace"} onChange={() => setMode("replace")} />
              Replace existing {activeDataset.label} data
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={mode === "append"} onChange={() => setMode("append")} />
              Append to existing data
            </label>
          </div>

          <button
            onClick={handleImport} disabled={busy}
            className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg disabled:opacity-60"
          >
            {busy ? "Importing…" : `Confirm Import (${mode})`}
          </button>
        </div>
      )}
    </div>
  );
}