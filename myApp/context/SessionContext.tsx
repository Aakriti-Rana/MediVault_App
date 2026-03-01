/**
 * SessionContext — Central mock state for DiagnosisSession architecture.
 *
 * TODO: Replace every MOCK_ constant and local state mutation
 *       with API calls from your backend once it is available.
 *       Each action is annotated with the expected endpoint.
 */
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import {
  DiagnosisSession,
  SessionStatus,
  MedicalReport,
  Prescription,
  LabOrder,
  VitalRecord,
  AIChatMessage,
  Medicine,
} from '@/types/session';

// Monotonic counter — prevents ID collisions when Date.now() resolves
// to the same millisecond across consecutive synchronous operations.
let _uid = 0;
const uid = () => `${Date.now()}-${++_uid}`;

// ============================================================
// MOCK DATA — remove entirely when backend is live
// These IDs are demo placeholders; replaced by real auth user.id at runtime.
// ============================================================
const DEMO_PATIENT_ID = 'pat-001';
const DEMO_DOCTOR_ID  = 'doc-001';

const MOCK_SESSIONS: DiagnosisSession[] = [
  {
    id: 'sess-001',
    patientId: DEMO_PATIENT_ID,
    patientName: 'Aarav Sharma',
    patientInitials: 'AS',
    patientAge: 34,
    patientGender: 'Male',
    patientBloodGroup: 'B+',
    patientMRN: 'MV-2025-0042',
    doctorId: DEMO_DOCTOR_ID,
    doctorName: 'Dr. Rohit Mehta',
    doctorInitials: 'RM',
    doctorSpecialty: 'Cardiology',
    status: 'ACTIVE',
    chiefComplaint: 'Persistent chest pain on exertion and mild shortness of breath for the past 2 weeks.',
    sessionType: 'URGENT',
    visitType: 'OPD',
    createdAt: '2026-02-21T09:00:00Z',
    updatedAt: '2026-02-28T14:22:00Z',
    reportIds: ['rep-001', 'rep-002'],
    prescriptionIds: ['rx-001'],
    labOrderIds: ['lab-001', 'lab-002'],
    vitalIds: ['vit-001'],
  },
  {
    id: 'sess-002',
    patientId: DEMO_PATIENT_ID,
    patientName: 'Aarav Sharma',
    patientInitials: 'AS',
    patientAge: 34,
    patientGender: 'Male',
    patientBloodGroup: 'B+',
    patientMRN: 'MV-2025-0042',
    doctorId: 'doc-002',
    doctorName: 'Dr. Priya Patel',
    doctorInitials: 'PP',
    doctorSpecialty: 'General Medicine',
    status: 'PRESCRIPTION_ISSUED',
    chiefComplaint: 'Fever (38.6°C), productive cough and generalised fatigue for 5 days.',
    sessionType: 'ROUTINE',
    visitType: 'OPD',
    createdAt: '2026-02-10T11:30:00Z',
    updatedAt: '2026-02-14T16:00:00Z',
    reportIds: ['rep-003'],
    prescriptionIds: ['rx-002'],
    labOrderIds: ['lab-003'],
    vitalIds: ['vit-002'],
  },
  {
    id: 'sess-003',
    patientId: DEMO_PATIENT_ID,
    patientName: 'Aarav Sharma',
    patientInitials: 'AS',
    patientAge: 34,
    patientGender: 'Male',
    patientBloodGroup: 'B+',
    patientMRN: 'MV-2025-0042',
    doctorId: 'doc-003',
    doctorName: 'Dr. Anil Kumar',
    doctorInitials: 'AK',
    doctorSpecialty: 'Orthopedics',
    status: 'CLOSED',
    chiefComplaint: 'Right ankle sprain following sports activity.',
    sessionType: 'ROUTINE',
    visitType: 'EMERGENCY',
    createdAt: '2026-01-15T17:00:00Z',
    updatedAt: '2026-01-22T10:00:00Z',
    reportIds: ['rep-004'],
    prescriptionIds: ['rx-003'],
    labOrderIds: [],
    vitalIds: ['vit-003'],
  },
  {
    id: 'sess-004',
    patientId: DEMO_PATIENT_ID,
    patientName: 'Aarav Sharma',
    patientInitials: 'AS',
    patientAge: 34,
    patientGender: 'Male',
    patientBloodGroup: 'B+',
    patientMRN: 'MV-2025-0042',
    doctorId: DEMO_DOCTOR_ID,
    doctorName: 'Dr. Rohit Mehta',
    doctorInitials: 'RM',
    doctorSpecialty: 'Cardiology',
    status: 'AWAITING_DOCTOR',
    chiefComplaint: 'Follow-up for cardiac evaluation. Patient reports improvement.',
    sessionType: 'ROUTINE',
    visitType: 'OPD',
    createdAt: '2026-03-01T08:00:00Z',
    updatedAt: '2026-03-01T08:00:00Z',
    reportIds: [],
    prescriptionIds: [],
    labOrderIds: [],
    vitalIds: [],
  },
];

