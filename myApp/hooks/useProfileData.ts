import { useState, useEffect, useCallback } from 'react';
import { PatientProfile, UpdateProfilePayload, BMIInfo } from '@/types/profile';
import { profileApi } from '@/api/profileApi';

interface UseProfileDataReturn {
  profile: PatientProfile | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  updateProfile: (data: UpdateProfilePayload) => Promise<void>;
  calculateAge: (dateOfBirth: string) => number;
  calculateBMI: (weight: number, height: number) => BMIInfo;
}

export const useProfileData = (): UseProfileDataReturn => {
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await profileApi.getProfile();
      setProfile(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateProfile = useCallback(async (data: UpdateProfilePayload) => {
    try {
      const updatedProfile = await profileApi.updateProfile(data);
      setProfile(updatedProfile);
    } catch (err: any) {
      throw new Error(err.message || 'Failed to update profile');
    }
  }, []);

  const calculateAge = useCallback((dateOfBirth: string): number => {
    const birthDate = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age;
  }, []);

  const calculateBMI = useCallback((weight: number, height: number): BMIInfo => {
    if (!weight || !height || height <= 0 || weight <= 0) {
      return { value: 0, category: 'N/A', color: '#94A3B8' };
    }
    const heightInMeters = height / 100;
    const bmi = weight / (heightInMeters * heightInMeters);
    const bmiValue = Math.round(bmi * 10) / 10;

    let category: BMIInfo['category'];
    let color: string;

    if (bmiValue < 18.5) {
      category = 'Underweight';
      color = '#0369A1';
    } else if (bmiValue >= 18.5 && bmiValue < 25) {
      category = 'Normal';
      color = '#15803D';
    } else if (bmiValue >= 25 && bmiValue < 30) {
      category = 'Overweight';
      color = '#B91C1C';
    } else {
      category = 'Obese';
      color = '#B91C1C';
    }

    return {
      value: bmiValue,
      category,
      color,
    };
  }, []);

  return {
    profile,
    loading,
    error,
    refetch: fetchProfile,
    updateProfile,
    calculateAge,
    calculateBMI,
  };
};
