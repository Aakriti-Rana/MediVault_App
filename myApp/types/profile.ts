export type Gender = 'Male' | 'Female' | 'Other';
export type MaritalStatus = 'Single' | 'Married' | 'Divorced' | 'Widowed';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export interface PatientProfile {
  id: string;
  patientId: string; // e.g. "MV-2025-0001"
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  dateOfBirth: string; // ISO date string
  gender: Gender;
  maritalStatus: MaritalStatus;
  height: number; // cm
  weight: number; // kg
  bloodGroup: BloodGroup;
  allergens: string[];
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  dateOfBirth?: string;
  gender?: Gender;
  maritalStatus?: MaritalStatus;
  height?: number;
  weight?: number;
  bloodGroup?: BloodGroup;
  allergens?: string[];
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export interface BMIInfo {
  value: number;
  category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  color: string;
}
