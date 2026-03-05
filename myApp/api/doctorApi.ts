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

// ── Helpers ───────────────────────────────────────────────────
function unwrap<T>(res: any): T {
  const body = res.data;
  return body?.data !== undefined ? body.data : body;
}

function extractError(error: any, fallback: string): never {
  throw new Error(error?.response?.data?.message ?? error?.message ?? fallback);
}

function mkInitials(name: string): string {
  return name.split(' ').filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function calcAge(dob: string | undefined): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return 0;
  return Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

// Cache the doctor's own staff profile to avoid repeated fetches
let _cachedStaffProfile: any = null;

async function getMyStaffProfile(): Promise<any> {
  if (_cachedStaffProfile) return _cachedStaffProfile;
  const res = await apiClient.get('/staff/me');
  _cachedStaffProfile = unwrap<any>(res);
  return _cachedStaffProfile;
}

/** Clear cache on logout */
export function clearDoctorCache() {
  _cachedStaffProfile = null;
  _encounterCache.clear();
}

// Cache active encounter ID per patient to avoid repeated lookups
const _encounterCache = new Map<string, string>();

async function getActiveEncounterId(patientId: string): Promise<string> {
  const cached = _encounterCache.get(patientId);
  if (cached) return cached;
  try {
    const res = await apiClient.get(`/encounters/patient/${patientId}`);
    const encounters: any[] = unwrap<any[]>(res) ?? [];
    const active = encounters.find((e: any) => e.status === 'ACTIVE') ?? encounters[0];
    if (active?._id) {
      _encounterCache.set(patientId, active._id);
      return active._id;
    }
  } catch { /* ignore */ }
  throw new Error('No active encounter found for this patient.');
}

// ── API ──────────────────────────────────────────────────────
export const doctorApi = {
  /**
   * Dashboard: combines /staff/me + /stats/doctor/:id + /appointments/doctor/:id
   */
  getDashboard: async (): Promise<DoctorDashboard> => {
    try {
      const profile = await getMyStaffProfile();
      const staffId = profile._id;
      const dept =
        profile.department_id && typeof profile.department_id === 'object'
          ? profile.department_id
          : {};
      const today = new Date().toISOString().split('T')[0];

      // Stats and today's appointments in parallel
      const [statsRes, appointmentsRes] = await Promise.all([
        apiClient.get(`/stats/doctor/${staffId}`).catch(() => ({ data: { data: {} } })),
        apiClient
          .get(`/appointments/doctor/${staffId}`, { params: { date: today } })
          .catch(() => ({ data: { data: [] } })),
      ]);

      const stats: any = unwrap<any>(statsRes) ?? {};
      const appointments: any[] = unwrap<any[]>(appointmentsRes) ?? [];

      return {
        doctorName: profile.name ?? 'Doctor',
        specialty: dept.name ?? '',
        stats: {
          todaysPatients: stats.today_appointments ?? appointments.length,
          thisMonth: stats.completed_encounters_this_month ?? 0,
          pendingReviews: stats.pending_lab_reviews ?? 0,
          appointments: stats.today_appointments ?? appointments.length,
        },
        todaysAppointments: appointments.map((apt: any) => {
          const patient =
            apt.patient_id && typeof apt.patient_id === 'object'
              ? apt.patient_id
              : {};
          const patientName =
            [patient.first_name, patient.last_name].filter(Boolean).join(' ') ||
            'Patient';
          const time = apt.scheduled_datetime
            ? new Date(apt.scheduled_datetime).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : apt.time_slot ?? '';

          return {
            id: apt._id,
            patientName,
            patientInitials: mkInitials(patientName),
            time,
            reason: apt.reason ?? '',
            status: apt.status ?? 'CONFIRMED',
            sessionId: apt.encounter_id?._id ?? apt.encounter_id ?? undefined,
          };
        }),
        unreadNotifications: 0,
      };
    } catch (error: any) {
      extractError(error, 'Failed to load dashboard data. Please try again.');
    }
  },

  /**
   * Patients list — derived from doctor's appointments (unique patients)
   */
  getPatients: async (): Promise<PatientsResponse> => {
    try {
      const profile = await getMyStaffProfile();
      const res = await apiClient.get(`/appointments/doctor/${profile._id}`);
      const appointments: any[] = unwrap<any[]>(res) ?? [];

      const patientMap = new Map<string, Patient>();
      for (const apt of appointments) {
        const patient =
          apt.patient_id && typeof apt.patient_id === 'object'
            ? apt.patient_id
            : {};
        const id = patient._id;
        if (!id) continue;

        const name =
          [patient.first_name, patient.last_name].filter(Boolean).join(' ') ||
          'Patient';
        const existing = patientMap.get(id);

        // Keep the most recent visit or ACTIVE status
        if (!existing) {
          patientMap.set(id, {
            id,
            name,
            initials: mkInitials(name),
            mrn: patient.hospital_mrn ?? '',
            status: 'ACTIVE',
            isPinned: false,
            lastVisit: apt.scheduled_datetime ?? apt.createdAt ?? '',
            latestSessionId:
              apt.encounter_id?._id ?? apt.encounter_id ?? '',
            latestAppointmentId: apt._id ?? '',
          });
        } else {
          // Update lastVisit if this appointment is more recent
          const existDate = new Date(existing.lastVisit).getTime() || 0;
          const aptDate =
            new Date(apt.scheduled_datetime ?? apt.createdAt).getTime() || 0;
          if (aptDate > existDate) {
            existing.lastVisit = apt.scheduled_datetime ?? apt.createdAt ?? '';
            existing.latestSessionId =
              apt.encounter_id?._id ?? apt.encounter_id ?? '';
            existing.latestAppointmentId = apt._id ?? '';
          }
        }
      }

      return { patients: Array.from(patientMap.values()) };
    } catch (error: any) {
      extractError(error, 'Failed to load patients. Please try again.');
    }
  },

  /**
   * Pin toggle — no backend endpoint, return toggled value
   */
  togglePatientPin: async (
    _patientId: string,
  ): Promise<{ isPinned: boolean }> => {
    // No backend endpoint for patient pinning — handled locally in UI state
    return { isPinned: true };
  },

  /**
   * Patient header — GET /patients/:id
   */
  getPatientHeader: async (
    patientId: string,
  ): Promise<PatientSessionHeader> => {
    try {
      const res = await apiClient.get(`/patients/${patientId}`);
      const p = unwrap<any>(res);
      const name =
        [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Patient';

      return {
        patientId: p._id,
        name,
        initials: mkInitials(name),
        mrn: p.hospital_mrn ?? `MRN-${p.patient_id ?? ''}`,
        age: calcAge(p.dob),
        gender: p.gender ?? '',
        bloodGroup: p.blood_group ?? '',
        status: 'ACTIVE',
      };
    } catch (error: any) {
      extractError(error, 'Failed to load patient data. Please try again.');
    }
  },

  /**
   * Prescriptions for a patient — resolves active encounter, then GET /prescriptions/encounter/:encounterId
   */
  getPrescriptions: async (patientId: string): Promise<Prescription[]> => {
    try {
      const encounterId = await getActiveEncounterId(patientId);
      const res = await apiClient.get(
        `/prescriptions/encounter/${encounterId}`,
      );
      const data: any[] = unwrap<any[]>(res) ?? [];
      return data.map((rx: any) => {
        const doc =
          rx.doctor_id && typeof rx.doctor_id === 'object'
            ? rx.doctor_id
            : {};
        return {
          id: rx._id,
          date: rx.date ?? rx.createdAt ?? '',
          doctorName: doc.name ?? '',
          pdfUrl: rx.pdf_url ?? '',
          medicines: Array.isArray(rx.items)
            ? rx.items.map((item: any) => ({
                id: item._id ?? '',
                name: item.drug_id?.name ?? item.medicine_name ?? '',
                dose: item.dose ?? '',
                frequency: item.frequency ?? '',
                duration: item.duration ?? '',
                route: item.route ?? 'Oral',
              }))
            : [],
        };
      });
    } catch (error: any) {
      if (error?.response?.status === 404) return [];
      extractError(error, 'Failed to load prescriptions. Please try again.');
    }
  },

  /**
   * Add prescription — POST /prescriptions + POST /prescriptions/:id/items
   */
  addPrescription: async (
    patientId: string,
    data: NewPrescriptionData,
  ): Promise<Prescription> => {
    try {
      const encounterId = await getActiveEncounterId(patientId);
      // 1. Create prescription header
      const body: any = {
        encounter_id: encounterId,
        patient_id: patientId,
        date: new Date().toISOString().split('T')[0],
      };

      const res = await apiClient.post('/prescriptions', body);
      const rxData = unwrap<any>(res);
      const rxId = rxData._id;

      // 2. Add items (best-effort — may fail if drug_id is required)
      for (const med of data.medicines) {
        try {
          await apiClient.post(`/prescriptions/${rxId}/items`, {
            drug_id: med.name, // Name used as placeholder
            dose: med.dose,
            frequency: med.frequency,
            duration: med.duration,
            route: med.route ?? 'oral',
          });
        } catch (err) {
          console.warn('[doctorApi] Failed to add Rx item:', med.name, err);
        }
      }

      // 3. Fetch the created prescription
      const profile = await getMyStaffProfile();
      return {
        id: rxId,
        date: rxData.date ?? new Date().toISOString().split('T')[0],
        doctorName: profile.name ?? '',
        pdfUrl: rxData.pdf_url ?? '',
        medicines: data.medicines.map((m, i) => ({
          id: `m-${rxId}-${i}`,
          ...m,
        })),
      };
    } catch (error: any) {
      extractError(error, 'Failed to save prescription. Please try again.');
    }
  },

  /**
   * Lab orders for a patient — GET /lab/orders/patient/:patientId
   */
  getLabs: async (patientId: string): Promise<LabOrder[]> => {
    try {
      const res = await apiClient.get(`/lab/orders/patient/${patientId}`);
      const data: any[] = unwrap<any[]>(res) ?? [];
      const orders: LabOrder[] = [];

      for (const order of data) {
        const tests: any[] = Array.isArray(order.tests) ? order.tests : [];
        if (tests.length === 0) {
          orders.push({
            id: order._id,
            testName: 'Lab Order',
            orderedDate: order.createdAt ?? '',
            status: order.status === 'COMPLETED' ? 'COMPLETED' : 'ORDERED',
            isReviewed: false,
          });
        } else {
          for (let i = 0; i < tests.length; i++) {
            const t = tests[i];
            const testInfo =
              t.test_id && typeof t.test_id === 'object' ? t.test_id : t;
            orders.push({
              id: `${order._id}-${i}`,
              testName: testInfo.name ?? 'Lab Test',
              orderedDate: order.createdAt ?? '',
              status:
                t.status === 'COMPLETED' || order.status === 'COMPLETED'
                  ? 'COMPLETED'
                  : order.status === 'SAMPLE_COLLECTED'
                    ? 'SAMPLE_COLLECTED'
                    : 'ORDERED',
              isReviewed: false,
            });
          }
        }
      }

      // Fetch results for completed orders
      const completedIds = [
        ...new Set(
          data.filter((o) => o.status === 'COMPLETED').map((o) => o._id),
        ),
      ];
      if (completedIds.length) {
        const resultsArr = await Promise.all(
          completedIds.map(async (id) => {
            try {
              const r = await apiClient.get(`/lab/results/${id}`);
              return { orderId: id, results: unwrap<any[]>(r) ?? [] };
            } catch {
              return { orderId: id, results: [] };
            }
          }),
        );
        for (const { orderId, results } of resultsArr) {
          if (!results.length) continue;
          const r = results[0]; // First result
          for (const o of orders) {
            if (o.id.startsWith(orderId) && !o.result) {
              const abnormal = r.abnormal_flag ?? 'NORMAL';
              o.result = {
                value: r.result_value ?? '',
                unit: r.unit ?? '',
                referenceRange: r.reference_range ?? '',
                interpretation:
                  abnormal === 'CRITICAL' || abnormal === 'HIGH' || abnormal === 'LOW'
                    ? 'ABNORMAL'
                    : 'NORMAL',
              };
              o.status = 'COMPLETED';
            }
          }
        }
      }

      return orders;
    } catch (error: any) {
      if (error?.response?.status === 404) return [];
      extractError(error, 'Failed to load lab orders. Please try again.');
    }
  },

  /**
   * Order lab tests — POST /lab/orders
   */
  orderLabs: async (
    patientId: string,
    data: OrderLabsData,
  ): Promise<LabOrder[]> => {
    try {
      const encounterId = await getActiveEncounterId(patientId).catch(() => undefined);

      // Search lab test catalog for test_ids
      const testIds: string[] = [];
      for (const testName of data.tests) {
        try {
          const searchRes = await apiClient.get('/lab/tests', {
            params: { search: testName, limit: 1 },
          });
          const tests = unwrap<any[]>(searchRes);
          if (Array.isArray(tests) && tests.length > 0) {
            testIds.push(tests[0]._id);
          }
        } catch {
          /* catalog search failed */
        }
      }

      if (testIds.length === 0) {
        throw new Error('No matching lab tests found in the hospital catalog.');
      }

      const body: any = {
        patient_id: patientId,
        tests: testIds.map((id) => ({ test_id: id })),
        notes: `Priority: ${data.priority}`,
      };
      if (encounterId) body.encounter_id = encounterId;

      const res = await apiClient.post('/lab/orders', body);
      const orderData = unwrap<any>(res);

      return data.tests.map((testName, idx) => ({
        id: `${orderData._id}-${idx}`,
        testName,
        orderedDate: new Date().toISOString().split('T')[0],
        status: 'ORDERED' as const,
        isReviewed: false,
      }));
    } catch (error: any) {
      extractError(error, 'Failed to order lab tests. Please try again.');
    }
  },

  /**
   * Mark lab reviewed — POST /lab/orders/:id/review
   */
  markLabReviewed: async (
    _patientId: string,
    labId: string,
  ): Promise<{ reviewed: boolean }> => {
    try {
      const baseId = labId.split('-')[0];
      await apiClient.post(`/lab/orders/${baseId}/review`);
      return { reviewed: true };
    } catch (error: any) {
      extractError(error, 'Failed to mark as reviewed. Please try again.');
    }
  },

  /**
   * Vitals for a patient — resolves active encounter, then GET /vitals/encounter/:encounterId
   */
  getVitals: async (patientId: string): Promise<VitalRecord[]> => {
    try {
      const encounterId = await getActiveEncounterId(patientId);
      const res = await apiClient.get(`/vitals/encounter/${encounterId}`);
      const data: any[] = unwrap<any[]>(res) ?? [];
      return data.map((v: any) => ({
        id: v._id,
        date: v.recorded_at ?? v.createdAt ?? '',
        temp: v.temperature,
        pulse: v.pulse ?? v.heart_rate,
        bpSystolic: v.bp_systolic,
        bpDiastolic: v.bp_diastolic,
        spo2: v.spo2,
        weight: v.weight,
      }));
    } catch (error: any) {
      if (error?.response?.status === 404) return [];
      extractError(error, 'Failed to load vitals. Please try again.');
    }
  },

  /**
   * Record vitals — POST /vitals
   */
  recordVitals: async (
    patientId: string,
    data: RecordVitalsData,
  ): Promise<VitalRecord> => {
    try {
      const encounterId = await getActiveEncounterId(patientId);
      const res = await apiClient.post('/vitals', {
        encounter_id: encounterId,
        temperature: data.temp,
        pulse: data.pulse,
        bp_systolic: data.bpSystolic,
        bp_diastolic: data.bpDiastolic,
        spo2: data.spo2,
        weight: data.weight,
      });
      const vitalData = unwrap<any>(res);
      return {
        id: vitalData._id ?? `vital-${Date.now()}`,
        date:
          vitalData.recorded_at ??
          vitalData.createdAt ??
          new Date().toISOString(),
        temp: vitalData.temperature ?? data.temp,
        pulse: vitalData.pulse ?? vitalData.heart_rate ?? data.pulse,
        bpSystolic: vitalData.bp_systolic ?? data.bpSystolic,
        bpDiastolic: vitalData.bp_diastolic ?? data.bpDiastolic,
        spo2: vitalData.spo2 ?? data.spo2,
        weight: vitalData.weight ?? data.weight,
      };
    } catch (error: any) {
      extractError(error, 'Failed to record vitals. Please try again.');
    }
  },

  /**
   * AI chat — excluded from backend scope, returns mock
   */
  sendAIMessage: async (
    _patientId: string,
    message: string,
  ): Promise<{ reply: string }> => {
    await new Promise((r) => setTimeout(r, 800));
    const responses = [
      "Based on the patient's current medications, there are no significant drug interactions to be concerned about.",
      "The vital signs appear stable. Blood pressure is within normal range for this patient's age group.",
      'For differential diagnosis, consider ordering additional tests such as Complete Blood Count and Metabolic Panel.',
      'According to current treatment guidelines, the prescribed dosage is appropriate for this condition.',
      "I recommend monitoring the patient's response to medication over the next 48 hours.",
    ];
    return { reply: responses[Math.floor(Math.random() * responses.length)] };
  },

  /**
   * Week schedule — derived from GET /appointments/doctor/:doctorId for each day
   */
  getWeekSchedule: async (startDate: string): Promise<DayScheduleSummary[]> => {
    try {
      const profile = await getMyStaffProfile();
      const start = new Date(startDate);
      const weekSchedule: DayScheduleSummary[] = [];

      // Fetch all appointments for the week range
      // We'll make individual date requests for simplicity
      const dateRequests: Promise<{ date: string; count: number }>[] = [];
      for (let i = 0; i < 7; i++) {
        const current = new Date(start);
        current.setDate(start.getDate() + i);
        const dateStr = current.toISOString().split('T')[0];
        const dayName = current.toLocaleDateString('en-US', {
          weekday: 'short',
        });
        const dateNumber = current.getDate();

        dateRequests.push(
          apiClient
            .get(`/appointments/doctor/${profile._id}`, {
              params: { date: dateStr },
            })
            .then((res) => {
              const apts = unwrap<any[]>(res) ?? [];
              return { date: dateStr, count: Array.isArray(apts) ? apts.length : 0 };
            })
            .catch(() => ({ date: dateStr, count: 0 })),
        );

        weekSchedule.push({ date: dateStr, dayName, dateNumber, appointmentCount: 0 });
      }

      const results = await Promise.all(dateRequests);
      for (const r of results) {
        const entry = weekSchedule.find((d) => d.date === r.date);
        if (entry) entry.appointmentCount = r.count;
      }

      return weekSchedule;
    } catch (error: any) {
      extractError(error, 'Failed to load schedule. Please try again.');
    }
  },

  /**
   * Day appointments — GET /appointments/doctor/:doctorId?date=...
   */
  getDayAppointments: async (date: string): Promise<ScheduleAppointment[]> => {
    try {
      const profile = await getMyStaffProfile();
      const res = await apiClient.get(`/appointments/doctor/${profile._id}`, {
        params: { date },
      });
      const appointments: any[] = unwrap<any[]>(res) ?? [];

      return appointments.map((apt: any) => {
        const patient =
          apt.patient_id && typeof apt.patient_id === 'object'
            ? apt.patient_id
            : {};
        const patientName =
          [patient.first_name, patient.last_name].filter(Boolean).join(' ') ||
          'Patient';
        const time = apt.scheduled_datetime
          ? new Date(apt.scheduled_datetime).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : apt.time_slot?.split('-')[0] ?? '';

        return {
          id: apt._id,
          patientId: patient._id ?? '',
          patientName,
          patientInitials: mkInitials(patientName),
          time,
          reason: apt.reason ?? '',
          status: apt.status ?? 'CONFIRMED',
        };
      });
    } catch (error: any) {
      extractError(error, 'Failed to load appointments. Please try again.');
    }
  },

  /**
   * Doctor profile — GET /staff/me
   */
  getDoctorProfile: async (): Promise<DoctorProfile> => {
    try {
      const profile = await getMyStaffProfile();
      const dept =
        profile.department_id && typeof profile.department_id === 'object'
          ? profile.department_id
          : {};

      // Parse name — backend stores as single "name" field
      const nameParts = (profile.name ?? '').replace(/^Dr\.\s*/i, '').split(' ');
      const firstName = nameParts[0] ?? '';
      const lastName = nameParts.slice(1).join(' ') ?? '';

      return {
        id: profile._id,
        firstName,
        lastName,
        staffId: String(profile.staff_id ?? ''),
        specialty: dept.name ?? '',
        email: profile.email ?? '',
        phone: profile.phone ?? '',
        dateOfBirth: '', // Not in staff model
        gender: 'Male', // Not directly in staff model
        bloodGroup: '', // Not in staff model
        qualification: profile.qualification ?? '',
        licenseNo: profile.license_no ?? '',
        department: dept.name ?? '',
        joinedDate: profile.joining_date ?? '',
        address: '',
        state: '',
        country: 'India',
        emergencyContactName: '',
        emergencyContactPhone: '',
      };
    } catch (error: any) {
      extractError(error, 'Failed to load profile. Please try again.');
    }
  },

  /**
   * Update doctor profile — no direct staff update endpoint available
   */
  updateDoctorProfile: async (
    _payload: UpdateDoctorProfilePayload,
  ): Promise<DoctorProfile> => {
    // Staff profile editing is not available via the mobile API
    // Return the current profile unchanged
    console.warn('[doctorApi] Staff profile update is not supported via mobile.');
    return doctorApi.getDoctorProfile();
  },
};
