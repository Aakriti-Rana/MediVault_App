import apiClient from './apiClient';
import {
  SessionDetail,
  Prescription,
  LabOrder,
  UploadedReport,
  ChatResponse
} from '@/types/session';
import * as SecureStore from 'expo-secure-store';

// Dummy data for demo mode
const DUMMY_SESSION_DETAIL: SessionDetail = {
  id: 'session-1',
  doctorName: 'Dr. Rohit Mehta',
  doctorInitials: 'DR',
  specialty: 'Cardiology',
  status: 'ACTIVE',
  chiefComplaint: 'Persistent chest pain and shortness of breath during physical activity',
};

const DUMMY_PRESCRIPTIONS: Prescription[] = [
  {
    id: 'rx-1',
    date: '2025-01-20',
    doctorName: 'Dr. Rohit Mehta',
    medicines: [
      {
        id: 'med-1',
        name: 'Amoxicillin 500mg',
        dosage: '500mg',
        frequency: 'TDS',
        duration: '7 days',
        route: 'Oral',
      },
      {
        id: 'med-2',
        name: 'Pantoprazole 40mg',
        dosage: '40mg',
        frequency: 'OD',
        duration: '14 days',
        route: 'Oral',
      },
    ],
  },
];

const DUMMY_LAB_ORDERS: LabOrder[] = [
  {
    id: 'lab-1',
    testName: 'Complete Blood Count',
    orderedDate: '2025-01-19',
    status: 'COMPLETED',
    result: {
      value: '14.2',
      unit: 'g/dL',
      referenceRange: '12-16 g/dL',
      interpretation: 'NORMAL',
    },
  },
  {
    id: 'lab-2',
    testName: 'Lipid Profile',
    orderedDate: '2025-01-21',
    status: 'SAMPLE_COLLECTED',
  },
  {
    id: 'lab-3',
    testName: 'Thyroid Panel',
    orderedDate: '2025-01-22',
    status: 'ORDERED',
  },
];

const DUMMY_REPORTS: UploadedReport[] = [
  {
    id: 'report-1',
    fileName: 'Blood_Test_Jan2025.pdf',
    fileType: 'pdf',
    fileSizeKB: 1200,
    uploadedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'report-2',
    fileName: 'Chest_Xray.jpg',
    fileType: 'jpg',
    fileSizeKB: 3400,
    uploadedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

export const sessionApi = {
  /**
   * Get session detail
   */
  getSessionDetail: async (sessionId: string): Promise<SessionDetail> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        return { ...DUMMY_SESSION_DETAIL, id: sessionId };
      }

      const response = await apiClient.get<SessionDetail>(`/patient/session/${sessionId}`);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load session details. Please try again.');
    }
  },

  /**
   * Get prescriptions for a session
   */
  getPrescriptions: async (sessionId: string): Promise<Prescription[]> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        return DUMMY_PRESCRIPTIONS;
      }

      const response = await apiClient.get<Prescription[]>(`/patient/session/${sessionId}/prescriptions`);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load prescriptions. Please try again.');
    }
  },

  /**
   * Get lab orders for a session
   */
  getLabOrders: async (sessionId: string): Promise<LabOrder[]> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        return DUMMY_LAB_ORDERS;
      }

      const response = await apiClient.get<LabOrder[]>(`/patient/session/${sessionId}/labs`);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load lab orders. Please try again.');
    }
  },

  /**
   * Get uploaded reports for a session
   */
  getReports: async (sessionId: string): Promise<UploadedReport[]> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        return DUMMY_REPORTS;
      }

      const response = await apiClient.get<UploadedReport[]>(`/patient/session/${sessionId}/reports`);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load reports. Please try again.');
    }
  },

  /**
   * Upload a report file
   */
  uploadReport: async (sessionId: string, file: any): Promise<UploadedReport> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Simulate upload success in demo mode
        const fileExtension = file.name.split('.').pop().toLowerCase();
        const newReport: UploadedReport = {
          id: `report-${Date.now()}`,
          fileName: file.name,
          fileType: fileExtension as 'pdf' | 'jpg' | 'png',
          fileSizeKB: Math.round((file.size || 1000000) / 1024),
          uploadedAt: new Date().toISOString(),
        };
        return newReport;
      }

      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post<UploadedReport>(
        `/patient/session/${sessionId}/reports`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to upload report. Please try again.');
    }
  },

  /**
   * Delete a report
   */
  deleteReport: async (sessionId: string, reportId: string): Promise<void> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Simulate successful deletion in demo mode
        return;
      }

      await apiClient.delete(`/patient/session/${sessionId}/reports/${reportId}`);
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to delete report. Please try again.');
    }
  },

  /**
   * Send chat message to AI assistant
   */
  sendChatMessage: async (sessionId: string, message: string): Promise<ChatResponse> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Simulate AI response in demo mode
        return {
          reply: `This is a demo response. In production, MediVault AI would provide detailed insights about your health session based on your question: "${message}"`,
        };
      }

      const response = await apiClient.post<ChatResponse>(
        `/patient/session/${sessionId}/chat`,
        { message, sessionId }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to send message. Please try again.');
    }
  },
};
