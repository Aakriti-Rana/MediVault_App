// ============================================================
// Core DiagnosisSession domain types
// TODO: Sync interfaces with backend API contracts when available
// ============================================================

export type SessionStatus =
  | 'CREATED'
  | 'ACTIVE'
  | 'AWAITING_DOCTOR'
  | 'PRESCRIPTION_ISSUED'
  | 'CLOSED';

export type SessionType = 'ROUTINE' | 'URGENT';
export type VisitType = 'OPD' | 'EMERGENCY';

/**
 * Central abstraction for a medical diagnosis journey.
 * One session = one patient + one doctor + one clinical episode.
 * All reports, prescriptions, lab orders and AI conversations
 * are scoped to a sessionId.
 */
export interface DiagnosisSession {
  id: string;
  patientId: string;
  patientName: string;
  patientInitials: string;
  patientAge: number;
  patientGender: string;
  patientBloodGroup: string;
  patientMRN: string;
  doctorId: string;
  doctorName: string;
  doctorInitials: string;
  doctorSpecialty: string;
  status: SessionStatus;
  chiefComplaint: string;
  sessionType: SessionType;
  visitType: VisitType;
  createdAt: string; // ISO date string
  updatedAt: string; // ISO date string
  /** IDs of entities belonging to this session */
  reportIds: string[];
  prescriptionIds: string[];
  labOrderIds: string[];
  vitalIds: string[];
}

// ── Legacy alias kept for backward compat ──────────────────
/** @deprecated Use DiagnosisSession */
export interface SessionDetail {
  id: string;
  doctorName: string;
  doctorInitials: string;
  specialty: string;
  status: 'ACTIVE' | 'DISCHARGED';
  chiefComplaint: string;
}

// ── Report ─────────────────────────────────────────────────
export type ReportCategory =
  | 'BLOOD_TEST'
  | 'IMAGING'
  | 'ECG'
  | 'PATHOLOGY'
  | 'OTHER';

export interface MedicalReport {
  id: string;
  sessionId: string;
  fileName: string;
  fileType: 'pdf' | 'jpg' | 'png' | 'dicom';
  fileSizeKB: number;
  uploadedAt: string;
  uploadedBy: string; // patientId
  category: ReportCategory;
}

/** @deprecated Use MedicalReport */
export interface UploadedReport {
  id: string;
  fileName: string;
  fileType: 'pdf' | 'jpg' | 'png';
  fileSizeKB: number;
  uploadedAt: string;
}

// ── Prescription ────────────────────────────────────────────
export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  instructions?: string;
}

export interface Prescription {
  id: string;
  sessionId: string;
  issuedAt: string;
  doctorName: string;
  doctorId: string;
  medicines: Medicine[];
  notes?: string;
  followUpDate?: string;
  /** @deprecated use issuedAt */
  date?: string;
}

// ── Lab ────────────────────────────────────────────────────
export type LabPriority = 'ROUTINE' | 'URGENT' | 'STAT';
export type LabStatus = 'ORDERED' | 'SAMPLE_COLLECTED' | 'PROCESSING' | 'COMPLETED';

export interface LabResult {
  value: string;
  unit: string;
  referenceRange: string;
  interpretation: 'NORMAL' | 'ABNORMAL' | 'CRITICAL';
}

export interface LabOrder {
  id: string;
  sessionId: string;
  testName: string;
  orderedAt: string;
  /** @deprecated use orderedAt */
  orderedDate?: string;
  priority: LabPriority;
  status: LabStatus;
  isReviewed: boolean;
  result?: LabResult;
}

// ── Vitals ──────────────────────────────────────────────────
export interface VitalRecord {
  id: string;
  sessionId: string;
  recordedAt: string;
  temp?: number;       // °C
  pulse?: number;      // bpm
  bpSystolic?: number; // mmHg
  bpDiastolic?: number;// mmHg
  spo2?: number;       // %
  weight?: number;     // kg
  height?: number;     // cm
}

// ── AI Chat ─────────────────────────────────────────────────
export type AIChatMode = 'patient' | 'doctor';

export interface AIChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode: AIChatMode;
}

/** @deprecated Use AIChatMessage */
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatResponse {
  reply: string;
}

// ── Status UI config ────────────────────────────────────────
export interface SessionStatusConfig {
  label: string;
  bgColor: string;
  textColor: string;
  icon: string;
}

export const SESSION_STATUS_CONFIG: Record<SessionStatus, SessionStatusConfig> = {
  CREATED: {
    label: 'Created',
    bgColor: '#E0F2FE',   // light blue soft — informational
    textColor: '#0369A1', // light blue text
    icon: 'add-circle-outline',
  },
  ACTIVE: {
    label: 'Active',
    bgColor: '#EFF6FF',   // primary blue soft
    textColor: '#1B4F8A', // primary blue
    icon: 'pulse-outline',
  },
  AWAITING_DOCTOR: {
    label: 'Awaiting Doctor',
    bgColor: '#E0F2FE',   // light blue — pending/waiting
    textColor: '#0369A1',
    icon: 'time-outline',
  },
  PRESCRIPTION_ISSUED: {
    label: 'Prescription Issued',
    bgColor: '#F3E8FF',   // violet soft — completed state distinct from active
    textColor: '#7C3AED', // violet-700
    icon: 'checkmark-circle-outline',
  },
  CLOSED: {
    label: 'Closed',
    bgColor: '#F1F5F9',   // neutral gray — inactive
    textColor: '#475569',
    icon: 'lock-closed-outline',
  },
};
