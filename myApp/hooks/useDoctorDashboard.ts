import { useState, useEffect, useCallback } from 'react';
import { DoctorDashboard } from '@/types/doctor';
import { doctorApi } from '@/api/doctorApi';

interface UseDoctorDashboardReturn {
  dashboard: DoctorDashboard | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  getPatientInitials: (name: string) => string;
  getAvatarColor: (name: string) => string;
}

export const useDoctorDashboard = (): UseDoctorDashboardReturn => {
  const [dashboard, setDashboard] = useState<DoctorDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await doctorApi.getDashboard();
      setDashboard(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const getPatientInitials = useCallback((name: string): string => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  }, []);

  const getAvatarColor = useCallback((name: string): string => {
    // Clinical palette — primary blue + slate shades only (no neons, no rainbow)
    const colors = [
      '#1B4F8A', // primary blue
      '#374151', // slate-700
      '#1E40AF', // blue-800
      '#0369A1', // sky-700
      '#334155', // slate-700
      '#334155', // slate-700
      '#475569', // slate-600
      '#0F172A', // slate-900
    ];
    
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    const index = Math.abs(hash) % colors.length;
    return colors[index];
  }, []);

  return {
    dashboard,
    loading,
    error,
    refetch: fetchDashboard,
    getPatientInitials,
    getAvatarColor,
  };
};
