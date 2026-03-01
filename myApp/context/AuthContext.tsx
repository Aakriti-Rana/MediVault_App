import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { authApi } from '@/api/authApi';
import { AuthState, AuthContextType, User, UserRole } from '@/types/auth';

// ── Platform-safe storage ─────────────────────────────────────────────────────
// expo-secure-store is native-only; fall back to localStorage on web.
const storage = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return localStorage.getItem(key);
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') { localStorage.setItem(key, value); return; }
    return SecureStore.setItemAsync(key, value);
  },
  async remove(key: string): Promise<void> {
    if (Platform.OS === 'web') { localStorage.removeItem(key); return; }
    return SecureStore.deleteItemAsync(key);
  },
};

// Action types
type AuthAction =
  | { type: 'RESTORE_TOKEN'; token: string | null; user: User | null }
  | { type: 'LOGIN'; token: string; user: User }
  | { type: 'LOGOUT' }
  | { type: 'SET_LOADING'; isLoading: boolean };

// Initial state
const initialState: AuthState = {
  token: null,
  user: null,
  isLoading: true,
  isAuthenticated: false,
};

// Reducer
const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'RESTORE_TOKEN':
      return {
        ...state,
        token: action.token,
        user: action.user,
        isLoading: false,
        isAuthenticated: !!action.token,
      };
    case 'LOGIN':
      return {
        ...state,
        token: action.token,
        user: action.user,
        isLoading: false,
        isAuthenticated: true,
      };
    case 'LOGOUT':
      return {
        ...state,
        token: null,
        user: null,
        isLoading: false,
        isAuthenticated: false,
      };
    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.isLoading,
      };
    default:
      return state;
  }
};

// Create context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Restore token on app start
  const restoreToken = async () => {
    try {
      dispatch({ type: 'SET_LOADING', isLoading: true });
      
      const token = await storage.get('userToken');
      const userJson = await storage.get('userData');

      if (token && userJson) {
        const user: User = JSON.parse(userJson);
        
        // Skip verification for demo tokens
        const isDemoToken = token.startsWith('demo-jwt-token-');
        
        if (isDemoToken) {
          // For demo mode, directly restore without API verification
          dispatch({ type: 'RESTORE_TOKEN', token, user });
        } else {
          // Verify token is still valid
          const isValid = await authApi.verifyToken();
          
          if (isValid) {
            dispatch({ type: 'RESTORE_TOKEN', token, user });
          } else {
            // Token expired, clear storage
            await storage.remove('userToken');
            await storage.remove('userData');
            dispatch({ type: 'RESTORE_TOKEN', token: null, user: null });
          }
        }
      } else {
        dispatch({ type: 'RESTORE_TOKEN', token: null, user: null });
      }
    } catch (error) {
      console.error('Error restoring token:', error);
      dispatch({ type: 'RESTORE_TOKEN', token: null, user: null });
    }
  };

  // Login function
  const login = async (email: string, mpin: string, role: UserRole) => {
    try {
      dispatch({ type: 'SET_LOADING', isLoading: true });

      // DEMO MODE: Check for demo credentials
      const isDemoLogin = email === 'demo@patient.com' || /^\d+$/.test(email);
      
      let response;
      
      if (isDemoLogin && mpin === '123456') {
        // Create dummy response for demo mode
        // IDs match the mock data in SessionContext (DEMO_PATIENT_ID / DEMO_DOCTOR_ID)
        response = {
          token: 'demo-jwt-token-' + Date.now(),
          user: {
            id: role === 'patient' ? 'pat-001' : 'doc-001',
            email: email,
            role: role,
            name: role === 'patient' ? 'Aarav Sharma' : 'Dr. Rohit Mehta',
          },
        };
      } else {
        // Real API call
        response = await authApi.login(email, mpin, role);
      }

      // Store token and user data securely
      await storage.set('userToken', response.token);
      await storage.set('userData', JSON.stringify(response.user));

      dispatch({ type: 'LOGIN', token: response.token, user: response.user });
    } catch (error: any) {
      dispatch({ type: 'SET_LOADING', isLoading: false });
      throw error;
    }
  };

  // Logout function
  const logout = async () => {
    try {
      dispatch({ type: 'SET_LOADING', isLoading: true });

      // Call logout API (optional)
      await authApi.logout();

      // Clear storage
      await storage.remove('userToken');
      await storage.remove('userData');

      dispatch({ type: 'LOGOUT' });
    } catch (error) {
      console.error('Error during logout:', error);
      // Still logout locally even if API call fails
      await storage.remove('userToken');
      await storage.remove('userData');
      dispatch({ type: 'LOGOUT' });
    }
  };

  // Restore token on mount
  useEffect(() => {
    restoreToken();
  }, []);

  const value: AuthContextType = {
    state,
    login,
    logout,
    restoreToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook to use auth context
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
