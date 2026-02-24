export interface Appointment {
  id: string;
  doctorName: string;
  specialty: string;
  date: string;
  time: string;
  status: 'CONFIRMED' | 'PENDING' | 'CANCELLED';
  doctorInitials?: string;
}

export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  time: string;
  taken: boolean;
}

export interface PatientDashboard {
  patientName: string;
  patientId: string;
  nextAppointment: Appointment | null;
  medicines: Medicine[];
  totalMedicinesForToday: number;
  medicinesTaken: number;
}
