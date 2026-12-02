import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { api, sessionToken } from './api';

const Auth = createContext(null);
export const useAuth = () => useContext(Auth);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(sessionToken.get()));
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  function logout() {
    sessionToken.clear();
    setUser(null);
    setLoading(false);
    setError('');
  }

  useEffect(() => {
    let active = true;
    window.addEventListener('kustomize:expired', logout);
    const token = sessionToken.get();
    if (token) {
      setLoading(true);
      setError('');
      api('/auth/me').then(data => {
        if (active && sessionToken.get() === token) setUser(data.user);
      }).catch(e => {
        if (active && sessionToken.get() === token) setError(e.message);
      }).finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; window.removeEventListener('kustomize:expired', logout); };
  }, [attempt]);

  function signIn(data) {
    sessionToken.save(data.token);
    setUser(data.user);
    setError('');
  }

  return <Auth.Provider value={{ user, loading, error, retry: () => setAttempt(n => n + 1), signIn, logout }}>{children}</Auth.Provider>;
}

export function PrivatePage() {
  const { user, loading, error, retry, logout } = useAuth();
  const location = useLocation();
  if (loading) return <main className="center" role="status">Opening your workspace…</main>;
  if (error) return <main className="center"><p role="alert">{error}</p><button onClick={retry}>Retry</button> <button onClick={logout}>Sign out</button></main>;
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
}
