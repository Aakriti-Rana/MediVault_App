/**
 * SessionContext — Real API-backed state for DiagnosisSession architecture.
 *
 * Backend: encounters + prescriptions + vitals + lab-orders
 * AI Chat: local mock (excluded from backend scope)
 * Reports: local-only (no backend upload endpoint)
 */
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  ReactNode,
} from 'react';
import apiClient from '@/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import {
  DiagnosisSession,
  SessionStatus,
  MedicalReport,
  Prescription,
  LabOrder,
  LabResult,
  VitalRecord,
  AIChatMessage,
  Medicine,
} from '@/types/session';

// ── Helpers ───────────────────────────────────────────────────
/** Unwrap the backend envelope `{ success, data }` */
function unwrap<T>(res: any): T {
  const body = res.data;
  return body?.data !== undefined ? body.data : body;
}

let _uid = 0;
const uid = () => `${Date.now()}-${++_uid}`;

// ── Mock AI responses (AI chat excluded from scope) ──────────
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

// ── Mappers: backend → frontend ──────────────────────────────
function calcAge(dob: string | undefined): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return 0;
  return Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

function mkInitials(name: string): string {
  return name.split(' ').filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function mapEncounterToSession(enc: any): DiagnosisSession {
  const patient =
    enc.patient_id && typeof enc.patient_id === 'object' ? enc.patient_id : {};
  const doctor =
    enc.primary_doctor_id && typeof enc.primary_doctor_id === 'object'
      ? enc.primary_doctor_id
      : {};
  const dept =
    enc.department_id && typeof enc.department_id === 'object'
      ? enc.department_id
      : {};

  const patientName =
    [patient.first_name, patient.last_name].filter(Boolean).join(' ') || 'Patient';
  const doctorName =
    doctor.name ??
    ([doctor.first_name, doctor.last_name].filter(Boolean).join(' ') ||
    'Doctor');

  let status: SessionStatus = 'ACTIVE';
  const backendStatus = enc.status?.toUpperCase?.() ?? '';
  if (backendStatus === 'DISCHARGED' || backendStatus === 'TRANSFERRED' || backendStatus === 'CANCELLED') {
    status = 'CLOSED';
  } else if (backendStatus === 'AWAITING_DOCTOR') {
    status = 'AWAITING_DOCTOR';
  } else if (backendStatus === 'PRESCRIPTION_ISSUED') {
    status = 'PRESCRIPTION_ISSUED';
  } else if (backendStatus === 'CREATED') {
    status = 'CREATED';
  }

  return {
    id: enc._id,
    patientId:
      patient._id ?? (typeof enc.patient_id === 'string' ? enc.patient_id : ''),
    patientName,
    patientInitials: mkInitials(patientName),
    patientAge: calcAge(patient.dob),
    patientGender: patient.gender ?? '',
    patientBloodGroup: patient.blood_group ?? '',
    patientMRN: patient.patient_id ?? '',
    doctorId:
      doctor._id ??
      (typeof enc.primary_doctor_id === 'string' ? enc.primary_doctor_id : ''),
    doctorName,
    doctorInitials: mkInitials(doctorName),
    doctorSpecialty: dept.name ?? '',
    status,
    chiefComplaint: enc.reason_for_visit ?? enc.notes ?? '',
    sessionType:
      enc.encounter_type === 'EMERGENCY' ? 'URGENT' : 'ROUTINE',
    visitType: enc.encounter_type === 'EMERGENCY' ? 'EMERGENCY' : 'OPD',
    createdAt: enc.admit_datetime ?? enc.createdAt ?? '',
    updatedAt: enc.updatedAt ?? '',
    reportIds: [],
    prescriptionIds: [],
    labOrderIds: [],
    vitalIds: [],
  };
}

function mapPrescription(rx: any): Prescription {
  const doc =
    rx.doctor_id && typeof rx.doctor_id === 'object' ? rx.doctor_id : {};
  const medicines: Medicine[] = Array.isArray(rx.items)
    ? rx.items.map((item: any) => ({
        id: item._id ?? item.drug_id?._id ?? '',
        name: item.drug_id?.name ?? item.medicine_name ?? '',
        dosage: item.dose ?? '',
        frequency: item.frequency ?? '',
        duration: item.duration ?? '',
        route: item.route ?? 'Oral',
        instructions: item.instructions,
      }))
    : [];

  return {
    id: rx._id,
    sessionId: rx.encounter_id?._id ?? rx.encounter_id ?? '',
    issuedAt: rx.date ?? rx.createdAt ?? '',
    date: rx.date ?? rx.createdAt ?? '',
    doctorName: doc.name ?? '',
    doctorId: doc._id ?? '',
    medicines,
    notes: rx.notes,
  };
}

function mapLabOrders(order: any): LabOrder[] {
  const tests: any[] = Array.isArray(order.tests) ? order.tests : [];
  const encounterId = order.encounter_id?._id ?? order.encounter_id ?? '';

  if (tests.length === 0) {
    return [
      {
        id: order._id,
        sessionId: encounterId,
        testName: 'Lab Order',
        orderedAt: order.createdAt ?? '',
        priority: 'ROUTINE',
        status: order.status === 'COMPLETED' ? 'COMPLETED' : 'ORDERED',
        isReviewed: false,
      },
    ];
  }
  return tests.map((t: any, i: number) => {
    const testInfo = t.test_id && typeof t.test_id === 'object' ? t.test_id : t;
    return {
      id: `${order._id}-${i}`,
      sessionId: encounterId,
      testName: testInfo.name ?? testInfo.test_name ?? 'Lab Test',
      orderedAt: order.createdAt ?? '',
      priority: 'ROUTINE' as const,
      status:
        t.status === 'COMPLETED' || order.status === 'COMPLETED'
          ? ('COMPLETED' as const)
          : ('ORDERED' as const),
      isReviewed: false,
    };
  });
}

function mapVital(v: any): VitalRecord {
  return {
    id: v._id,
    sessionId: v.encounter_id?._id ?? v.encounter_id ?? '',
    recordedAt: v.recorded_at ?? v.createdAt ?? '',
    temp: v.temperature,
    pulse: v.pulse ?? v.heart_rate,
    bpSystolic: v.bp_systolic,
    bpDiastolic: v.bp_diastolic,
    spo2: v.spo2,
    weight: v.weight,
    height: v.height,
  };
}

// ── Context shape ─────────────────────────────────────────────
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
  sessionError: string | null;
  detailsLoading: Set<string>;

  // Selectors
  getSession: (id: string) => DiagnosisSession | undefined;
  getSessionReports: (sessionId: string) => MedicalReport[];
  getSessionPrescriptions: (sessionId: string) => Prescription[];
  getSessionLabOrders: (sessionId: string) => LabOrder[];
  getSessionVitals: (sessionId: string) => VitalRecord[];
  getPatientSessions: (patientId: string) => DiagnosisSession[];
  getDoctorSessions: (doctorId: string) => DiagnosisSession[];

  // Data loading
  refreshSessions: () => Promise<void>;
  loadSessionDetails: (sessionId: string) => Promise<void>;

  // Patient actions
  createSession: (chiefComplaint: string, sessionType: 'ROUTINE' | 'URGENT', patientId: string) => Promise<DiagnosisSession>;
  uploadReport: (sessionId: string, fileName: string, fileType: MedicalReport['fileType'], fileSizeKB: number, category: MedicalReport['category'], uploadedBy: string) => Promise<MedicalReport>;
  deleteReport: (reportId: string) => Promise<void>;
  removeSession: (sessionId: string) => Promise<void>;
  sendPatientAiMessage: (sessionId: string, message: string) => Promise<void>;

  // Doctor actions
  createPrescription: (sessionId: string, medicines: Omit<Medicine, 'id'>[], doctorId: string, doctorName: string, notes?: string, followUpDate?: string) => Promise<Prescription>;
  orderLab: (sessionId: string, testName: string, priority: LabOrder['priority']) => Promise<LabOrder>;
  recordVitals: (sessionId: string, data: Omit<VitalRecord, 'id' | 'sessionId' | 'recordedAt'>) => Promise<VitalRecord>;
  updateSessionStatus: (sessionId: string, status: SessionStatus) => Promise<void>;
  sendDoctorAiMessage: (sessionId: string, message: string) => Promise<void>;
  markLabReviewed: (labOrderId: string) => Promise<void>;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

// ============================================================
// Provider
// ============================================================
export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const { state } = useAuth();

  const [sessions, setSessions] = useState<DiagnosisSession[]>([]);
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [labOrders, setLabOrders] = useState<LabOrder[]>([]);
  const [vitals, setVitals] = useState<VitalRecord[]>([]);
  const [patientChats, setPatientChats] = useState<Record<string, AIChatMessage[]>>({});
  const [doctorChats, setDoctorChats] = useState<Record<string, AIChatMessage[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState<Set<string>>(new Set());

  // Track which sessions have had details loaded (prescriptions/labs/vitals)
  const loadedDetailsRef = useRef<Set<string>>(new Set());

  // Alias map: appointment _id → encounter _id (and vice-versa for sub-resources)
  // When a doctor navigates from an appointment, the route param is the appointment _id,
  // but the encounter stored in sessions[] has the encounter _id. This map resolves the mismatch.
  const idAliasRef = useRef<Map<string, string>>(new Map());

  /** Resolve an ID through the alias map — returns the canonical encounter _id */
  const resolveId = useCallback((id: string): string => {
    return idAliasRef.current.get(id) ?? id;
  }, []);

  // ── Fetch session list from backend ─────────────────────────
  const fetchSessions = useCallback(async () => {
    if (!state.user || !state.isAuthenticated) return;
    try {
      setIsLoading(true);
      setSessionError(null);
      const role = state.user.role;
      let data: any[] = [];

      if (role === 'patient' || role === 'doctor') {
        // GET /encounters/mine — returns encounters for the authenticated user
        // For patients: encounters where patient_id matches
        // For doctors: encounters where primary_doctor_id matches
        const res = await apiClient.get('/encounters/mine');
        data = unwrap<any[]>(res) ?? [];
      }

      if (Array.isArray(data)) {
        const incoming = data.map(mapEncounterToSession);
        // Merge: incoming (server truth) takes priority, but preserve any session
        // injected by loadSessionDetails that the server hasn't returned yet
        // (e.g. auto-created encounter still in-flight when fetchSessions query ran).
        setSessions((prev) => {
          const merged = new Map<string, DiagnosisSession>();
          // Seed with previous state (preserves loadSessionDetails additions)
          for (const s of prev) merged.set(s.id, s);
          // Overwrite / add from server response
          for (const s of incoming) merged.set(s.id, s);
          return Array.from(merged.values());
        });
      }
    } catch (err: any) {
      console.warn('[SessionContext] Failed to fetch sessions:', err);
      setSessionError(err?.message || 'Failed to load sessions');
    } finally {
      setIsLoading(false);
    }
  }, [state.user?._id, state.isAuthenticated, state.user?.role]);

  // Auto-fetch on auth change
  useEffect(() => {
    if (state.isAuthenticated && state.user) {
      fetchSessions();
    } else {
      // Clear on logout
      setSessions([]);
      setReports([]);
      setPrescriptions([]);
      setLabOrders([]);
      setVitals([]);
      setPatientChats({});
      setDoctorChats({});
      loadedDetailsRef.current.clear();
      idAliasRef.current.clear();
    }
  }, [state.user?._id, state.isAuthenticated]);

  // ── Load details for a specific session ─────────────────────
  const loadSessionDetails = useCallback(
    async (sessionId: string) => {
      if (!sessionId || loadedDetailsRef.current.has(sessionId)) return;
      loadedDetailsRef.current.add(sessionId);
      setDetailsLoading((prev) => new Set(prev).add(sessionId));

      // The effective ID to use for encounter-scoped sub-resource calls.
      // If the route param is an appointment _id (doctor navigating from schedule),
      // the backend returns the encounter with its real _id; we must use that.
      let effectiveSessionId = sessionId;

      try {
        const session = sessions.find((s) => s.id === sessionId);
        // Also check alias: maybe fetchSessions already loaded this encounter under a different ID
        const resolvedId = resolveId(sessionId);
        const resolvedSession = resolvedId !== sessionId
          ? sessions.find((s) => s.id === resolvedId)
          : undefined;
        const foundSession = session || resolvedSession;
        if (resolvedSession && resolvedId !== sessionId) {
          effectiveSessionId = resolvedId;
        }

        let patientId: string | undefined =
          foundSession?.patientId || (state.user?.patient_id != null ? String(state.user.patient_id) : undefined) || (state.user?.role === 'patient' ? state.user?._id : undefined);

        // If the session isn't in our list yet (doctor navigating to an encounter),
        // fetch the encounter itself
        if (!foundSession) {
          try {
            console.log(`[SessionContext] Session ${sessionId} not in list, fetching from backend...`);
            const encRes = await apiClient.get(`/encounters/${sessionId}`);
            const enc = unwrap<any>(encRes);
            if (enc) {
              const mapped = mapEncounterToSession(enc);
              // Use the encounter's real _id for all sub-resource calls
              effectiveSessionId = mapped.id || sessionId;
              // Record alias so getSession(appointmentId) resolves to the encounter
              if (effectiveSessionId !== sessionId) {
                idAliasRef.current.set(sessionId, effectiveSessionId);
                loadedDetailsRef.current.add(effectiveSessionId);
              }
              // Also update patientId from the freshly fetched encounter
              if (mapped.patientId) {
                patientId = mapped.patientId;
              }
              setSessions((prev) => {
                if (prev.some((s) => s.id === mapped.id)) return prev;
                return [mapped, ...prev];
              });
              console.log(`[SessionContext] Fetched encounter ${effectiveSessionId} for route param ${sessionId}`);
            }
          } catch (fetchErr: any) {
            console.warn(`[SessionContext] Failed to fetch encounter for ${sessionId}:`, fetchErr?.message);
            /* encounter may not exist — selectors will return undefined */
          }
        }

        // Fetch prescriptions, vitals, lab orders in parallel
        const [rxData, vitalsData, labData] = await Promise.all([
          apiClient
            .get(`/prescriptions/encounter/${effectiveSessionId}`)
            .then((res) => {
              const d = unwrap<any[]>(res);
              return Array.isArray(d) ? d.map(mapPrescription) : [];
            })
            .catch(() => [] as Prescription[]),

          apiClient
            .get(`/vitals/encounter/${effectiveSessionId}`)
            .then((res) => {
              const d = unwrap<any[]>(res);
              return Array.isArray(d) ? d.map(mapVital) : [];
            })
            .catch(() => [] as VitalRecord[]),

          patientId
            ? apiClient
                .get(`/lab/orders/patient/${patientId}`)
                .then((res) => {
                  const rawOrders = unwrap<any[]>(res) ?? [];
                  const filtered = rawOrders.filter(
                    (o: any) =>
                      (o.encounter_id?._id ?? o.encounter_id) === effectiveSessionId,
                  );
                  return { orders: filtered, mapped: filtered.flatMap(mapLabOrders) };
                })
                .catch(() => ({ orders: [] as any[], mapped: [] as LabOrder[] }))
            : { orders: [] as any[], mapped: [] as LabOrder[] },
        ]);

        // Merge prescriptions (deduplicate)
        setPrescriptions((prev) => {
          const existing = new Set(prev.map((p) => p.id));
          return [...prev, ...rxData.filter((p) => !existing.has(p.id))];
        });

        // Merge vitals
        setVitals((prev) => {
          const existing = new Set(prev.map((v) => v.id));
          return [...prev, ...vitalsData.filter((v) => !existing.has(v.id))];
        });

        // Merge lab orders
        let finalLabs = labData.mapped;
        setLabOrders((prev) => {
          const existing = new Set(prev.map((l) => l.id));
          return [...prev, ...finalLabs.filter((l) => !existing.has(l.id))];
        });

        // Fetch lab results for completed orders
        const completedOrderIds = [
          ...new Set(
            labData.orders
              .filter((o: any) => o.status === 'COMPLETED')
              .map((o: any) => o._id as string),
          ),
        ];
        if (completedOrderIds.length) {
          const resultsArr = await Promise.all(
            completedOrderIds.map(async (id) => {
              try {
                const r = await apiClient.get(`/lab/results/${id}`);
                return unwrap<any[]>(r) ?? [];
              } catch {
                return [];
              }
            }),
          );
          const allResults = resultsArr.flat();
          if (allResults.length) {
            const resultMap = new Map<string, any>();
            for (const r of allResults) {
              const orderId = r.lab_order_id?._id ?? r.lab_order_id ?? '';
              if (!resultMap.has(orderId)) resultMap.set(orderId, r);
            }
            setLabOrders((prev) =>
              prev.map((o) => {
                if (o.sessionId !== effectiveSessionId) return o;
                const baseId = o.id.split('-')[0];
                const r = resultMap.get(baseId);
                if (!r) return o;
                const abnormal = r.abnormal_flag ?? 'NORMAL';
                const result: LabResult = {
                  value: r.result_value ?? '',
                  unit: r.unit ?? '',
                  referenceRange: r.reference_range ?? '',
                  interpretation:
                    abnormal === 'CRITICAL'
                      ? 'CRITICAL'
                      : abnormal === 'HIGH' || abnormal === 'LOW'
                        ? 'ABNORMAL'
                        : 'NORMAL',
                };
                return { ...o, result, status: 'COMPLETED' as const };
              }),
            );
          }
        }
      } catch (err) {
        console.warn('[SessionContext] Failed to load session details:', err);
        loadedDetailsRef.current.delete(sessionId); // allow retry
        if (effectiveSessionId !== sessionId) loadedDetailsRef.current.delete(effectiveSessionId);
      } finally {
        setDetailsLoading((prev) => {
          const next = new Set(prev);
          next.delete(sessionId);
          if (effectiveSessionId !== sessionId) next.delete(effectiveSessionId);
          return next;
        });
      }
    },
    [sessions, state.user, resolveId],
  );

  // ── Selectors (resolve through alias map for appointment→encounter ID mismatches) ──
  const getSession = useCallback(
    (id: string) => {
      const resolved = resolveId(id);
      return sessions.find((s) => s.id === resolved) ?? sessions.find((s) => s.id === id);
    },
    [sessions, resolveId],
  );

  const getSessionReports = useCallback(
    (sessionId: string) => {
      const resolved = resolveId(sessionId);
      return reports.filter((r) => r.sessionId === resolved || r.sessionId === sessionId);
    },
    [reports, resolveId],
  );

  const getSessionPrescriptions = useCallback(
    (sessionId: string) => {
      const resolved = resolveId(sessionId);
      return prescriptions.filter((p) => p.sessionId === resolved || p.sessionId === sessionId);
    },
    [prescriptions, resolveId],
  );

  const getSessionLabOrders = useCallback(
    (sessionId: string) => {
      const resolved = resolveId(sessionId);
      return labOrders.filter((l) => l.sessionId === resolved || l.sessionId === sessionId);
    },
    [labOrders, resolveId],
  );

  const getSessionVitals = useCallback(
    (sessionId: string) => {
      const resolved = resolveId(sessionId);
      return vitals.filter((v) => v.sessionId === resolved || v.sessionId === sessionId);
    },
    [vitals, resolveId],
  );

  const getPatientSessions = useCallback(
    (patientId: string) => sessions.filter((s) => s.patientId === patientId),
    [sessions],
  );

  const getDoctorSessions = useCallback(
    (doctorId: string) => sessions.filter((s) => s.doctorId === doctorId),
    [sessions],
  );

  const refreshSessions = useCallback(async () => {
    loadedDetailsRef.current.clear();
    idAliasRef.current.clear();
    await fetchSessions();
  }, [fetchSessions]);

  // ── Patient actions ─────────────────────────────────────────
  const createSession = useCallback(
    async (
      chiefComplaint: string,
      sessionType: 'ROUTINE' | 'URGENT',
      patientId: string,
    ): Promise<DiagnosisSession> => {
      // Backend requires doctor role + appointment_id to create encounters.
      // Patients cannot create encounters directly — they book appointments.
      throw new Error(
        'Sessions are created by your doctor during consultation. Please book an appointment first.',
      );
    },
    [],
  );

  const uploadReport = useCallback(
    async (
      sessionId: string,
      fileName: string,
      fileType: MedicalReport['fileType'],
      fileSizeKB: number,
      category: MedicalReport['category'],
      uploadedBy: string,
    ): Promise<MedicalReport> => {
      // Report upload not yet supported by backend — keep local-only
      const newReport: MedicalReport = {
        id: `rep-local-${uid()}`,
        sessionId,
        fileName,
        fileType,
        fileSizeKB,
        uploadedAt: new Date().toISOString(),
        uploadedBy,
        category,
      };
      setReports((prev) => [...prev, newReport]);
      return newReport;
    },
    [],
  );

  const deleteReport = useCallback(
    async (reportId: string): Promise<void> => {
      // Local-only removal
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    },
    [],
  );

  const removeSession = useCallback(
    async (sessionId: string): Promise<void> => {
      // No DELETE encounter endpoint — local cleanup only
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setReports((prev) => prev.filter((r) => r.sessionId !== sessionId));
      setPrescriptions((prev) => prev.filter((p) => p.sessionId !== sessionId));
      setLabOrders((prev) => prev.filter((l) => l.sessionId !== sessionId));
      setVitals((prev) => prev.filter((v) => v.sessionId !== sessionId));
      setPatientChats((prev) => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
      loadedDetailsRef.current.delete(sessionId);
    },
    [],
  );

  const sendPatientAiMessage = useCallback(
    async (sessionId: string, message: string): Promise<void> => {
      // AI chat excluded from backend scope — mock responses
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
      await new Promise((r) => setTimeout(r, 900));
      const responseText =
        PATIENT_AI_RESPONSES[
          Math.floor(Math.random() * PATIENT_AI_RESPONSES.length)
        ];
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
    [],
  );

  // ── Doctor actions ──────────────────────────────────────────
  const createPrescription = useCallback(
    async (
      sessionId: string,
      medicinesInput: Omit<Medicine, 'id'>[],
      doctorId: string,
      doctorName: string,
      notes?: string,
      followUpDate?: string,
    ): Promise<Prescription> => {
      // Resolve alias: route param may be appointment _id, need encounter _id
      const encounterId = resolveId(sessionId);
      const session = sessions.find((s) => s.id === encounterId || s.id === sessionId);
      const patientId = session?.patientId;
      if (!patientId) throw new Error('Patient ID not found for this session.');

      // 1. Create prescription header
      const res = await apiClient.post('/prescriptions', {
        encounter_id: encounterId,
        patient_id: patientId,
        notes: notes ?? '',
        date: new Date().toISOString().split('T')[0],
      });
      const rxData = unwrap<any>(res);
      const prescriptionId = rxData._id;

      // 2. Add items — wrap in { items: [...] } array as backend expects
      const itemsPayload = medicinesInput.map((med) => ({
        drug_id: med.name, // Backend resolves by name if not ObjectId
        dose: med.dosage,
        frequency: med.frequency,
        duration: med.duration,
        route: med.route ?? 'oral',
        instructions: med.instructions ?? '',
      }));
      try {
        await apiClient.post(`/prescriptions/${prescriptionId}/items`, {
          items: itemsPayload,
        });
      } catch (err) {
        console.warn('[SessionContext] Failed to add Rx items:', err);
      }

      // 3. Refetch to get populated data
      try {
        const fullRes = await apiClient.get(
          `/prescriptions/encounter/${encounterId}`,
        );
        const allRx = unwrap<any[]>(fullRes);
        if (Array.isArray(allRx)) {
          const mapped = allRx.map(mapPrescription);
          setPrescriptions((prev) => {
            const ids = new Set(mapped.map((p) => p.id));
            return [...prev.filter((p) => !ids.has(p.id)), ...mapped];
          });
          const newRx = mapped.find((p) => p.id === prescriptionId);
          if (newRx) return newRx;
        }
      } catch {
        /* fallback below */
      }

      // Fallback — return locally built prescription
      const newRx: Prescription = {
        id: prescriptionId,
        sessionId: encounterId,
        issuedAt: new Date().toISOString(),
        date: new Date().toISOString().split('T')[0],
        doctorId,
        doctorName,
        medicines: medicinesInput.map((m, i) => ({
          ...m,
          id: `m-${prescriptionId}-${i}`,
        })),
        notes,
        followUpDate,
      };
      setPrescriptions((prev) => [...prev, newRx]);
      return newRx;
    },
    [sessions, resolveId],
  );

  const orderLab = useCallback(
    async (
      sessionId: string,
      testName: string,
      priority: LabOrder['priority'],
    ): Promise<LabOrder> => {
      // Resolve alias: route param may be appointment _id, need encounter _id
      const encounterId = resolveId(sessionId);
      const session = sessions.find((s) => s.id === encounterId || s.id === sessionId);
      const patientId = session?.patientId;
      if (!patientId)
        throw new Error('Patient ID not found for this session.');

      // 1. Search lab test catalog for the test_id (integer lab_test_id)
      let testId: number | null = null;
      try {
        const searchRes = await apiClient.get('/lab/tests', {
          params: { search: testName, limit: 1 },
        });
        const tests = unwrap<any[]>(searchRes);
        if (Array.isArray(tests) && tests.length > 0) {
          testId = tests[0].lab_test_id ?? tests[0]._id;
        }
      } catch {
        /* catalog not available */
      }

      if (!testId) {
        throw new Error(
          `Lab test "${testName}" not found in hospital catalog.`,
        );
      }

      // 2. Create the lab order — backend validator expects test_ids array
      const res = await apiClient.post('/lab/orders', {
        patient_id: patientId,
        encounter_id: encounterId,
        test_ids: [testId],
        priority,
        notes: `Priority: ${priority}`,
      });
      const orderData = unwrap<any>(res);

      const newLab: LabOrder = {
        id: orderData._id,
        sessionId: encounterId,
        testName,
        orderedAt: orderData.createdAt ?? new Date().toISOString(),
        priority,
        status: 'ORDERED',
        isReviewed: false,
      };
      setLabOrders((prev) => [...prev, newLab]);
      return newLab;
    },
    [sessions, resolveId],
  );

  const recordVitals = useCallback(
    async (
      sessionId: string,
      data: Omit<VitalRecord, 'id' | 'sessionId' | 'recordedAt'>,
    ): Promise<VitalRecord> => {
      // Resolve alias: route param may be appointment _id, need encounter _id
      const encounterId = resolveId(sessionId);
      const res = await apiClient.post('/vitals', {
        encounter_id: encounterId,
        temperature: data.temp,
        pulse: data.pulse,
        bp_systolic: data.bpSystolic,
        bp_diastolic: data.bpDiastolic,
        spo2: data.spo2,
        weight: data.weight,
        height: data.height,
      });
      const vitalData = unwrap<any>(res);

      const newVital: VitalRecord = {
        id: vitalData._id ?? `vit-${uid()}`,
        sessionId: encounterId,
        recordedAt:
          vitalData.recorded_at ??
          vitalData.createdAt ??
          new Date().toISOString(),
        temp: vitalData.temperature ?? data.temp,
        pulse: vitalData.pulse ?? vitalData.heart_rate ?? data.pulse,
        bpSystolic: vitalData.bp_systolic ?? data.bpSystolic,
        bpDiastolic: vitalData.bp_diastolic ?? data.bpDiastolic,
        spo2: vitalData.spo2 ?? data.spo2,
        weight: vitalData.weight ?? data.weight,
        height: vitalData.height ?? data.height,
      };
      setVitals((prev) => [...prev, newVital]);
      return newVital;
    },
    [resolveId],
  );

  const updateSessionStatus = useCallback(
    async (sessionId: string, status: SessionStatus): Promise<void> => {
      const encounterId = resolveId(sessionId);
      // Map frontend status labels to backend enum values
      const backendStatus =
        status === 'CLOSED' ? 'DISCHARGED' : status;

      try {
        await apiClient.patch(`/encounters/${encounterId}/status`, {
          status: backendStatus,
        });
      } catch (err) {
        console.warn('[SessionContext] Status update failed:', err);
      }

      // Update local state
      setSessions((prev) =>
        prev.map((s) =>
          s.id === encounterId || s.id === sessionId
            ? { ...s, status, updatedAt: new Date().toISOString() }
            : s,
        ),
      );
    },
    [resolveId],
  );

  const sendDoctorAiMessage = useCallback(
    async (sessionId: string, message: string): Promise<void> => {
      // AI chat excluded from backend scope — mock responses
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
        DOCTOR_AI_RESPONSES[
          Math.floor(Math.random() * DOCTOR_AI_RESPONSES.length)
        ];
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
    [],
  );

  const markLabReviewed = useCallback(
    async (labOrderId: string): Promise<void> => {
      const baseId = labOrderId.split('-')[0]; // strip test index suffix
      try {
        await apiClient.post(`/lab/orders/${baseId}/review`);
      } catch (err) {
        console.warn('[SessionContext] markLabReviewed failed:', err);
      }
      setLabOrders((prev) =>
        prev.map((l) =>
          l.id === labOrderId ? { ...l, isReviewed: true } : l,
        ),
      );
    },
    [],
  );

  // ── Context value ───────────────────────────────────────────
  const value: SessionContextType = {
    sessions,
    reports,
    prescriptions,
    labOrders,
    vitals,
    patientChats,
    doctorChats,
    isLoading,
    sessionError,
    detailsLoading,
    getSession,
    getSessionReports,
    getSessionPrescriptions,
    getSessionLabOrders,
    getSessionVitals,
    getPatientSessions,
    getDoctorSessions,
    refreshSessions,
    loadSessionDetails,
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
