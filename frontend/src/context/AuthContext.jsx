import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function loginPatient(email, password) {
    const res = await api('/auth/login', { method: 'POST', body: { email, password } });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function loginDoctor(email, password) {
    const res = await api('/auth/doctor/login', { method: 'POST', body: { email, password } });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function loginAdmin(email, password, security_code) {
    const res = await api('/auth/admin/login', {
      method: 'POST',
      body: { email, password, security_code },
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function registerPatient(payload) {
    const res = await api('/auth/register', { method: 'POST', body: payload });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  const isAdmin = Boolean(user && user.role === 'admin' && user.admin_verified);
  const isDoctor = Boolean(user && user.role === 'doctor');
  const isPatient = Boolean(user && user.role === 'patient');
  const isStaff = isAdmin || isDoctor;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isDoctor,
        isPatient,
        isStaff,
        login: loginPatient,
        loginPatient,
        loginDoctor,
        loginAdmin,
        registerPatient,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
