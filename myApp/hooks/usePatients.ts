import { useState, useEffect, useCallback, useMemo } from 'react';
import { Patient } from '@/types/doctor';
import { doctorApi } from '@/api/doctorApi';
import { Alert } from 'react-native';

type FilterType = 'ALL' | 'ACTIVE' | 'PINNED';

interface UsePatientsReturn {
  patients: Patient[];
  pinnedPatients: Patient[];
  allPatients: Patient[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  togglePin: (patientId: string) => Promise<void>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeFilter: FilterType;
  setActiveFilter: (filter: FilterType) => void;
  getPatientInitials: (name: string) => string;
  getAvatarColor: (name: string) => string;
  formatLastVisit: (dateString: string) => { label: string; value: string };
}

export const usePatients = (): UsePatientsReturn => {
  const [rawPatients, setRawPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');

  const fetchPatients = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await doctorApi.getPatients();
      setRawPatients(data.patients);
    } catch (err: any) {
      setError(err.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const togglePin = useCallback(async (patientId: string) => {
    // Optimistic update
    const previousPatients = [...rawPatients];
    setRawPatients(prev =>
      prev.map(p => (p.id === patientId ? { ...p, isPinned: !p.isPinned } : p))
    );

    try {
      await doctorApi.togglePatientPin(patientId);
    } catch (err: any) {
      // Revert on failure
      setRawPatients(previousPatients);
      Alert.alert('Error', err.message || 'Could not update pin. Please try again.');
    }
  }, [rawPatients]);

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

  const formatLastVisit = useCallback((dateString: string): { label: string; value: string } => {
    const lastVisitDate = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - lastVisitDate.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    let value: string;
    if (diffDays === 0) {
      value = 'Today';
    } else if (diffDays === 1) {
      value = 'Yesterday';
    } else if (diffDays < 7) {
      value = `${diffDays} days ago`;
    } else if (diffDays < 28) {
      const weeks = Math.floor(diffDays / 7);
      value = weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
    } else {
      const months = Math.floor(diffDays / 30);
      value = months === 1 ? '1 month ago' : `${months} months ago`;
    }

    return { label: 'Last visit:', value };
  }, []);

  // Filtered and searched patients
  const filteredPatients = useMemo(() => {
    let filtered = [...rawPatients];

    // Apply filter
    if (activeFilter === 'ACTIVE') {
      filtered = filtered.filter(p => p.status === 'ACTIVE');
    } else if (activeFilter === 'PINNED') {
      filtered = filtered.filter(p => p.isPinned);
    }

    // Apply search
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(
        p =>
          p.name.toLowerCase().includes(query) ||
          p.mrn.toLowerCase().includes(query)
      );
    }

    // Sort: pinned first (by last visit desc), then others (by last visit desc)
    return filtered.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.lastVisit).getTime() - new Date(a.lastVisit).getTime();
    });
  }, [rawPatients, activeFilter, searchQuery]);

  const pinnedPatients = useMemo(() => {
    return filteredPatients.filter(p => p.isPinned);
  }, [filteredPatients]);

  const allPatients = useMemo(() => {
    return filteredPatients.filter(p => !p.isPinned);
  }, [filteredPatients]);

  return {
    patients: filteredPatients,
    pinnedPatients,
    allPatients,
    loading,
    error,
    refetch: fetchPatients,
    togglePin,
    searchQuery,
    setSearchQuery,
    activeFilter,
    setActiveFilter,
    getPatientInitials,
    getAvatarColor,
    formatLastVisit,
  };
};
