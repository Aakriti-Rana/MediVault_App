import apiClient from './apiClient';
import {
  DoctorDashboard,
  PatientsResponse,
  Patient,
  PatientSessionHeader,
  Prescription,
  LabOrder,
  VitalRecord,
  ChatMessage,
  NewPrescriptionData,
  OrderLabsData,
  RecordVitalsData,
  DayScheduleSummary,
  ScheduleAppointment,
  DoctorProfile,
  UpdateDoctorProfilePayload,
} from '@/types/doctor';
import { getToken } from './tokenStorage';

// Demo data for demo mode
const DUMMY_DASHBOARD: DoctorDashboard = {
  doctorName: 'Dr. Rohit Mehta',
  specialty: 'Cardiology',
  stats: {
    todaysPatients: 8,
    thisMonth: 142,
    pendingReviews: 3,
    appointments: 12,
  },
  todaysAppointments: [
    {
      id: 'appt-1',
      patientName: 'Priya Sharma',
      time: '09:00 AM',
      reason: 'Chest pain follow-up',
      status: 'CONFIRMED',
      sessionId: 'session-1',
    },
    {
      id: 'appt-2',
      patientName: 'Amit Singh',
      time: '09:30 AM',
      reason: 'Routine checkup',
      status: 'CONFIRMED',
      sessionId: 'session-2',
    },
    {
      id: 'appt-3',
      patientName: 'Meera Joshi',
      time: '10:00 AM',
      reason: 'ECG review',
      status: 'PENDING',
      sessionId: 'session-3',
    },
  ],
  unreadNotifications: 0,
};

// Demo patients data
const DUMMY_PATIENTS: Patient[] = [
  {
    id: 'patient-1',
    name: 'Priya Sharma',
    initials: 'PS',
    mrn: 'MV-2025-0001',
    status: 'ACTIVE',
    isPinned: true,
    lastVisit: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
    latestSessionId: 'session-1',
  },
  {
    id: 'patient-2',
    name: 'Amit Singh',
    initials: 'AS',
    mrn: 'MV-2025-0015',
    status: 'ACTIVE',
    isPinned: true,
    lastVisit: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 1 week ago
    latestSessionId: 'session-2',
  },
  {
    id: 'patient-3',
    name: 'Meera Joshi',
    initials: 'MJ',
    mrn: 'MV-2025-0028',
    status: 'DISCHARGED',
    isPinned: false,
    lastVisit: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    latestSessionId: 'session-3',
  },
  {
    id: 'patient-4',
    name: 'Ravi Kumar',
    initials: 'RK',
    mrn: 'MV-2025-0042',
    status: 'DISCHARGED',
    isPinned: false,
    lastVisit: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(), // 2 weeks ago
    latestSessionId: 'session-4',
  },
  {
    id: 'patient-5',
    name: 'Sunita Devi',
    initials: 'SD',
    mrn: 'MV-2025-0056',
    status: 'DISCHARGED',
    isPinned: false,
    lastVisit: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 1 month ago
    latestSessionId: 'session-5',
  },
];

// Demo patient session data
const DUMMY_PATIENT_HEADERS: Record<string, PatientSessionHeader> = {
  'patient-1': {
    patientId: 'patient-1',
    name: 'Priya Sharma',
    initials: 'PS',
    mrn: 'MV-2025-0001',
    age: 32,
    gender: 'Female',
    bloodGroup: 'B+',
    status: 'ACTIVE',
  },
  'patient-2': {
    patientId: 'patient-2',
    name: 'Amit Singh',
    initials: 'AS',
    mrn: 'MV-2025-0015',
    age: 45,
    gender: 'Male',
    bloodGroup: 'A+',
    status: 'ACTIVE',
  },
};

const DUMMY_PRESCRIPTIONS: Record<string, Prescription[]> = {
  'patient-1': [
    {
      id: 'rx-1',
      date: '2025-01-20',
      doctorName: 'Dr. Rohit Mehta',
      pdfUrl: 'https://example.com/prescriptions/rx-1.pdf',
      medicines: [
        {
          id: 'med-1',
          name: 'Amoxicillin 500mg',
          dose: '500mg',
          frequency: 'TDS',
          duration: '7 days',
          route: 'Oral',
        },
        {
          id: 'med-2',
          name: 'Pantoprazole 40mg',
          dose: '40mg',
          frequency: 'OD',
          duration: '14 days',
          route: 'Oral',
        },
      ],
    },
  ],
};

