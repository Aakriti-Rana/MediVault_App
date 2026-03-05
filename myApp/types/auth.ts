// Roles the backend can return
export type UserRole =
  | 'patient'
  | 'doctor'
  | 'reception'
  | 'lab'
  | 'hospital_admin'
  | 'nurse'
  | 'other';

/** Shape of the `user` object returned by login / set-mpin */
export interface User {
  _id: string;
  /** For patients */
  patient_id?: number;
  /** For patients – hospital MRN */
  hospital_mrn?: string;
  /** For staff */
  staff_id?: number;
  /** patient: first_name + last_name, staff: name  */
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  role: UserRole;
  department_id?: string | { _id: string; name: string };
}

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

// ─── Login ───
export interface LoginRequest {
  email: string;   // always email — backend requires email for both patient and staff
  mpin: string;
  role?: string;   // 'patient' for patients; omit for staff (backend infers from Staff collection)
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: User;
}

export interface AuthContextType {
  state: AuthState;
  login: (identifier: string, mpin: string, role?: string) => Promise<void>;
  logout: () => Promise<void>;
  restoreToken: () => Promise<void>;
}

// ─── Registration (patient only) ───
export interface RegisterRequest {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  dob: string;
  gender: 'male' | 'female' | 'other';
  blood_group?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface RegisterResponse {
  patient_id: number;
  email?: string;
}

// ─── OTP ───
export interface VerifyOTPRequest {
  email?: string;
  phone?: string;
  otp: string;
}

export interface VerifyOTPResponse {
  otp_token: string;
}

// ─── Set / Reset MPIN ───
export interface SetMpinRequest {
  mpin: string;
  confirm_mpin: string;
}

export interface SetMpinResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: User;
}

export interface ForgotMpinRequest {
  email: string;
}

export interface ResetMpinRequest {
  mpin: string;
  confirm_mpin: string;
}

// ─── Refresh ───
export interface RefreshRequest {
  refresh_token: string;
}

export interface RefreshResponse {
  access_token: string;
  expires_in: number;
}

// ─── Logout ───
export interface LogoutRequest {
  refresh_token: string;
}
