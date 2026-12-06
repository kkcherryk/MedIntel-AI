import { createContext, useContext, useEffect, useState } from "react";
import { login as apiLogin, registerUser, googleLogin, getMe } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("medintel_user");
    return stored ? JSON.parse(stored) : null;
  });

  function _store(userObj) {
    localStorage.setItem("medintel_user", JSON.stringify(userObj));
    setUser(userObj);
    return userObj;
  }

  function _persist(data) {
    localStorage.setItem("medintel_token", data.access_token);
    return _store({ name: data.name, role: data.role, hospital_name: data.hospital_name });
  }

  // On app load, refresh the stored profile from the server so the role and
  // hospital name are never stale (e.g. an admin changed this user's role).
  useEffect(() => {
    if (!localStorage.getItem("medintel_token")) return;
    getMe()
      .then((me) => _store({ name: me.name, role: me.role, hospital_name: me.hospital_name }))
      .catch(() => {}); // 401 is handled by the axios interceptor
  }, []);

  async function login(email, password) {
    const data = await apiLogin(email, password);
    return _persist(data);
  }

  async function register(name, email, password, hospitalName) {
    const data = await registerUser(name, email, password, hospitalName);
    return _persist(data);
  }

  async function loginWithGoogle(credential, hospitalName) {
    const data = await googleLogin(credential, hospitalName);
    return _persist(data);
  }

  function logout() {
    localStorage.removeItem("medintel_token");
    localStorage.removeItem("medintel_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isAdmin: user?.role === "admin", login, register, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