// Reports pool
const MOCK_REPORTS: MedicalReport[] = [
  {
    id: 'rep-001',
    sessionId: 'sess-001',
    fileName: 'ECG_12Lead_Feb2026.pdf',
    fileType: 'pdf',
    fileSizeKB: 840,
    uploadedAt: '2026-02-22T10:15:00Z',
    uploadedBy: DEMO_PATIENT_ID,
    category: 'ECG',
  },
  {
    id: 'rep-002',
    sessionId: 'sess-001',
    fileName: 'CBC_Report_Feb2026.pdf',
    fileType: 'pdf',
    fileSizeKB: 420,
    uploadedAt: '2026-02-23T09:00:00Z',
    uploadedBy: DEMO_PATIENT_ID,
    category: 'BLOOD_TEST',
  },
  {
    id: 'rep-003',
    sessionId: 'sess-002',
    fileName: 'ChestXray_Feb2026.jpg',
    fileType: 'jpg',
    fileSizeKB: 1240,
    uploadedAt: '2026-02-11T14:00:00Z',
    uploadedBy: DEMO_PATIENT_ID,
    category: 'IMAGING',
  },
  {
    id: 'rep-004',
    sessionId: 'sess-003',
    fileName: 'AnkleXray_Jan2026.jpg',
    fileType: 'jpg',
    fileSizeKB: 980,
    uploadedAt: '2026-01-15T18:30:00Z',
    uploadedBy: DEMO_PATIENT_ID,
    category: 'IMAGING',
  },
];

// Prescriptions pool
const MOCK_PRESCRIPTIONS: Prescription[] = [
  {
    id: 'rx-001',
    sessionId: 'sess-001',
    issuedAt: '2026-02-25T15:00:00Z',
    date: '2026-02-25',
    doctorId: DEMO_DOCTOR_ID,
    doctorName: 'Dr. Rohit Mehta',
    medicines: [
      {
        id: 'm-001',
        name: 'Aspirin',
        dosage: '75 mg',
        frequency: 'Once daily',
        duration: '30 days',
        route: 'Oral',
        instructions: 'After food',
      },
      {
        id: 'm-002',
        name: 'Atorvastatin',
        dosage: '20 mg',
        frequency: 'Once at bedtime',
        duration: '30 days',
        route: 'Oral',
        instructions: 'Monitor LFTs after 6 weeks',
      },
    ],
    notes: 'Avoid strenuous physical activity. Follow up in 2 weeks.',
    followUpDate: '2026-03-10',
  },
  {
    id: 'rx-002',
    sessionId: 'sess-002',
    issuedAt: '2026-02-14T16:00:00Z',
    date: '2026-02-14',
    doctorId: 'doc-002',
    doctorName: 'Dr. Priya Patel',
    medicines: [
      {
        id: 'm-003',
        name: 'Paracetamol',
        dosage: '500 mg',
        frequency: 'Thrice daily',
        duration: '5 days',
        route: 'Oral',
        instructions: 'Every 8 hours – do not exceed 3g/day',
      },
      {
        id: 'm-004',
        name: 'Azithromycin',
        dosage: '500 mg',
        frequency: 'Once daily',
        duration: '3 days',
        route: 'Oral',
        instructions: 'Take on an empty stomach',
      },
    ],
    notes: 'Rest and adequate hydration recommended.',
  },
  {
    id: 'rx-003',
    sessionId: 'sess-003',
    issuedAt: '2026-01-16T11:00:00Z',
    date: '2026-01-16',
    doctorId: 'doc-003',
    doctorName: 'Dr. Anil Kumar',
    medicines: [
      {
        id: 'm-005',
        name: 'Ibuprofen',
        dosage: '400 mg',
        frequency: 'Twice daily',
        duration: '7 days',
        route: 'Oral',
        instructions: 'After food. Avoid if gastric issues.',
      },
    ],
    notes: 'RICE protocol. Compression bandage for 3 days.',
    followUpDate: '2026-01-22',
  },
];

