export interface SessionDetail {
  id: string;
  doctorName: string;
  doctorInitials: string;
  specialty: string;
  status: "ACTIVE" | "DISCHARGED";
  chiefComplaint: string;
}

export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
}

export interface Prescription {
  id: string;
  date: string;
  doctorName: string;
  medicines: Medicine[];
}

export interface LabOrder {
  id: string;
  testName: string;
  orderedDate: string;
  status: "COMPLETED" | "SAMPLE_COLLECTED" | "ORDERED";
  result?: {
    value: string;
    unit: string;
    referenceRange: string;
    interpretation: "NORMAL" | "ABNORMAL";
  };
}

export interface UploadedReport {
  id: string;
  fileName: string;
  fileType: "pdf" | "jpg" | "png";
  fileSizeKB: number;
  uploadedAt: string; // ISO date string
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface ChatResponse {
  reply: string;
}
