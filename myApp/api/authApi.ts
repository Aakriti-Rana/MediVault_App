import axios from 'axios';
import apiClient from './apiClient';
import {
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  VerifyOTPResponse,
  SetMpinResponse,
} from '@/types/auth';
import { getRefreshToken } from './tokenStorage';

/** Extract `data` from the standard envelope `{ success, data, message }` */
function unwrap<T>(res: { data: { data?: T; success?: boolean; message?: string } }): T {
  const body = res.data as any;
  return body.data !== undefined ? body.data : body;
}

/** Extract a human-readable error message from an Axios error */
function extractError(error: any, fallback: string): never {
  const msg =
    error?.response?.data?.message ??
    error?.response?.data?.error?.details ??
    error?.message ??
    fallback;
  throw new Error(msg);
}

export const authApi = {
  // ──────────────────────────────────────────────
  // LOGIN  — POST /auth/login
  // Body: { identifier (email | phone), mpin }
  // Returns: { access_token, refresh_token, expires_in, user }
  // ──────────────────────────────────────────────
  login: async (identifier: string, mpin: string): Promise<LoginResponse> => {
    try {
      const res = await apiClient.post('/auth/login', { identifier, mpin });
      return unwrap<LoginResponse>(res);
    } catch (error: any) {
      extractError(error, 'Login failed. Please check your credentials.');
    }
  },

  // ──────────────────────────────────────────────
  // REGISTER — POST /auth/register
  // Body: { first_name, last_name, email?, phone?, dob, gender, blood_group?, city?, state?, pincode? }
  // Returns: { patient_id, email }
  // Backend automatically sends OTP to the provided email/phone.
  // ──────────────────────────────────────────────
  register: async (data: RegisterRequest): Promise<RegisterResponse> => {
    try {
      const res = await apiClient.post('/auth/register', data);
      return unwrap<RegisterResponse>(res);
    } catch (error: any) {
      extractError(error, 'Registration failed. Please try again.');
    }
  },

  // ──────────────────────────────────────────────
  // VERIFY OTP — POST /auth/verify-otp
  // Body: { email (or phone), otp }
  // Returns: { otp_token }
  // ──────────────────────────────────────────────
  verifyOTP: async (
    identifier: string,
    otp: string,
  ): Promise<VerifyOTPResponse> => {
    try {
      // Determine if the identifier is an email or phone
      const isEmail = identifier.includes('@');
      const payload = isEmail
        ? { email: identifier, otp }
        : { phone: identifier, otp };
      const res = await apiClient.post('/auth/verify-otp', payload);
      return unwrap<VerifyOTPResponse>(res);
    } catch (error: any) {
      extractError(error, 'Invalid OTP. Please try again.');
    }
  },

  // ──────────────────────────────────────────────
  // SET MPIN — POST /auth/set-mpin
  // Auth: Bearer <otp_token>
  // Body: { mpin, confirm_mpin }
  // Returns: { access_token, refresh_token, expires_in, user }
  // ──────────────────────────────────────────────
  setMpin: async (
    otpToken: string,
    mpin: string,
    confirmMpin: string,
  ): Promise<SetMpinResponse> => {
    try {
      const res = await apiClient.post(
        '/auth/set-mpin',
        { mpin, confirm_mpin: confirmMpin },
        { headers: { Authorization: `Bearer ${otpToken}` } },
      );
      return unwrap<SetMpinResponse>(res);
    } catch (error: any) {
      extractError(error, 'Failed to set MPIN. Please try again.');
    }
  },

  // ──────────────────────────────────────────────
  // FORGOT MPIN — POST /auth/forgot-mpin
  // Body: { email }
  // Always returns 200 (prevents user enumeration)
  // ──────────────────────────────────────────────
  forgotMpin: async (email: string): Promise<void> => {
    try {
      await apiClient.post('/auth/forgot-mpin', { email });
    } catch (error: any) {
      extractError(error, 'Failed to send reset instructions. Please try again.');
    }
  },

  // ──────────────────────────────────────────────
  // RESET MPIN — POST /auth/reset-mpin
  // Auth: Bearer <otp_token>
  // Body: { mpin, confirm_mpin }
  // After this, user must login again with new MPIN
  // ──────────────────────────────────────────────
  resetMpin: async (
    otpToken: string,
    mpin: string,
    confirmMpin: string,
  ): Promise<void> => {
    try {
      await apiClient.post(
        '/auth/reset-mpin',
        { mpin, confirm_mpin: confirmMpin },
        { headers: { Authorization: `Bearer ${otpToken}` } },
      );
    } catch (error: any) {
      extractError(error, 'Failed to reset MPIN. Please try again.');
    }
  },

  // ──────────────────────────────────────────────
  // LOGOUT — POST /auth/logout
  // Body: { refresh_token }
  // ──────────────────────────────────────────────
  logout: async (): Promise<void> => {
    try {
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refresh_token: refreshToken });
      }
    } catch (error) {
      // Silent fail — tokens will be cleared locally anyway
      console.warn('Logout API error (non-critical):', error);
    }
  },

  // ──────────────────────────────────────────────
  // REFRESH — POST /auth/refresh
  // Body: { refresh_token }
  // Returns: { access_token, expires_in }
  // (Not typically called directly — interceptor handles this)
  // ──────────────────────────────────────────────
  refresh: async (refreshToken: string): Promise<{ access_token: string; expires_in: number }> => {
    try {
      const res = await apiClient.post('/auth/refresh', { refresh_token: refreshToken });
      return unwrap(res);
    } catch (error: any) {
      extractError(error, 'Session expired. Please login again.');
    }
  },
};
