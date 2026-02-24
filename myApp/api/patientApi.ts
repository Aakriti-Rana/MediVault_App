import apiClient from './apiClient';
import { PatientDashboard } from '@/types/patient';
import * as SecureStore from 'expo-secure-store';

// Dummy data for demo mode
const DUMMY_DASHBOARD: PatientDashboard = {
  patientName: 'Patient',
  patientId: 'MV-2025-0001',
  nextAppointment: {
    id: 'appt-1',
    doctorName: 'Dr. Rohit Mehta',
    specialty: 'Cardiology',
    date: '2026-01-24',
    time: '10:30 AM',
    status: 'CONFIRMED',
    doctorInitials: 'DR',
  },
  medicines: [
    {
      id: 'med-1',
      name: 'Amoxicillin 500mg',
      dosage: '500mg',
      frequency: 'TDS',
      time: '8:00 AM',
      taken: false,
    },
    {
      id: 'med-2',
      name: 'Pantoprazole 40mg',
      dosage: '40mg',
      frequency: 'OD',
      time: '8:00 AM',
      taken: true,
    },
    {
      id: 'med-3',
      name: 'Vitamin D3 60k',
      dosage: '60000 IU',
      frequency: 'Weekly',
      time: '12:00 PM',
      taken: false,
    },
    {
      id: 'med-4',
      name: 'Calcium 500mg',
      dosage: '500mg',
      frequency: 'BD',
      time: '8:00 PM',
      taken: false,
    },
  ],
  totalMedicinesForToday: 4,
  medicinesTaken: 1,
};

export const patientApi = {
  /**
   * Get patient dashboard data
   */
  getDashboard: async (): Promise<PatientDashboard> => {
    try {
      // Check if demo mode
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Return dummy data for demo mode
        return DUMMY_DASHBOARD;
      }

      const response = await apiClient.get<PatientDashboard>('/patient/dashboard');
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load dashboard data. Please try again.');
    }
  },

  /**
   * Mark medicine as taken
   */
  markMedicineTaken: async (medicineId: string): Promise<void> => {
    try {
      // Check if demo mode
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Simulate API delay for demo mode
        await new Promise((resolve) => setTimeout(resolve, 500));
        return;
      }

      await apiClient.post(`/patient/medicines/${medicineId}/mark-taken`);
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to mark medicine as taken. Please try again.');
    }
  },
};
