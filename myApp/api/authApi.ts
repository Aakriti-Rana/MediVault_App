import apiClient from './apiClient';
import { LoginRequest, LoginResponse, RegisterRequest, RegisterResponse, SendOTPRequest, VerifyOTPRequest } from '@/types/auth';

export const authApi = {
  /**
   * Login user with email, MPIN, and role
   */
  login: async (email: string, mpin: string, role: string): Promise<LoginResponse> => {
    try {
      const payload: LoginRequest = {
        email,
        mpin,
        role: role as 'patient' | 'doctor' | 'admin',
      };

      const response = await apiClient.post<LoginResponse>('/auth/login', payload);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Login failed. Please check your credentials.');
    }
  },

  /**
   * Verify token validity
   */
  verifyToken: async (): Promise<boolean> => {
    try {
      await apiClient.get('/auth/verify');
      return true;
    } catch (error) {
      return false;
    }
  },

  /**
   * Logout user (optional server-side logout)
   */
  logout: async (): Promise<void> => {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      // Silent fail for logout - token will be removed locally anyway
      console.error('Logout API error:', error);
    }
  },

  /**
   * Send forgot MPIN reset instructions
   */
  forgotMpin: async (email: string): Promise<void> => {
    try {
      await apiClient.post('/auth/forgot-mpin', { email });
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to send reset instructions. Please try again.');
    }
  },

  /**
   * Reset MPIN with OTP verification
   */
  resetMpin: async (email: string, otp: string, newMpin: string): Promise<void> => {
    try {
      await apiClient.post('/auth/reset-mpin', { email, otp, newMpin });
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to reset MPIN. Please try again.');
    }
  },

  /**
   * Send OTP to email for registration
   */
  sendOTP: async (email: string): Promise<void> => {
    try {
      const payload: SendOTPRequest = { email };
      await apiClient.post('/auth/send-otp', payload);
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to send OTP. Please try again.');
    }
  },

  /**
   * Verify OTP
   */
  verifyOTP: async (email: string, otp: string): Promise<void> => {
    try {
      const payload: VerifyOTPRequest = { email, otp };
      await apiClient.post('/auth/verify-otp', payload);
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Invalid OTP. Please try again.');
    }
  },

  /**
   * Register new patient
   */
  register: async (data: RegisterRequest): Promise<RegisterResponse> => {
    try {
      const response = await apiClient.post<RegisterResponse>('/auth/register', data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Registration failed. Please try again.');
    }
  },
};
