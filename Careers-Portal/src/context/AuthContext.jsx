import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/index.js';

const AuthContext = createContext(null);

export const HOME_BY_ROLE = {
  SCHOOL: '/school',
  STUDENT: '/student',
  COMPANY: '/company',
  MENTOR: '/company/mentor',
  LECTURER: '/lecturer',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem('token')) return setLoading(false);
    authApi.me().then(setUser).catch(() => localStorage.removeItem('token')).finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { token, user } = await authApi.login(email, password);
    localStorage.setItem('token', token);
    setUser(user);
    return user;
  };

  const clearSession = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const logout = async () => {
    await authApi.logout();
    clearSession();
  };

  return <AuthContext.Provider value={{ user, loading, login, logout, clearSession }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