// Lab orders pool
const MOCK_LAB_ORDERS: LabOrder[] = [
  {
    id: 'lab-001',
    sessionId: 'sess-001',
    testName: 'Lipid Profile',
    orderedAt: '2026-02-22T10:30:00Z',
    orderedDate: '2026-02-22',
    priority: 'URGENT',
    status: 'COMPLETED',
    isReviewed: true,
    result: {
      value: 'LDL: 148 mg/dL',
      unit: 'mg/dL',
      referenceRange: '< 100 mg/dL',
      interpretation: 'ABNORMAL',
    },
  },
  {
    id: 'lab-002',
    sessionId: 'sess-001',
    testName: 'Troponin I (High Sensitivity)',
    orderedAt: '2026-02-22T10:35:00Z',
    orderedDate: '2026-02-22',
    priority: 'STAT',
    status: 'COMPLETED',
    isReviewed: true,
    result: {
      value: '0.012',
      unit: 'ng/mL',
      referenceRange: '< 0.04 ng/mL',
      interpretation: 'NORMAL',
    },
  },
  {
    id: 'lab-003',
    sessionId: 'sess-002',
    testName: 'Complete Blood Count (CBC)',
    orderedAt: '2026-02-11T14:15:00Z',
    orderedDate: '2026-02-11',
    priority: 'ROUTINE',
    status: 'COMPLETED',
    isReviewed: true,
    result: {
      value: 'WBC: 11.2 × 10³/µL',
      unit: '× 10³/µL',
      referenceRange: '4.0 – 11.0 × 10³/µL',
      interpretation: 'ABNORMAL',
    },
  },
];

// Vitals pool
const MOCK_VITALS: VitalRecord[] = [
  {
    id: 'vit-001',
    sessionId: 'sess-001',
    recordedAt: '2026-02-21T09:15:00Z',
    temp: 37.0,
    pulse: 82,
    bpSystolic: 138,
    bpDiastolic: 88,
    spo2: 97,
    weight: 78,
  },
  {
    id: 'vit-002',
    sessionId: 'sess-002',
    recordedAt: '2026-02-10T11:45:00Z',
    temp: 38.6,
    pulse: 96,
    bpSystolic: 118,
    bpDiastolic: 76,
    spo2: 98,
    weight: 72,
  },
  {
    id: 'vit-003',
    sessionId: 'sess-003',
    recordedAt: '2026-01-15T17:10:00Z',
    temp: 36.8,
    pulse: 78,
    bpSystolic: 120,
    bpDiastolic: 80,
    spo2: 99,
    weight: 75,
  },
];

// AI chat seed messages (patient mode)
const MOCK_PATIENT_CHATS: Record<string, AIChatMessage[]> = {
  'sess-001': [
    {
      id: 'ai-p-001',
      sessionId: 'sess-001',
      role: 'assistant',
      content:
        'Hello! I can help you understand the medical information in this session. You can ask me to explain a test result, a medication, or a term from your reports. Please remember I provide educational information only — always follow your doctor\'s advice.',
      timestamp: '2026-02-22T10:00:00Z',
      mode: 'patient',
    },
  ],
};

