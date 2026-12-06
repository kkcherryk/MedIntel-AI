import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { PlanProvider, usePlan } from "./context/PlanContext";
import AppShell from "./components/AppShell";
import Login from "./pages/Login";
import Landing from "./pages/Landing";
import { Loading, NoAccess } from "./components/Common";

// Dashboard pages load on demand, so the public pages stay light.
const Overview = lazy(() => import("./pages/Overview"));
const Patients = lazy(() => import("./pages/Patients"));
const Beds = lazy(() => import("./pages/Beds"));
const Blood = lazy(() => import("./pages/Blood"));
const Medicine = lazy(() => import("./pages/Medicine"));
const MedicineScan = lazy(() => import("./pages/MedicineScan"));
const Revenue = lazy(() => import("./pages/Revenue"));
const Alerts = lazy(() => import("./pages/Alerts"));
const Compliance = lazy(() => import("./pages/Compliance"));
const DataImport = lazy(() => import("./pages/DataImport"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Billing = lazy(() => import("./pages/Billing"));
const Executive = lazy(() => import("./pages/Executive"));
const Team = lazy(() => import("./pages/Team"));

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  // Signed-out visitors land on the public home page first.
  if (!user) return <Navigate to="/welcome" replace />;
  return children;
}

// Role doesn't include the module -> "no access" message.
// Role includes it but the plan doesn't -> send to Pricing to upgrade.
function FeatureRoute({ feature, children }) {
  const { loaded, canSee, canAccess } = usePlan();
  if (!loaded) return <Loading />;
  if (!canSee(feature)) return <NoAccess />;
  if (!canAccess(feature)) return <Navigate to="/pricing" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <NoAccess message="Only hospital admins can open this page." />;
  return children;
}

function AppRoutes() {
  return (
    <Suspense fallback={<Loading />}>
    <Routes>
      <Route path="/welcome" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Overview />} />
        <Route path="executive" element={<FeatureRoute feature="executive"><Executive /></FeatureRoute>} />
        <Route path="patients" element={<FeatureRoute feature="patients"><Patients /></FeatureRoute>} />
        <Route path="beds" element={<FeatureRoute feature="beds"><Beds /></FeatureRoute>} />
        <Route path="blood" element={<FeatureRoute feature="blood"><Blood /></FeatureRoute>} />
        <Route path="medicine" element={<FeatureRoute feature="medicine"><Medicine /></FeatureRoute>} />
        <Route path="medicine/scan" element={<FeatureRoute feature="medicine"><MedicineScan /></FeatureRoute>} />
        <Route path="revenue" element={<FeatureRoute feature="revenue"><Revenue /></FeatureRoute>} />
        <Route path="alerts" element={<FeatureRoute feature="alerts"><Alerts /></FeatureRoute>} />
        <Route path="compliance" element={<FeatureRoute feature="compliance"><Compliance /></FeatureRoute>} />
        <Route path="import" element={<FeatureRoute feature="upload"><DataImport /></FeatureRoute>} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="billing" element={<AdminRoute><Billing /></AdminRoute>} />
        <Route path="team" element={<AdminRoute><Team /></AdminRoute>} />
      </Route>
    </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PlanProvider>
          <AppRoutes />
        </PlanProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}