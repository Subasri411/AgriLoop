import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  cacheUserProfile,
  clearStoredAuth,
  getCachedUserProfile,
  getStoredAuth,
  saveStoredAuth,
  setUnauthorizedHandler,
} from '../api/apiClient';
import { loginUser, registerUser } from '../api/authApi';
import { normalizeRole } from '../utils/roleUtils';
import { AuthContext } from './authContextObject';

function parseJwtPayload(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join(''),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = parseJwtPayload(token);
  if (!payload?.exp) return false;
  return Date.now() >= payload.exp * 1000;
}

function hydrateInitialAuth() {
  const stored = getStoredAuth();
  if (!stored?.token || isTokenExpired(stored.token)) {
    clearStoredAuth();
    return null;
  }

  const cached = getCachedUserProfile(stored.email);
  const resolvedId = stored.id ?? cached?.id ?? null;

  return {
    token: stored.token,
    id: resolvedId ? Number(resolvedId) : null,
    name: stored.name || cached?.name || '',
    email: stored.email || '',
    role: normalizeRole(stored.role),
    location: stored.location || cached?.location || '',
    phone: stored.phone || cached?.phone || '',
  };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => hydrateInitialAuth());
  const [sessionNotice, setSessionNotice] = useState('');

  const logout = useCallback((notice = '') => {
    clearStoredAuth();
    setAuth(null);
    setSessionNotice(notice);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      logout(msg || 'Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const register = useCallback(async (formValues) => {
    const createdUser = await registerUser(formValues);
    if (createdUser?.email && createdUser?.id) {
      cacheUserProfile(createdUser.email, {
        id: createdUser.id,
        name: createdUser.name,
        role: normalizeRole(createdUser.role),
        phone: createdUser.phone || '',
        location: createdUser.location || '',
      });
    }
    return createdUser;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const response = await loginUser({ email, password });
    const normalizedEmail = (response.email || email).trim();
    const cached = getCachedUserProfile(normalizedEmail);
    const resolvedId = response.id ?? cached?.id ?? null;

    const nextAuth = {
      token: response.token,
      id: resolvedId ? Number(resolvedId) : null,
      name: response.name || cached?.name || '',
      email: normalizedEmail,
      role: normalizeRole(response.role),
      location: cached?.location || '',
      phone: cached?.phone || '',
    };

    cacheUserProfile(normalizedEmail, {
      ...(nextAuth.id ? { id: nextAuth.id } : {}),
      name: nextAuth.name,
      role: nextAuth.role,
    });

    saveStoredAuth(nextAuth);
    setAuth(nextAuth);
    setSessionNotice('');
    return nextAuth;
  }, []);

  const captureUserId = useCallback((userId) => {
    const parsedId = Number(userId);
    if (!parsedId || Number.isNaN(parsedId)) return;

    setAuth((prev) => {
      if (!prev || prev.id === parsedId) return prev;
      const updated = { ...prev, id: parsedId };
      saveStoredAuth(updated);
      if (prev.email) {
        cacheUserProfile(prev.email, { id: parsedId });
      }
      return updated;
    });
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(''), []);

  const value = useMemo(
    () => ({
      user: auth,
      token: auth?.token || null,
      isAuthenticated: Boolean(auth?.token),
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
      captureUserId,
    }),
    [auth, sessionNotice, clearSessionNotice, login, register, logout, captureUserId],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