const DUMMY_LABS: Record<string, LabOrder[]> = {
  'patient-1': [
    {
      id: 'lab-1',
      testName: 'Complete Blood Count',
      orderedDate: '2025-01-19',
      status: 'COMPLETED',
      isReviewed: false,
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
      isReviewed: false,
    },
    {
      id: 'lab-3',
      testName: 'Thyroid Panel',
      orderedDate: '2025-01-22',
      status: 'ORDERED',
      isReviewed: false,
    },
  ],
};

const DUMMY_VITALS: Record<string, VitalRecord[]> = {
  'patient-1': [
    {
      id: 'vital-1',
      date: '2025-01-20',
      temp: 98.6,
      pulse: 78,
      bpSystolic: 120,
      bpDiastolic: 80,
      spo2: 98,
      weight: 65,
    },
    {
      id: 'vital-2',
      date: '2025-01-21',
      temp: 99.1,
      pulse: 82,
      bpSystolic: 125,
      bpDiastolic: 82,
      spo2: 97,
      weight: 65,
    },
    {
      id: 'vital-3',
      date: '2025-01-22',
      temp: 98.4,
      pulse: 76,
      bpSystolic: 118,
      bpDiastolic: 78,
      spo2: 98,
      weight: 65,
    },
  ],
};

// Demo schedule data
const DUMMY_WEEK_SCHEDULE: DayScheduleSummary[] = [
  { date: '2026-02-23', dayName: 'Mon', dateNumber: 23, appointmentCount: 5 },
  { date: '2026-02-24', dayName: 'Tue', dateNumber: 24, appointmentCount: 2 },
  { date: '2026-02-25', dayName: 'Wed', dateNumber: 25, appointmentCount: 3 },
  { date: '2026-02-26', dayName: 'Thu', dateNumber: 26, appointmentCount: 0 },
  { date: '2026-02-27', dayName: 'Fri', dateNumber: 27, appointmentCount: 1 },
  { date: '2026-02-28', dayName: 'Sat', dateNumber: 28, appointmentCount: 0 },
  { date: '2026-03-01', dayName: 'Sun', dateNumber: 1, appointmentCount: 0 },
];

