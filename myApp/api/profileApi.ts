import apiClient from './apiClient';
import { PatientProfile, UpdateProfilePayload } from '@/types/profile';
import * as SecureStore from 'expo-secure-store';

// Demo data for profile
const DUMMY_PROFILE: PatientProfile = {
  id: 'profile-1',
  patientId: 'MV-2025-0001',
  firstName: 'Priya',
  lastName: 'Sharma',
  phone: '9876543210',
  email: 'priya@example.com',
  dateOfBirth: '1993-05-14',
  gender: 'Female',
  maritalStatus: 'Single',
  height: 165,
  weight: 58,
  bloodGroup: 'B+',
  allergens: ['Penicillin', 'Dust'],
  address: '42, MG Road, Mumbai, Maharashtra - 400001',
  emergencyContactName: 'Raj Sharma',
  emergencyContactPhone: '9876543211',
};

export const profileApi = {
  /**
   * Get patient profile
   */
  getProfile: async (): Promise<PatientProfile> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        return DUMMY_PROFILE;
      }

      const response = await apiClient.get<PatientProfile>('/patient/profile');
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load profile. Please try again.');
    }
  },

  /**
   * Update patient profile
   */
  updateProfile: async (data: UpdateProfilePayload): Promise<PatientProfile> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        // Simulate update success in demo mode
        return {
          ...DUMMY_PROFILE,
          ...data,
        };
      }

      const response = await apiClient.patch<PatientProfile>('/patient/profile', data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to update profile. Please try again.');
    }
  },
};
