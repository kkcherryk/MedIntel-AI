import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("medintel_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("medintel_token");
      localStorage.removeItem("medintel_user");
      window.location.href = "/login";
    }
    if (err.response?.status === 402 && window.location.pathname !== "/pricing") {
      window.location.href = "/pricing";
    }
    return Promise.reject(err);
  }
);

export async function login(email, password) {
  const form = new URLSearchParams();
  form.append("username", email);
  form.append("password", password);
  const res = await axios.post(`${API_BASE}/api/auth/login`, form, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return res.data;
}

// Self-signup always creates a NEW hospital with you as its admin. Staff
// join an existing hospital by being added from the Team page instead.
export async function registerUser(name, email, password, hospitalName) {
  const res = await axios.post(`${API_BASE}/api/auth/register`, {
    name, email, password, hospital_name: hospitalName,
  });
  return res.data;
}

// hospitalName is only used if this Google account is brand new; leave it
// empty and the backend creates "<Your Name>'s Hospital".
export async function googleLogin(credential, hospitalName = null) {
  const res = await axios.post(`${API_BASE}/api/auth/google`, {
    credential, hospital_name: hospitalName || null,
  });
  return res.data;
}

// One-click sign-in to the read-only demo hospital (no password).
export async function demoLogin(role = "admin") {
  const res = await axios.post(`${API_BASE}/api/auth/demo`, { role });
  return res.data;
}

export const getMe = () => api.get("/api/auth/me").then((r) => r.data);
export const getOnboarding = () => api.get("/api/hospital/onboarding").then((r) => r.data);
export const saveOnboardingMarks = (steps) => api.put("/api/hospital/onboarding", { steps }).then((r) => r.data);

export const getPatientKPIs = () => api.get("/api/patients/kpis").then((r) => r.data);
export const getDemographics = () => api.get("/api/patients/demographics").then((r) => r.data);
export const getDiseaseTrends = () => api.get("/api/patients/disease-trends").then((r) => r.data);

export const getBedStatus = () => api.get("/api/beds/status").then((r) => r.data);
export const getRevenueLoss = () => api.get("/api/beds/revenue-loss").then((r) => r.data);

export const getBloodStock = () => api.get("/api/blood/stock").then((r) => r.data);
export const getBloodForecast = (bg, days = 7) =>
  api.get(`/api/blood/forecast/${encodeURIComponent(bg)}?horizon_days=${days}`).then((r) => r.data);
export const getBloodAccuracy = (bg) =>
  api.get(`/api/blood/forecast/${encodeURIComponent(bg)}/accuracy`).then((r) => r.data);

export const getMedicineStock = () => api.get("/api/medicine/stock").then((r) => r.data);
export const getABCAnalysis = () => api.get("/api/medicine/abc-analysis").then((r) => r.data);
export const getMedicineForecast = (name, days = 30) =>
  api.get(`/api/medicine/forecast/${encodeURIComponent(name)}?horizon_days=${days}`).then((r) => r.data);

export const getRevenueSummary = (days = 30) => api.get(`/api/revenue/summary?days=${days}`).then((r) => r.data);
export const getDailyTrend = (days = 30) => api.get(`/api/revenue/daily-trend?days=${days}`).then((r) => r.data);

export const askCopilot = (question, sessionId) =>
  api.post("/api/copilot/ask", { question, session_id: sessionId }).then((r) => r.data);

export const scanStockIn = (payload) => api.post("/api/medicine/scan/stock-in", payload).then((r) => r.data);
export const scanStockOut = (payload) => api.post("/api/medicine/scan/stock-out", payload).then((r) => r.data);
export const getMedicineTransactions = () => api.get("/api/medicine/transactions").then((r) => r.data);

export const getAlerts = () => api.get("/api/alerts?limit=30").then((r) => r.data);
export const scanAlerts = () => api.post("/api/alerts/scan").then((r) => r.data);
export const getComplianceChecklist = (standard) =>
  api.get(`/api/compliance/checklist${standard ? `?standard=${encodeURIComponent(standard)}` : ""}`).then((r) => r.data);
export const getComplianceSummary = () => api.get("/api/compliance/summary").then((r) => r.data);
export const updateChecklistItem = (id, status, notes) =>
  api.patch(`/api/compliance/checklist/${id}?status=${status}${notes ? `&notes=${encodeURIComponent(notes)}` : ""}`).then((r) => r.data);
export const getLicenses = () => api.get("/api/compliance/licenses").then((r) => r.data);
// Fetched through axios (not window.open) so the login token is sent along.
export const downloadTemplate = async (datasetType) => {
  const res = await api.get(`/api/upload/template/${datasetType}`, { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${datasetType}_template.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};
export const previewCSV = (datasetType, file) => {
  const form = new FormData();
  form.append("file", file);
  return api.post(`/api/upload/preview/${datasetType}`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data);
};
export const importCSV = (datasetType, file, mode) => {
  const form = new FormData();
  form.append("file", file);
  return api.post(`/api/upload/import/${datasetType}?mode=${mode}`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data);
};
export const getHospitalSettings = () => api.get("/api/hospital/settings").then((r) => r.data);
export const updateHospitalSettings = (payload) =>
  api.patch("/api/hospital/settings", payload).then((r) => r.data);

export const getTeam = () => api.get("/api/hospital/users").then((r) => r.data);
export const addTeamMember = (payload) => api.post("/api/hospital/users", payload).then((r) => r.data);
export const updateTeamMember = (id, payload) =>
  api.patch(`/api/hospital/users/${id}`, payload).then((r) => r.data);

export const getPlans = () => api.get("/api/subscription/plans").then((r) => r.data);
export const getCurrentSubscription = () => api.get("/api/subscription/current").then((r) => r.data);
export const getMyPermissions = () => api.get("/api/subscription/my-permissions").then((r) => r.data);
export const setPlan = (planKey) =>
  api.post("/api/subscription/set-plan", { plan_key: planKey }).then((r) => r.data);

export const getExecutiveDashboard = () => api.get("/api/executive/dashboard").then((r) => r.data);

export const getActiveRecommendations = () => api.get("/api/recommendations/active").then((r) => r.data);
export const dismissRecommendation = (id) => api.post(`/api/recommendations/${id}/dismiss`).then((r) => r.data);
export const markRecommendationDone = (id) => api.post(`/api/recommendations/${id}/done`).then((r) => r.data);

export const getPaymentConfig = () => api.get("/api/payment/config").then((r) => r.data);
export const createOrder = (planKey) =>
  api.post("/api/payment/create-order", { plan_key: planKey }).then((r) => r.data);
export const verifyPayment = (payload) =>
  api.post("/api/payment/verify", payload).then((r) => r.data);
export const getInvoices = () => api.get("/api/payment/billing/invoices").then((r) => r.data);

export default api;
