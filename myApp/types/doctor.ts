export interface DoctorDashboard {
  doctorName: string;
  specialty: string;
  stats: DashboardStats;
  todaysAppointments: Appointment[];
  unreadNotifications: number;
}

export interface DashboardStats {
  todaysPatients: number;
  thisMonth: number;
  pendingReviews: number;
  appointments: number;
}

export interface Appointment {
  id: string;
  patientName: string;
  patientInitials?: string;
  time: string;
  reason: string;
  status: 'CONFIRMED' | 'PENDING' | 'CANCELLED' | 'COMPLETED';
  sessionId?: string;
}

export type AppointmentStatus = 'CONFIRMED' | 'PENDING' | 'CANCELLED' | 'COMPLETED';

export interface Patient {
  id: string;
  name: string;
  initials: string;
  mrn: string;
  status: 'ACTIVE' | 'DISCHARGED';
  isPinned: boolean;
  lastVisit: string;
  latestSessionId: string;
  latestAppointmentId: string;
}

export interface PatientsResponse {
  patients: Patient[];
}

export type PatientStatus = 'ACTIVE' | 'DISCHARGED';

// Patient Session Types
export interface PatientSessionHeader {
  patientId: string;
  name: string;
  initials: string;
  mrn: string;
  age: number;
  gender: string;
  bloodGroup: string;
  status: 'ACTIVE' | 'DISCHARGED';
}

export interface Medicine {
  id: string;
  name: string;
  dose: string;
  frequency: string;
  duration: string;
  route: string;
}

export interface Prescription {
  id: string;
  date: string;
  doctorName: string;
  pdfUrl: string;
  medicines: Medicine[];
}

export interface LabResult {
  value: string;
  unit: string;
  referenceRange: string;
  interpretation: 'NORMAL' | 'ABNORMAL';
}

export interface LabOrder {
  id: string;
  testName: string;
  orderedDate: string;
  status: 'COMPLETED' | 'SAMPLE_COLLECTED' | 'ORDERED';
  isReviewed: boolean;
  result?: LabResult;
}

export interface VitalRecord {
  id: string;
  date: string;
  temp?: number;
  pulse?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
  spo2?: number;
  weight?: number;
}

export interface ChatMessage {
  id: string;
  role: 'doctor' | 'assistant';
  content: string;
  timestamp: string;
}

export interface NewPrescriptionData {
  medicines: {
    name: string;
    dose: string;
    frequency: string;
    duration: string;
    route: string;
  }[];
}

export interface OrderLabsData {
  tests: string[];
  priority: 'ROUTINE' | 'URGENT' | 'STAT';
}

export interface RecordVitalsData {
  temp?: number;
  pulse?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
  spo2?: number;
  weight?: number;
}

// Schedule Types
export interface DayScheduleSummary {
  date: string;          // ISO date string e.g. "2026-02-25"
  dayName: string;       // e.g. "Wed"
  dateNumber: number;    // e.g. 25
  appointmentCount: number;
}

export interface ScheduleAppointment {
  id: string;
  patientId: string;
  patientName: string;
  patientInitials: string;
  time: string;          // e.g. "09:30"
  reason: string;        // e.g. "Joint pain"
  status: 'CONFIRMED' | 'PENDING' | 'CANCELLED' | 'COMPLETED';
}

// Doctor Profile Types
export interface DoctorProfile {
  id: string;
  firstName: string;
  lastName: string;
  staffId: string;          // e.g. "201"
  specialty: string;
  email: string;
  phone: string;
  dateOfBirth: string;      // ISO date
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  qualification: string;    // e.g. "MBBS, MD (Cardiology)"
  licenseNo: string;        // e.g. "MCI-2018-4521"
  department: string;
  joinedDate: string;       // ISO date
  address: string;
  state: string;
  country: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface UpdateDoctorProfilePayload {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  phone?: string;
  email?: string;
  qualification?: string;
  licenseNo?: string;
  department?: string;
  joinedDate?: string;
  address?: string;
  state?: string;
  country?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}
