import apiClient from './apiClient';
import { LoginRequest, LoginResponse } from '@/types/auth';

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
};
