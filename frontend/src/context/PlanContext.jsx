import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getMyPermissions } from "../api/client";
import { useAuth } from "./AuthContext";

const PlanContext = createContext(null);

const EMPTY = { plan: null, allowed: [], role: [], planFeatures: [], paymentsLive: false };

/**
 * Two separate questions for every module:
 *  - canSee(f):    is it part of this user's JOB ROLE? If not, hide it entirely.
 *  - canAccess(f): can they use it RIGHT NOW (role AND plan)? If they can see
 *                  it but not access it, the plan is the blocker -> show a lock
 *                  that leads to Pricing.
 * Both come from the backend (/api/subscription/my-permissions) so the rules
 * live in one place.
 */
export function PlanProvider({ children }) {
  const { user } = useAuth();
  const [perms, setPerms] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const refreshPlan = useCallback(() => {
    if (!user) return Promise.resolve();
    return getMyPermissions()
      .then((d) => {
        if (!Array.isArray(d.allowed_features)) {
          // An older backend without role/plan permissions: nothing would show.
          throw new Error("outdated");
        }
        setError("");
        setPerms({
          plan: d.plan,
          allowed: d.allowed_features || [],
          role: d.role_features || [],
          planFeatures: d.plan_features || [],
          paymentsLive: !!d.payments_live,
        });
      })
      .catch((err) => {
        setPerms({ ...EMPTY, plan: "starter" });
        setError(
          err.message === "outdated" || err.response?.status === 404
            ? "The server this app is connected to is an older version, so your modules can't be loaded. Deploy the latest backend or point VITE_API_BASE at an up-to-date one."
            : "Couldn't load your permissions. Check that the backend is running and reachable, then reload."
        );
      })
      .finally(() => setLoaded(true));
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPerms(EMPTY);
      setLoaded(false);
      setError("");
      return;
    }
    refreshPlan();
  }, [user, refreshPlan]);

  const canAccess = (f) => perms.allowed.includes(f);
  const canSee = (f) => perms.role.includes(f);

  return (
    <PlanContext.Provider
      value={{ plan: perms.plan, allowedFeatures: perms.allowed, paymentsLive: perms.paymentsLive,
               loaded, error, canAccess, canSee, refreshPlan }}
    >
      {children}
    </PlanContext.Provider>
  );
}

export function usePlan() {
  return useContext(PlanContext);
}
