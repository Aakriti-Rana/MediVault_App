export type UserRole = 'patient' | 'doctor' | 'admin';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name?: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export interface LoginRequest {
  email: string;
  mpin: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface AuthContextType {
  state: AuthState;
  login: (email: string, mpin: string, role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  restoreToken: () => Promise<void>;
}
