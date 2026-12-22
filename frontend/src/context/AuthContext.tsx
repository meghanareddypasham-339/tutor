import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, clearTokens, getAccessToken, setTokens } from '../lib/api';
import type { AccessibilityPrefs, SupportedLanguage, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  isOffline: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'faculty';
    department: string;
    preferred_language: SupportedLanguage;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updatePreferences: (updates: Partial<User> & { accessibility?: AccessibilityPrefs }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [language, setLangState] = useState<SupportedLanguage>(
    (localStorage.getItem('mobot_lang') as SupportedLanguage) || 'en'
  );
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Apply accessibility prefs to body
  useEffect(() => {
    const acc = user?.accessibility;
    document.body.classList.toggle('high-contrast', Boolean(acc?.high_contrast));
    document.body.classList.toggle('font-large', acc?.font_scale === 'large');
    document.body.classList.toggle('font-xlarge', acc?.font_scale === 'xlarge');
  }, [user?.accessibility]);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<User>('/auth/me');
      setUser(me);
      if (me.preferred_language) {
        setLangState(me.preferred_language);
        localStorage.setItem('mobot_lang', me.preferred_language);
      }
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setLanguage = useCallback(
    (lang: SupportedLanguage) => {
      setLangState(lang);
      localStorage.setItem('mobot_lang', lang);
      if (user) {
        apiFetch('/auth/settings', {
          method: 'PUT',
          body: JSON.stringify({ preferred_language: lang }),
        })
          .then((u) => setUser(u))
          .catch(() => {});
      }
    },
    [user]
  );

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{
      access_token: string;
      refresh_token: string;
      user: User;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setTokens(data.access_token, data.refresh_token);
    setUser(data.user);
    if (data.user.preferred_language) {
      setLangState(data.user.preferred_language);
      localStorage.setItem('mobot_lang', data.user.preferred_language);
    }
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      role: 'student' | 'faculty';
      department: string;
      preferred_language: SupportedLanguage;
    }) => {
      const data = await apiFetch<{
        access_token: string;
        refresh_token: string;
        user: User;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setTokens(data.access_token, data.refresh_token);
      setUser(data.user);
      setLangState(data.user.preferred_language || 'en');
      return data.user;
    },
    []
  );

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const updatePreferences = useCallback(
    async (updates: Partial<User> & { accessibility?: AccessibilityPrefs }) => {
      const updated = await apiFetch<User>('/auth/settings', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      setUser(updated);
      if (updated.preferred_language) {
        setLangState(updated.preferred_language);
        localStorage.setItem('mobot_lang', updated.preferred_language);
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        language,
        setLanguage,
        isOffline,
        login,
        register,
        logout,
        refreshUser,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
