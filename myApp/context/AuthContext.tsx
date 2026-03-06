import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { Platform } from 'react-native';
import { authApi } from '@/api/authApi';
import { AuthState, AuthContextType, User } from '@/types/auth';
import {
  getAccessToken,
  setAccessToken,
  getRefreshToken,
  setRefreshToken,
  clearAllTokens,
} from '@/api/tokenStorage';
import { registerForceLogout } from '@/api/apiClient';
import { clearDoctorCache } from '@/api/doctorApi';
import apiClient from '@/api/apiClient';

// ── Storage for user JSON only (tokens handled by tokenStorage) ──
const USER_KEY = 'medivault_user';

const userStorage = {
  async get(): Promise<User | null> {
    try {
      let raw: string | null = null;
      if (Platform.OS === 'web') {
        raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(USER_KEY) : null;
      } else {
        const SecureStore = require('expo-secure-store');
        raw = await SecureStore.getItemAsync(USER_KEY);
      }
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  async set(user: User): Promise<void> {
    const json = JSON.stringify(user);
    if (Platform.OS === 'web') {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(USER_KEY, json);
      return;
    }
    const SecureStore = require('expo-secure-store');
    return SecureStore.setItemAsync(USER_KEY, json);
  },
  async remove(): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(USER_KEY);
      return;
    }
    const SecureStore = require('expo-secure-store');
    return SecureStore.deleteItemAsync(USER_KEY);
  },
};

// ─── Reducer ───
type AuthAction =
  | { type: 'RESTORE_TOKEN'; user: User | null }
  | { type: 'LOGIN'; user: User }
  | { type: 'LOGOUT' }
  | { type: 'SET_LOADING'; isLoading: boolean };

const initialState: AuthState = {
  user: null,
  isLoading: true,
  isAuthenticated: false,
};

const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'RESTORE_TOKEN':
      return {
        ...state,
        user: action.user,
        isLoading: false,
        isAuthenticated: !!action.user,
      };
    case 'LOGIN':
      return {
        ...state,
        user: action.user,
        isLoading: false,
        isAuthenticated: true,
      };
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        isLoading: false,
        isAuthenticated: false,
      };
    case 'SET_LOADING':
      return { ...state, isLoading: action.isLoading };
    default:
      return state;
  }
};

// ─── Context ───
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Register force-logout callback so apiClient's interceptor can call it
  useEffect(() => {
    registerForceLogout(() => {
      userStorage.remove();
      dispatch({ type: 'LOGOUT' });
    });
  }, []);

  // ── Restore session on cold start ──
  const restoreToken = async () => {
    try {
      dispatch({ type: 'SET_LOADING', isLoading: true });

      const refreshToken = await getRefreshToken();
      const savedUser = await userStorage.get();

      if (!refreshToken || !savedUser) {
        await clearAllTokens();
        await userStorage.remove();
        dispatch({ type: 'RESTORE_TOKEN', user: null });
        return;
      }

      // Try to get a fresh access_token from the refresh_token
      try {
        const { access_token } = await authApi.refresh(refreshToken);
        setAccessToken(access_token);

        // Fetch fresh profile to keep local user data in sync
        const freshUser = await fetchUserProfile(savedUser.role);
        const user = freshUser ?? savedUser;
        await userStorage.set(user);
        dispatch({ type: 'RESTORE_TOKEN', user });
      } catch {
        // Refresh token expired / blacklisted → full logout
        await clearAllTokens();
        await userStorage.remove();
        dispatch({ type: 'RESTORE_TOKEN', user: null });
      }
    } catch (error) {
      console.error('Error restoring token:', error);
      dispatch({ type: 'RESTORE_TOKEN', user: null });
    }
  };

  // ── Login ──
  const login = async (identifier: string, mpin: string, role?: string) => {
    try {
      dispatch({ type: 'SET_LOADING', isLoading: true });

      const response = await authApi.login(identifier, mpin, role);

      // Store tokens
      setAccessToken(response.access_token);
      if (response.refresh_token) {
        await setRefreshToken(response.refresh_token);
      }

      // Build user object
      let user: User = response.user;

      // Optionally enrich with full profile from /patients/me or /staff/me
      const fullProfile = await fetchUserProfile(user.role);
      if (fullProfile) {
        user = { ...user, ...fullProfile };
      }

      await userStorage.set(user);
      dispatch({ type: 'LOGIN', user });
    } catch (error: any) {
      dispatch({ type: 'SET_LOADING', isLoading: false });
      throw error;
    }
  };

  // ── Logout ──
  const logout = async () => {
    try {
      dispatch({ type: 'SET_LOADING', isLoading: true });
      await authApi.logout();
    } catch {
      // non-critical
    } finally {
      await clearAllTokens();
      await userStorage.remove();
      clearDoctorCache();
      dispatch({ type: 'LOGOUT' });
    }
  };

  // ── Auto-restore on mount ──
  useEffect(() => {
    restoreToken();
  }, []);

  const value: AuthContextType = { state, login, logout, restoreToken };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// ── Helper: fetch full user profile after login ──
async function fetchUserProfile(role: string): Promise<User | null> {
  try {
    if (role === 'patient') {
      const res = await apiClient.get('/patients/me');
      const d = res.data?.data ?? res.data;
      return {
        _id: d._id,
        patient_id: d.patient_id,
        hospital_mrn: d.hospital_mrn,
        first_name: d.first_name,
        last_name: d.last_name,
        name: `${d.first_name} ${d.last_name}`,
        email: d.email,
        phone: d.phone,
        role: 'patient',
      };
    } else {
      // All staff roles (doctor, reception, lab, etc.)
      const res = await apiClient.get('/staff/me');
      const d = res.data?.data ?? res.data;
      return {
        _id: d._id,
        staff_id: d.staff_id,
        name: d.name,
        email: d.email,
        phone: d.phone,
        role: d.role,
        department_id: d.department_id,
      };
    }
  } catch {
    return null;
  }
}

// ── Hook ──
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
