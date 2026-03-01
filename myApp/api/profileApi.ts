import apiClient from './apiClient';
import { PatientProfile, UpdateProfilePayload } from '@/types/profile';

/** Capitalize first letter */
function cap(s?: string): string {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** Map backend snake_case patient → frontend camelCase PatientProfile */
function mapBackendToProfile(d: any): PatientProfile {
  return {
    id: d._id ?? '',
    patientId: d.hospital_mrn ?? String(d.patient_id ?? ''),
    firstName: d.first_name ?? '',
    lastName: d.last_name ?? '',
    phone: d.phone ?? '',
    email: d.email ?? '',
    dateOfBirth: d.dob ?? '',
    gender: cap(d.gender) as PatientProfile['gender'],
    maritalStatus: 'Single', // backend doesn't have this field — keep default
    height: 0,  // will be populated from vitals in the hook layer
    weight: 0,
    bloodGroup: (d.blood_group ?? '') as PatientProfile['bloodGroup'],
    allergens: Array.isArray(d.allergens) ? d.allergens : [],
    address: d.address ?? '',
    city: d.city ?? '',
    state: d.state ?? '',
    pincode: d.pincode ?? '',
    emergencyContactName: d.emergency_contact_name ?? '',
    emergencyContactPhone: d.emergency_contact_phone ?? '',
  };
}

/** Map frontend camelCase update payload → backend snake_case */
function mapUpdateToBackend(data: UpdateProfilePayload): Record<string, any> {
  const out: Record<string, any> = {};
  if (data.firstName !== undefined) out.first_name = data.firstName;
  if (data.lastName !== undefined) out.last_name = data.lastName;
  if (data.address !== undefined) out.address = data.address;
  if (data.city !== undefined) out.city = data.city;
  if (data.state !== undefined) out.state = data.state;
  if (data.pincode !== undefined) out.pincode = data.pincode;
  if (data.allergens !== undefined) out.allergens = data.allergens;
  if (data.emergencyContactName !== undefined) out.emergency_contact_name = data.emergencyContactName;
  if (data.emergencyContactPhone !== undefined) out.emergency_contact_phone = data.emergencyContactPhone;
  return out;
}

function unwrap(res: any): any {
  const body = res.data;
  return body?.data !== undefined ? body.data : body;
}

export const profileApi = {
  /**
   * GET /patients/me → PatientProfile
   */
  getProfile: async (): Promise<PatientProfile> => {
    try {
      const res = await apiClient.get('/patients/me');
      return mapBackendToProfile(unwrap(res));
    } catch (error: any) {
      const msg = error?.response?.data?.message ?? 'Failed to load profile.';
      throw new Error(msg);
    }
  },

  /**
   * PATCH /patients/me → PatientProfile
   */
  updateProfile: async (data: UpdateProfilePayload): Promise<PatientProfile> => {
    try {
      const body = mapUpdateToBackend(data);
      const res = await apiClient.patch('/patients/me', body);
      return mapBackendToProfile(unwrap(res));
    } catch (error: any) {
      const msg = error?.response?.data?.message ?? 'Failed to update profile.';
      throw new Error(msg);
    }
  },
};
