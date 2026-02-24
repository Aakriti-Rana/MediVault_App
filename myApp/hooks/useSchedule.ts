import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { doctorApi } from '@/api/doctorApi';
import { DayScheduleSummary, ScheduleAppointment } from '@/types/doctor';

export interface UseScheduleReturn {
  // Week summary
  weekSummary: DayScheduleSummary[];
  weekLoading: boolean;
  weekError: string | null;

  // Selected date
  selectedDate: string;
  setSelectedDate: (date: string) => void;

  // Appointments for selected date
  appointments: ScheduleAppointment[];
  appointmentsLoading: boolean;
  appointmentsError: string | null;

  // Actions
  refetch: () => Promise<void>;
}

export function useSchedule(): UseScheduleReturn {
  // Get today's date in YYYY-MM-DD format
  const getTodayDate = (): string => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  // State management
  const [weekSummary, setWeekSummary] = useState<DayScheduleSummary[]>([]);
  const [weekLoading, setWeekLoading] = useState(true);
  const [weekError, setWeekError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDate());
  
  const [appointments, setAppointments] = useState<ScheduleAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);

  // Cache for appointments by date
  const [appointmentsCache, setAppointmentsCache] = useState<
    Record<string, ScheduleAppointment[]>
  >({});

  // Fetch week schedule summary
  const fetchWeekSchedule = useCallback(async () => {
    setWeekLoading(true);
    setWeekError(null);
    try {
      const today = getTodayDate();
      const data = await doctorApi.getWeekSchedule(today);
      setWeekSummary(data);
    } catch (error: any) {
      setWeekError(error.message);
      Alert.alert('Error', error.message);
    } finally {
      setWeekLoading(false);
    }
  }, []);

  // Fetch appointments for a specific date
  const fetchAppointments = useCallback(
    async (date: string) => {
      // Check cache first
      if (appointmentsCache[date]) {
        setAppointments(appointmentsCache[date]);
        setAppointmentsLoading(false);
        return;
      }

      setAppointmentsLoading(true);
      setAppointmentsError(null);
      try {
        const data = await doctorApi.getDayAppointments(date);
        setAppointments(data);
        
        // Update cache
        setAppointmentsCache((prev) => ({
          ...prev,
          [date]: data,
        }));
      } catch (error: any) {
        setAppointmentsError(error.message);
        Alert.alert('Error', error.message);
      } finally {
        setAppointmentsLoading(false);
      }
    },
    [appointmentsCache]
  );

  // Handle date selection change
  const handleSetSelectedDate = useCallback(
    (date: string) => {
      setSelectedDate(date);
      fetchAppointments(date);
    },
    [fetchAppointments]
  );

  // Refetch both week schedule and appointments
  const refetch = useCallback(async () => {
    // Clear cache
    setAppointmentsCache({});
    
    // Fetch fresh data
    await fetchWeekSchedule();
    await fetchAppointments(selectedDate);
  }, [selectedDate, fetchWeekSchedule, fetchAppointments]);

  // Initial load: fetch week schedule and today's appointments in parallel
  useEffect(() => {
    const initialize = async () => {
      setWeekLoading(true);
      setAppointmentsLoading(true);
      
      try {
        const today = getTodayDate();
        
        // Fetch both in parallel
        const [weekData, appointmentsData] = await Promise.all([
          doctorApi.getWeekSchedule(today),
          doctorApi.getDayAppointments(today),
        ]);
        
        setWeekSummary(weekData);
        setAppointments(appointmentsData);
        
        // Cache today's appointments
        setAppointmentsCache({ [today]: appointmentsData });
        
        setWeekError(null);
        setAppointmentsError(null);
      } catch (error: any) {
        const errorMsg = error.message || 'Failed to load schedule';
        setWeekError(errorMsg);
        setAppointmentsError(errorMsg);
        Alert.alert('Error', errorMsg);
      } finally {
        setWeekLoading(false);
        setAppointmentsLoading(false);
      }
    };

    initialize();
  }, []);

  return {
    weekSummary,
    weekLoading,
    weekError,
    selectedDate,
    setSelectedDate: handleSetSelectedDate,
    appointments,
    appointmentsLoading,
    appointmentsError,
    refetch,
  };
}
