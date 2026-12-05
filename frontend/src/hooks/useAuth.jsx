import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getCurrentUser, loginUser, logoutUser, registerUser } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((requestError) => {
        if (active && requestError?.response?.status !== 401) {
          setError(requestError?.response?.data?.error || 'Unable to reach the FileFlow API.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    error,
    async login(email, password) {
      const currentUser = await loginUser(email, password);
      setError(null);
      setUser(currentUser);
      return currentUser;
    },
    async register(email, password) {
      const currentUser = await registerUser(email, password);
      setError(null);
      setUser(currentUser);
      return currentUser;
    },
    async logout() {
      await logoutUser();
      setUser(null);
    },
  }), [user, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