// AI chat seed messages (doctor mode)
const MOCK_DOCTOR_CHATS: Record<string, AIChatMessage[]> = {
  'sess-001': [
    {
      id: 'ai-d-001',
      sessionId: 'sess-001',
      role: 'assistant',
      content:
        'Clinical summary ready. LDL at 148 mg/dL is elevated (target < 100). Troponin I is within normal range. ECG uploaded — no ST changes flagged in the report. Would you like a differential summary or trend analysis?',
      timestamp: '2026-02-22T10:20:00Z',
      mode: 'doctor',
    },
  ],
};

// ============================================================
// Mock AI response generator
// TODO: Replace with actual API call — POST /api/ai/chat
// ============================================================
const PATIENT_AI_RESPONSES = [
  'This test measures the level of low-density lipoprotein (LDL) cholesterol in your blood. High LDL is associated with increased risk of heart disease.\n\n⚠️ This explanation is for educational purposes only. Please discuss your specific results with your doctor.',
  'The medication your doctor has prescribed belongs to a class of drugs called statins. They work by reducing the amount of cholesterol produced by the liver.\n\n⚠️ Never adjust your dose without consulting your doctor first.',
  'An ECG (electrocardiogram) records the electrical activity of your heart. It helps doctors detect any irregularities in heart rhythm or evidence of previous heart events.\n\n⚠️ Only a qualified clinician can interpret ECG findings in your clinical context.',
  'A complete blood count (CBC) evaluates the cells in your blood. Elevated white blood cell counts may suggest an infection or inflammation.\n\n⚠️ This is general information. Your doctor will interpret the results in the context of your symptoms.',
];

const DOCTOR_AI_RESPONSES = [
  'Based on the uploaded reports: LDL elevated at 148 mg/dL (>100 target). Troponin within normal limits. ECG report notes no acute ischaemic changes. Differential considerations: stable angina, hypertensive heart disease, dyslipidaemia.\n\n⚠️ AI summary is a clinical aid only — does not constitute a diagnosis.',
  'Trend analysis: BP readings show stage 1 hypertension pattern over this session. Recommend 24-hour ABPM if not already ordered. Consider ASCVD risk scoring.\n\n⚠️ All clinical decisions remain the responsibility of the treating clinician.',
  'CBC shows mild leukocytosis (11.2 × 10³/µL). Combined with fever and productive cough, bacterial pneumonia remains in the differential. Consider procalcitonin if status worsens.\n\n⚠️ AI-generated clinical highlight — verify with complete history and examination.',
];

// ============================================================
// Context shape
// ============================================================
interface SessionContextType {
  // State
  sessions: DiagnosisSession[];
  reports: MedicalReport[];
  prescriptions: Prescription[];
  labOrders: LabOrder[];
  vitals: VitalRecord[];
  patientChats: Record<string, AIChatMessage[]>;
  doctorChats: Record<string, AIChatMessage[]>;
  isLoading: boolean;

  // Selectors
  getSession: (id: string) => DiagnosisSession | undefined;
  getSessionReports: (sessionId: string) => MedicalReport[];
  getSessionPrescriptions: (sessionId: string) => Prescription[];
  getSessionLabOrders: (sessionId: string) => LabOrder[];
  getSessionVitals: (sessionId: string) => VitalRecord[];
  getPatientSessions: (patientId: string) => DiagnosisSession[];
  getDoctorSessions: (doctorId: string) => DiagnosisSession[];