const DUMMY_SCHEDULE: Record<string, ScheduleAppointment[]> = {
  '2026-02-23': [
    {
      id: 'apt-mon-1',
      patientId: 'patient-1',
      patientName: 'Priya Sharma',
      patientInitials: 'PS',
      time: '08:30',
      reason: 'Routine checkup',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-mon-2',
      patientId: 'patient-2',
      patientName: 'Amit Singh',
      patientInitials: 'AS',
      time: '09:30',
      reason: 'Follow-up consultation',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-mon-3',
      patientId: 'patient-3',
      patientName: 'Meera Joshi',
      patientInitials: 'MJ',
      time: '11:00',
      reason: 'Lab results review',
      status: 'COMPLETED',
    },
    {
      id: 'apt-mon-4',
      patientId: 'patient-6',
      patientName: 'Anjali Verma',
      patientInitials: 'AV',
      time: '14:00',
      reason: 'New patient consultation',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-mon-5',
      patientId: 'patient-7',
      patientName: 'Deepak Rao',
      patientInitials: 'DR',
      time: '15:30',
      reason: 'Medication adjustment',
      status: 'PENDING',
    },
  ],
  '2026-02-24': [
    {
      id: 'apt-tue-1',
      patientId: 'patient-4',
      patientName: 'Ravi Kumar',
      patientInitials: 'RK',
      time: '10:00',
      reason: 'Annual physical',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-tue-2',
      patientId: 'patient-5',
      patientName: 'Sunita Devi',
      patientInitials: 'SD',
      time: '13:00',
      reason: 'Chronic pain management',
      status: 'CONFIRMED',
    },
  ],
  '2026-02-25': [
    {
      id: 'apt-wed-1',
      patientId: 'patient-8',
      patientName: 'Vikram Desai',
      patientInitials: 'VD',
      time: '09:30',
      reason: 'Joint pain',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-wed-2',
      patientId: 'patient-9',
      patientName: 'Kavita Nair',
      patientInitials: 'KN',
      time: '11:00',
      reason: 'General checkup',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-wed-3',
      patientId: 'patient-10',
      patientName: 'Rohit Gupta',
      patientInitials: 'RG',
      time: '14:00',
      reason: 'Post-surgery review',
      status: 'PENDING',
    },
  ],
  '2026-02-27': [
    {
      id: 'apt-fri-1',
      patientId: 'patient-1',
      patientName: 'Priya Sharma',
      patientInitials: 'PS',
      time: '10:30',
      reason: 'Follow-up visit',
      status: 'CONFIRMED',
    },
  ],
  // Current week (Mar 1–7, 2026)
  '2026-03-01': [
    {
      id: 'apt-sun-1',
      patientId: 'patient-2',
      patientName: 'Amit Singh',
      patientInitials: 'AS',
      time: '10:00',
      reason: 'Post-discharge review',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-sun-2',
      patientId: 'patient-3',
      patientName: 'Meera Joshi',
      patientInitials: 'MJ',
      time: '11:30',
      reason: 'Medication adjustment',
      status: 'PENDING',
    },
  ],
  '2026-03-02': [
    {
      id: 'apt-mon2-1',
      patientId: 'patient-4',
      patientName: 'Ravi Kumar',
      patientInitials: 'RK',
      time: '09:00',
      reason: 'Chest pain follow-up',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-mon2-2',
      patientId: 'patient-5',
      patientName: 'Sunita Devi',
      patientInitials: 'SD',
      time: '10:30',
      reason: 'Routine checkup',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-mon2-3',
      patientId: 'patient-6',
      patientName: 'Anjali Verma',
      patientInitials: 'AV',
      time: '14:00',
      reason: 'Lab results review',
      status: 'CONFIRMED',
    },
  ],
  '2026-03-03': [
    {
      id: 'apt-tue2-1',
      patientId: 'patient-7',
      patientName: 'Deepak Rao',
      patientInitials: 'DR',
      time: '08:30',
      reason: 'Annual physical',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-tue2-2',
      patientId: 'patient-1',
      patientName: 'Priya Sharma',
      patientInitials: 'PS',
      time: '11:00',
      reason: 'ECG review',
      status: 'PENDING',
    },
  ],
  '2026-03-04': [
    {
      id: 'apt-wed2-1',
      patientId: 'patient-8',
      patientName: 'Vikram Desai',
      patientInitials: 'VD',
      time: '09:30',
      reason: 'Joint pain consultation',
      status: 'CONFIRMED',
    },
  ],
  '2026-03-05': [],
  '2026-03-06': [
    {
      id: 'apt-fri2-1',
      patientId: 'patient-9',
      patientName: 'Kavita Nair',
      patientInitials: 'KN',
      time: '10:00',
      reason: 'General checkup',
      status: 'CONFIRMED',
    },
    {
      id: 'apt-fri2-2',
      patientId: 'patient-10',
      patientName: 'Rohit Gupta',
      patientInitials: 'RG',
      time: '13:00',
      reason: 'Post-surgery review',
      status: 'CONFIRMED',
    },
  ],
  '2026-03-07': [
    {
      id: 'apt-sat2-1',
      patientId: 'patient-2',
      patientName: 'Amit Singh',
      patientInitials: 'AS',
      time: '09:00',
      reason: 'Blood pressure check',
      status: 'CONFIRMED',
    },
  ],
};

// Demo doctor profile data
const DUMMY_DOCTOR_PROFILE: DoctorProfile = {
  id: 'doctor-1',
  firstName: 'Rohit',
  lastName: 'Mehta',
  staffId: '201',
  specialty: 'Cardiology',
  email: 'rohit.mehta@medivault.com',
  phone: '9876543210',
  dateOfBirth: '1985-06-12',
  gender: 'Male',
  bloodGroup: 'O+',
  qualification: 'MBBS, MD (Cardiology)',
  licenseNo: 'MCI-2018-4521',
  department: 'Cardiology',
  joinedDate: '2018-03-15',
  address: '14, Sector 5, Vashi, Navi Mumbai',
  state: 'Maharashtra',
  country: 'India',
  emergencyContactName: 'Priya Mehta (Spouse)',
  emergencyContactPhone: '9123456780',
};

