import { useState, useEffect, useCallback } from 'react';
import { doctorApi } from '@/api/doctorApi';
import { DoctorProfile, UpdateDoctorProfilePayload } from '@/types/doctor';
import { useAuth } from '@/context/AuthContext';

export interface UseDoctorProfileReturn {
  profile: DoctorProfile | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  updateProfile: (payload: UpdateDoctorProfilePayload) => Promise<void>;
}

export const useDoctorProfile = (): UseDoctorProfileReturn => {
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const { logout } = useAuth();

  // Fetch profile
  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await doctorApi.getDoctorProfile();
      setProfile(data);
    } catch (err: any) {
      // Handle 401 - unauthorized
      if (err.response?.status === 401) {
        await logout();
        return;
      }
      
      const errorMessage = err instanceof Error ? err.message : 'Failed to load profile';
      setError(errorMessage);
      console.error('Error fetching doctor profile:', err);
    } finally {
      setLoading(false);
    }
  }, [logout]);

  // Refetch profile
  const refetch = useCallback(async () => {
    await fetchProfile();
  }, [fetchProfile]);

  // Update profile
  const updateProfile = useCallback(async (payload: UpdateDoctorProfilePayload) => {
    try {
      setError(null);
      const updatedProfile = await doctorApi.updateDoctorProfile(payload);
      setProfile(updatedProfile);
    } catch (err: any) {
      // Handle 401 - unauthorized
      if (err.response?.status === 401) {
        await logout();
        return;
      }
      
      const errorMessage = err instanceof Error ? err.message : 'Failed to update profile';
      setError(errorMessage);
      console.error('Error updating doctor profile:', err);
      throw err; // Re-throw so caller can handle
    }
  }, [logout]);

  // Fetch on mount
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return {
    profile,
    loading,
    error,
    refetch,
    updateProfile,
  };
};