  // Patient actions
  // TODO: POST /api/sessions
  createSession: (chiefComplaint: string, sessionType: 'ROUTINE' | 'URGENT', patientId: string) => Promise<DiagnosisSession>;
  // TODO: POST /api/sessions/:id/reports
  uploadReport: (sessionId: string, fileName: string, fileType: MedicalReport['fileType'], fileSizeKB: number, category: MedicalReport['category'], uploadedBy: string) => Promise<MedicalReport>;
  // TODO: DELETE /api/reports/:id
  deleteReport: (reportId: string) => Promise<void>;
  // TODO: DELETE /api/sessions/:id
  removeSession: (sessionId: string) => Promise<void>;
  // TODO: POST /api/ai/patient-chat
  sendPatientAiMessage: (sessionId: string, message: string) => Promise<void>;

  // Doctor actions
  // TODO: POST /api/prescriptions
  createPrescription: (sessionId: string, medicines: Omit<Medicine, 'id'>[], doctorId: string, doctorName: string, notes?: string, followUpDate?: string) => Promise<Prescription>;
  // TODO: POST /api/lab-orders
  orderLab: (sessionId: string, testName: string, priority: LabOrder['priority']) => Promise<LabOrder>;
  // TODO: POST /api/vitals
  recordVitals: (sessionId: string, data: Omit<VitalRecord, 'id' | 'sessionId' | 'recordedAt'>) => Promise<VitalRecord>;
  // TODO: PATCH /api/sessions/:id/status
  updateSessionStatus: (sessionId: string, status: SessionStatus) => Promise<void>;
  // TODO: POST /api/ai/doctor-chat
  sendDoctorAiMessage: (sessionId: string, message: string) => Promise<void>;
  // TODO: PATCH /api/lab-orders/:id/reviewed
  markLabReviewed: (labOrderId: string) => Promise<void>;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

// ============================================================
// Provider
// ============================================================
export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const [sessions, setSessions] = useState<DiagnosisSession[]>(MOCK_SESSIONS);
  const [reports, setReports] = useState<MedicalReport[]>(MOCK_REPORTS);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(MOCK_PRESCRIPTIONS);
  const [labOrders, setLabOrders] = useState<LabOrder[]>(MOCK_LAB_ORDERS);
  const [vitals, setVitals] = useState<VitalRecord[]>(MOCK_VITALS);
  const [patientChats, setPatientChats] = useState<Record<string, AIChatMessage[]>>(MOCK_PATIENT_CHATS);
  const [doctorChats, setDoctorChats] = useState<Record<string, AIChatMessage[]>>(MOCK_DOCTOR_CHATS);
  const [isLoading] = useState(false);

  // ── Selectors ───────────────────────────────────────────────
  const getSession = useCallback(
    (id: string) => sessions.find((s) => s.id === id),
    [sessions]
  );

  const getSessionReports = useCallback(
    (sessionId: string) => reports.filter((r) => r.sessionId === sessionId),
    [reports]
  );

  const getSessionPrescriptions = useCallback(
    (sessionId: string) => prescriptions.filter((p) => p.sessionId === sessionId),
    [prescriptions]
  );

  const getSessionLabOrders = useCallback(
    (sessionId: string) => labOrders.filter((l) => l.sessionId === sessionId),
    [labOrders]
  );

  const getSessionVitals = useCallback(
    (sessionId: string) => vitals.filter((v) => v.sessionId === sessionId),
    [vitals]
  );

  const getPatientSessions = useCallback(
    (patientId: string) => sessions.filter((s) => s.patientId === patientId),
    [sessions]
  );

  const getDoctorSessions = useCallback(
    (doctorId: string) => sessions.filter((s) => s.doctorId === doctorId),
    [sessions]
  );

  // ── Patient actions ─────────────────────────────────────────
  const createSession = useCallback(
    async (chiefComplaint: string, sessionType: 'ROUTINE' | 'URGENT', patientId: string): Promise<DiagnosisSession> => {
      // TODO: replace with POST /api/sessions
      const newSession: DiagnosisSession = {
        id: `sess-${Date.now()}`,
        patientId,
        patientName: 'Aarav Sharma', // TODO: fetch from patient profile API
        patientInitials: 'AS',
        patientAge: 34,
        patientGender: 'Male',
        patientBloodGroup: 'B+',
        patientMRN: 'MV-2025-0042',
        doctorId: '',
        doctorName: 'Pending Assignment',
        doctorInitials: '—',
        doctorSpecialty: '—',
        status: 'CREATED',
        chiefComplaint,
        sessionType,
        visitType: 'OPD',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        reportIds: [],
        prescriptionIds: [],
        labOrderIds: [],
        vitalIds: [],
      };
      setSessions((prev) => [newSession, ...prev]);
      return newSession;
    },
    []
  );

