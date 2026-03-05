import apiClient from './apiClient';
import { PatientDashboard, Medicine } from '@/types/patient';

// ── Helpers ───────────────────────────────────────────────────
function unwrap<T>(res: any): T {
  const body = res.data;
  return body?.data !== undefined ? body.data : body;
}

function extractError(error: any, fallback: string): never {
  throw new Error(error?.response?.data?.message ?? error?.message ?? fallback);
}

function mkInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// ── API ─────────────────────────────────────────────────────
export const patientApi = {
  /**
   * Patient dashboard — assembled from /patients/me, /appointments/mine, and active encounter's prescriptions
   */
  getDashboard: async (): Promise<PatientDashboard> => {
    try {
      // Fetch patient profile and next appointment in parallel
      const [profileRes, appointmentsRes, encountersRes] = await Promise.all([
        apiClient.get('/patients/me'),
        apiClient
          .get('/appointments/mine', {
            params: { status: 'CONFIRMED', limit: 1 },
          })
          .catch(() => ({ data: { data: [] } })),
        apiClient
          .get('/encounters/mine')
          .catch(() => ({ data: { data: [] } })),
      ]);

      const profile = unwrap<any>(profileRes);
      const appointments: any[] = unwrap<any[]>(appointmentsRes) ?? [];
      const encounters: any[] = unwrap<any[]>(encountersRes) ?? [];

      // Build patient name
      const patientName =
        [profile.first_name, profile.last_name].filter(Boolean).join(' ') ||
        'Patient';

      // Next appointment
      let nextAppointment = null;
      if (appointments.length > 0) {
        const apt = appointments[0];
        const doc =
          apt.doctor_id && typeof apt.doctor_id === 'object'
            ? apt.doctor_id
            : {};
        const docName = doc.name ?? 'Doctor';
        const dt = apt.scheduled_datetime
          ? new Date(apt.scheduled_datetime)
          : null;

        nextAppointment = {
          id: apt._id,
          doctorName: docName,
          specialty: doc.qualification ?? '',
          date: dt ? dt.toISOString().split('T')[0] : '',
          time: dt
            ? dt.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : apt.time_slot ?? '',
          status: (apt.status ?? 'CONFIRMED') as
            | 'CONFIRMED'
            | 'PENDING'
            | 'CANCELLED',
          doctorInitials: mkInitials(docName),
        };
      }

      // Medicines — from the active encounter's prescriptions
      let medicines: Medicine[] = [];
      const activeEncounter = encounters.find(
        (e: any) => e.status === 'ACTIVE',
      );

      if (activeEncounter) {
        try {
          const rxRes = await apiClient.get(
            `/prescriptions/encounter/${activeEncounter._id}`,
          );
          const prescriptions: any[] = unwrap<any[]>(rxRes) ?? [];
          for (const rx of prescriptions) {
            const items: any[] = Array.isArray(rx.items) ? rx.items : [];
            for (const item of items) {
              medicines.push({
                id: item._id ?? `med-${Math.random()}`,
                name: item.drug_id?.name ?? item.medicine_name ?? 'Medicine',
                dosage: item.dose ?? '',
                frequency: item.frequency ?? '',
                time: '8:00 AM', // Default time — no backend field
                taken: false, // Tracked locally
              });
            }
          }
        } catch {
          /* prescriptions fetch failed — show empty medicines */
        }
      }

      return {
        patientName,
        patientId: profile.hospital_mrn ?? `MV-${profile.patient_id ?? ''}`,
        nextAppointment,
        medicines,
        totalMedicinesForToday: medicines.length,
        medicinesTaken: 0, // Tracked locally
      };
    } catch (error: any) {
      extractError(error, 'Failed to load dashboard data. Please try again.');
    }
  },

  /**
   * Mark medicine as taken
   */
  markMedicineTaken: async (medicineId: string): Promise<void> => {
    try {
      await apiClient.post('/notifications/medicine/mark-taken', { medicineId });
    } catch (error: any) {
      // Fail silently — adherence tracking is best-effort
      console.warn('[patientApi] markMedicineTaken failed:', error?.message);
    }
  },
};