export const doctorApi = {
  /**
   * Get doctor dashboard data
   */
  getDashboard: async (): Promise<DoctorDashboard> => {
    try {
      // Check if demo mode
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Return dummy data for demo mode
        return DUMMY_DASHBOARD;
      }

      const response = await apiClient.get<DoctorDashboard>('/doctor/dashboard');
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load dashboard data. Please try again.');
    }
  },

  /**
   * Get all patients
   */
  getPatients: async (): Promise<PatientsResponse> => {
    try {
      // Check if demo mode
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Return dummy data for demo mode
        return { patients: DUMMY_PATIENTS };
      }

      const response = await apiClient.get<PatientsResponse>('/doctor/patients');
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load patients. Please try again.');
    }
  },

  /**
   * Toggle patient pin status
   */
  togglePatientPin: async (patientId: string): Promise<{ isPinned: boolean }> => {
    try {
      // Check if demo mode
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Find patient and toggle
        const patient = DUMMY_PATIENTS.find(p => p.id === patientId);
        if (patient) {
          patient.isPinned = !patient.isPinned;
          return { isPinned: patient.isPinned };
        }
        throw new Error('Patient not found');
      }

      const response = await apiClient.patch<{ isPinned: boolean }>(
        `/doctor/patients/${patientId}/pin`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Could not update pin. Please try again.');
    }
  },

  /**
   * Get patient session header
   */
  getPatientHeader: async (patientId: string): Promise<PatientSessionHeader> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 200));
        const header = DUMMY_PATIENT_HEADERS[patientId];
        if (!header) {
          throw new Error('Patient not found');
        }
        return header;
      }

      const response = await apiClient.get<PatientSessionHeader>(
        `/doctor/patients/${patientId}`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load patient data. Please try again.');
    }
  },

  /**
   * Get patient prescriptions
   */
  getPrescriptions: async (patientId: string): Promise<Prescription[]> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 300));
        return DUMMY_PRESCRIPTIONS[patientId] || [];
      }

      const response = await apiClient.get<Prescription[]>(
        `/doctor/patients/${patientId}/prescriptions`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load prescriptions. Please try again.');
    }
  },

  /**
   * Add new prescription
   */
  addPrescription: async (
    patientId: string,
    data: NewPrescriptionData
  ): Promise<Prescription> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const newPrescription: Prescription = {
          id: `rx-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          doctorName: 'Dr. Rohit Mehta',
          pdfUrl: 'https://example.com/prescriptions/demo.pdf',
          medicines: data.medicines.map((med, idx) => ({
            id: `med-${Date.now()}-${idx}`,
            ...med,
          })),
        };
        if (!DUMMY_PRESCRIPTIONS[patientId]) {
          DUMMY_PRESCRIPTIONS[patientId] = [];
        }
        DUMMY_PRESCRIPTIONS[patientId].unshift(newPrescription);
        return newPrescription;
      }

      const response = await apiClient.post<Prescription>(
        `/doctor/patients/${patientId}/prescriptions`,
        data
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to save prescription. Please try again.');
    }
  },

  /**
   * Get patient lab orders
   */
  getLabs: async (patientId: string): Promise<LabOrder[]> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 300));
        return DUMMY_LABS[patientId] || [];
      }

      const response = await apiClient.get<LabOrder[]>(
        `/doctor/patients/${patientId}/labs`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load lab orders. Please try again.');
    }
  },

  /**
   * Order lab tests
   */
  orderLabs: async (
    patientId: string,
    data: OrderLabsData
  ): Promise<LabOrder[]> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const newOrders: LabOrder[] = data.tests.map((test, idx) => ({
          id: `lab-${Date.now()}-${idx}`,
          testName: test,
          orderedDate: new Date().toISOString().split('T')[0],
          status: 'ORDERED',
          isReviewed: false,
        }));
        if (!DUMMY_LABS[patientId]) {
          DUMMY_LABS[patientId] = [];
        }
        DUMMY_LABS[patientId].unshift(...newOrders);
        return newOrders;
      }

      const response = await apiClient.post<LabOrder[]>(
        `/doctor/patients/${patientId}/labs`,
        data
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to order lab tests. Please try again.');
    }
  },

  /**
   * Mark lab as reviewed
   */
  markLabReviewed: async (
    patientId: string,
    labId: string
  ): Promise<{ reviewed: boolean }> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 300));
        const labs = DUMMY_LABS[patientId] || [];
        const lab = labs.find(l => l.id === labId);
        if (lab) {
          lab.isReviewed = true;
        }
        return { reviewed: true };
      }

      const response = await apiClient.patch<{ reviewed: boolean }>(
        `/doctor/patients/${patientId}/labs/${labId}/reviewed`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to mark as reviewed. Please try again.');
    }
  },

  /**
   * Get patient vitals
   */
  getVitals: async (patientId: string): Promise<VitalRecord[]> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 300));
        return DUMMY_VITALS[patientId] || [];
      }

      const response = await apiClient.get<VitalRecord[]>(
        `/doctor/patients/${patientId}/vitals`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load vitals. Please try again.');
    }
  },

  /**
   * Record vitals
   */
  recordVitals: async (
    patientId: string,
    data: RecordVitalsData
  ): Promise<VitalRecord> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const newVital: VitalRecord = {
          id: `vital-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          ...data,
        };
        if (!DUMMY_VITALS[patientId]) {
          DUMMY_VITALS[patientId] = [];
        }
        DUMMY_VITALS[patientId].unshift(newVital);
        return newVital;
      }

      const response = await apiClient.post<VitalRecord>(
        `/doctor/patients/${patientId}/vitals`,
        data
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to record vitals. Please try again.');
    }
  },

  /**
   * Send AI chat message
   */
  sendAIMessage: async (
    patientId: string,
    message: string
  ): Promise<{ reply: string }> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        // Generate a simple demo response
        const responses = [
          'Based on the patient\'s current medications, there are no significant drug interactions to be concerned about.',
          'The vital signs appear stable. Blood pressure is within normal range for this patient\'s age group.',
          'For differential diagnosis, consider ordering additional tests such as Complete Blood Count and Metabolic Panel.',
          'According to current treatment guidelines, the prescribed dosage is appropriate for this condition.',
          'I recommend monitoring the patient\'s response to medication over the next 48 hours.',
        ];
        const reply = responses[Math.floor(Math.random() * responses.length)];
        return { reply };
      }

      const response = await apiClient.post<{ reply: string }>(
        `/doctor/patients/${patientId}/ai-chat`,
        { message, patientId }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to get AI response. Please try again.');
    }
  },

  /**
   * Get week schedule summary (7 days)
   */
  getWeekSchedule: async (startDate: string): Promise<DayScheduleSummary[]> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 300));
        // Generate dynamic week schedule based on startDate
        const start = new Date(startDate);
        const weekSchedule: DayScheduleSummary[] = [];
        
        for (let i = 0; i < 7; i++) {
          const currentDate = new Date(start);
          currentDate.setDate(start.getDate() + i);
          const dateStr = currentDate.toISOString().split('T')[0];
          const dayName = currentDate.toLocaleDateString('en-US', { weekday: 'short' });
          const dateNumber = currentDate.getDate();
          
          // Check if we have appointments for this date in our dummy data
          const appointments = DUMMY_SCHEDULE[dateStr] || [];
          
          weekSchedule.push({
            date: dateStr,
            dayName,
            dateNumber,
            appointmentCount: appointments.length,
          });
        }
        
        return weekSchedule;
      }

      const response = await apiClient.get<DayScheduleSummary[]>(
        `/doctor/schedule/week?startDate=${startDate}`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load schedule. Please try again.');
    }
  },

  /**
   * Get appointments for a specific date
   */
  getDayAppointments: async (date: string): Promise<ScheduleAppointment[]> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 400));
        return DUMMY_SCHEDULE[date] || [];
      }

      const response = await apiClient.get<ScheduleAppointment[]>(
        `/doctor/schedule?date=${date}`
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load appointments. Please try again.');
    }
  },

  /**
   * Get doctor profile
   */
  getDoctorProfile: async (): Promise<DoctorProfile> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 500));
        return DUMMY_DOCTOR_PROFILE;
      }

      const response = await apiClient.get<DoctorProfile>('/doctor/profile');
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load profile. Please try again.');
    }
  },

  /**
   * Update doctor profile
   */
  updateDoctorProfile: async (payload: UpdateDoctorProfilePayload): Promise<DoctorProfile> => {
    try {
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');
      
      if (isDemoMode) {
        await new Promise(resolve => setTimeout(resolve, 800));
        // In demo mode, merge the payload with the dummy profile
        const updatedProfile: DoctorProfile = { ...DUMMY_DOCTOR_PROFILE, ...payload } as DoctorProfile;
        return updatedProfile;
      }

      const response = await apiClient.patch<DoctorProfile>('/doctor/profile', payload);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to update profile. Please try again.');
    }
  },
};