  const uploadReport = useCallback(
    async (
      sessionId: string,
      fileName: string,
      fileType: MedicalReport['fileType'],
      fileSizeKB: number,
      category: MedicalReport['category'],
      uploadedBy: string
    ): Promise<MedicalReport> => {
      // TODO: replace with POST /api/sessions/:id/reports (multipart)
      const newReport: MedicalReport = {
        id: `rep-${Date.now()}`,
        sessionId,
        fileName,
        fileType,
        fileSizeKB,
        uploadedAt: new Date().toISOString(),
        uploadedBy,
        category,
      };
      setReports((prev) => [...prev, newReport]);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, reportIds: [...s.reportIds, newReport.id], updatedAt: new Date().toISOString() }
            : s
        )
      );
      return newReport;
    },
    []
  );

  const deleteReport = useCallback(async (reportId: string): Promise<void> => {
    // TODO: replace with DELETE /api/reports/:id
    const toDelete = reports.find((r) => r.id === reportId);
    if (!toDelete) return;
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    setSessions((prev) =>
      prev.map((s) =>
        s.id === toDelete.sessionId
          ? { ...s, reportIds: s.reportIds.filter((id) => id !== reportId), updatedAt: new Date().toISOString() }
          : s
      )
    );
  }, [reports]);

  const removeSession = useCallback(async (sessionId: string): Promise<void> => {
    // TODO: replace with DELETE /api/sessions/:id
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    // Also remove all related data
    setReports((prev) => prev.filter((r) => r.sessionId !== sessionId));
    setPrescriptions((prev) => prev.filter((p) => p.sessionId !== sessionId));
    setLabOrders((prev) => prev.filter((l) => l.sessionId !== sessionId));
    setVitals((prev) => prev.filter((v) => v.sessionId !== sessionId));
    setPatientChats((prev) => {
      const next = { ...prev };
      delete next[sessionId];
      return next;
    });
  }, []);

  const sendPatientAiMessage = useCallback(
    async (sessionId: string, message: string): Promise<void> => {
      // TODO: replace with POST /api/ai/patient-chat { sessionId, message }
      const userMsg: AIChatMessage = {
        id: `ai-p-${uid()}`,
        sessionId,
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
        mode: 'patient',
      };
      setPatientChats((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] ?? []), userMsg],
      }));
      // Simulate async response
      await new Promise((r) => setTimeout(r, 900));
      const responseText =
        PATIENT_AI_RESPONSES[Math.floor(Math.random() * PATIENT_AI_RESPONSES.length)];
      const assistantMsg: AIChatMessage = {
        id: `ai-p-${uid()}`,
        sessionId,
        role: 'assistant',
        content: responseText,
        timestamp: new Date().toISOString(),
        mode: 'patient',
      };
      setPatientChats((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] ?? []), assistantMsg],
      }));
    },
    []
  );

  // ── Doctor actions ──────────────────────────────────────────
  const createPrescription = useCallback(
    async (
      sessionId: string,
      medicinesInput: Omit<Medicine, 'id'>[],
      doctorId: string,
      doctorName: string,
      notes?: string,
      followUpDate?: string
    ): Promise<Prescription> => {
      // TODO: replace with POST /api/prescriptions
      const newRx: Prescription = {
        id: `rx-${Date.now()}`,
        sessionId,
        issuedAt: new Date().toISOString(),
        date: new Date().toISOString().split('T')[0],
        doctorId,
        doctorName,
        medicines: medicinesInput.map((m, i) => ({ ...m, id: `m-${Date.now()}-${i}` })),
        notes,
        followUpDate,
      };
      setPrescriptions((prev) => [...prev, newRx]);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                prescriptionIds: [...s.prescriptionIds, newRx.id],
                status: 'PRESCRIPTION_ISSUED' as SessionStatus,
                updatedAt: new Date().toISOString(),
              }
            : s
        )
      );
      return newRx;
    },
    []
  );

  const orderLab = useCallback(
    async (
      sessionId: string,
      testName: string,
      priority: LabOrder['priority']
    ): Promise<LabOrder> => {
      // TODO: replace with POST /api/lab-orders
      const newLab: LabOrder = {
        id: `lab-${Date.now()}`,
        sessionId,
        testName,
        orderedAt: new Date().toISOString(),
        orderedDate: new Date().toISOString().split('T')[0],
        priority,
        status: 'ORDERED',
        isReviewed: false,
      };
      setLabOrders((prev) => [...prev, newLab]);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, labOrderIds: [...s.labOrderIds, newLab.id], updatedAt: new Date().toISOString() }
            : s
        )
      );
      return newLab;
    },
    []
  );

  const recordVitals = useCallback(
    async (
      sessionId: string,
      data: Omit<VitalRecord, 'id' | 'sessionId' | 'recordedAt'>
    ): Promise<VitalRecord> => {
      // TODO: replace with POST /api/vitals
      const newVital: VitalRecord = {
        ...data,
        id: `vit-${Date.now()}`,
        sessionId,
        recordedAt: new Date().toISOString(),
      };
      setVitals((prev) => [...prev, newVital]);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, vitalIds: [...s.vitalIds, newVital.id], updatedAt: new Date().toISOString() }
            : s
        )
      );
      return newVital;
    },
    []
  );

  const updateSessionStatus = useCallback(
    async (sessionId: string, status: SessionStatus): Promise<void> => {
      // TODO: replace with PATCH /api/sessions/:id { status }
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, status, updatedAt: new Date().toISOString() }
            : s
        )
      );
    },
    []
  );

  const sendDoctorAiMessage = useCallback(
    async (sessionId: string, message: string): Promise<void> => {
      // TODO: replace with POST /api/ai/doctor-chat { sessionId, message }
      const userMsg: AIChatMessage = {
        id: `ai-d-${uid()}`,
        sessionId,
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
        mode: 'doctor',
      };
      setDoctorChats((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] ?? []), userMsg],
      }));
      await new Promise((r) => setTimeout(r, 1100));
      const responseText =
        DOCTOR_AI_RESPONSES[Math.floor(Math.random() * DOCTOR_AI_RESPONSES.length)];
      const assistantMsg: AIChatMessage = {
        id: `ai-d-${uid()}`,
        sessionId,
        role: 'assistant',
        content: responseText,
        timestamp: new Date().toISOString(),
        mode: 'doctor',
      };
      setDoctorChats((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] ?? []), assistantMsg],
      }));
    },
    []
  );

  const markLabReviewed = useCallback(
    async (labOrderId: string): Promise<void> => {
      // TODO: replace with PATCH /api/lab-orders/:id { isReviewed: true }
      setLabOrders((prev) =>
        prev.map((l) => (l.id === labOrderId ? { ...l, isReviewed: true } : l))
      );
    },
    []
  );

  const value: SessionContextType = {
    sessions,
    reports,
    prescriptions,
    labOrders,
    vitals,
    patientChats,
    doctorChats,
    isLoading,
    getSession,
    getSessionReports,
    getSessionPrescriptions,
    getSessionLabOrders,
    getSessionVitals,
    getPatientSessions,
    getDoctorSessions,
    createSession,
    uploadReport,
    deleteReport,
    removeSession,
    sendPatientAiMessage,
    createPrescription,
    orderLab,
    recordVitals,
    updateSessionStatus,
    sendDoctorAiMessage,
    markLabReviewed,
  };

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
};

// ============================================================
// Hook
// ============================================================
export const useSession = (): SessionContextType => {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
};
