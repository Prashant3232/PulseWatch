import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('pw_token');
    setUser(null);
  }, []);

  // On first load, restore the session from the stored token.
  useEffect(() => {
    if (!localStorage.getItem('pw_token')) { setLoading(false); return; }
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(logout).finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    window.addEventListener('pw:unauthorized', logout);
    return () => window.removeEventListener('pw:unauthorized', logout);
  }, [logout]);

  const authenticate = async (path, body) => {
    const { data } = await api.post(path, body);
    localStorage.setItem('pw_token', data.token);
    setUser(data.user);
  };

  const value = {
    user, loading, logout,
    login: (body) => authenticate('/auth/login', body),
    register: (body) => authenticate('/auth/register', body),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
