export type Gender = 'Male' | 'Female' | 'Other';
export type MaritalStatus = 'Single' | 'Married' | 'Divorced' | 'Widowed';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

/** Frontend-facing patient profile (camelCase) */
export interface PatientProfile {
  id: string;            // _id from backend
  patientId: string;     // patient_id (number) or hospital_mrn
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  dateOfBirth: string;   // ISO date string
  gender: Gender;
  maritalStatus: MaritalStatus;
  height: number;        // cm – from latest vitals, 0 if none
  weight: number;        // kg – from latest vitals, 0 if none
  bloodGroup: BloodGroup;
  allergens: string[];
  address: string;
  city: string;
  state: string;
  pincode: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

/**
 * Fields the patient can update via PATCH /patients/me.
 * Note: email, phone, dob, gender, blood_group are immutable on the backend.
 */
export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  allergens?: string[];
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export interface BMIInfo {
  value: number;
  category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese' | 'N/A';
  color: string;
}
