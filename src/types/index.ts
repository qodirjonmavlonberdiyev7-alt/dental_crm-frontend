// ─── Auth ────────────────────────────────────────────────────────────────────
export type UserRole = "SUPER_ADMIN" | "CLINIC_ADMIN" | "DOCTOR" | "ASSISTANT" | "NURSE" | "PATIENT";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  clinics?: UserClinic[];
}

export interface UserClinic {
  id: string;
  clinicId: string;
  isPrimary: boolean;
  clinic: { id: string; name: string; timezone: string };
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// ─── Patient ─────────────────────────────────────────────────────────────────
export interface Patient {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  gender?: "male" | "female" | "other";
  address?: string;
  bloodType?: string;
  allergies: string[];
  medicalHistory?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  _count?: { appointments: number; treatments: number };
}

export interface PatientDetail extends Patient {
  appointments: AppointmentSummary[];
  treatments: TreatmentSummary[];
  debts: Debt[];
  files: PatientFile[];
}

// ─── Appointment ─────────────────────────────────────────────────────────────
export type AppointmentStatus =
  | "PENDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export interface Appointment {
  id: string;
  title: string;
  notes?: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  cancelReason?: string;
  patient: { id: string; fullName: string; phone: string };
  doctor: { id: string; firstName: string; lastName: string };
  service?: { id: string; name: string; price: number };
  createdAt: string;
}

export interface AppointmentSummary {
  id: string;
  title: string;
  startTime: string;
  status: AppointmentStatus;
  doctor: { firstName: string; lastName: string };
}

// ─── Treatment ───────────────────────────────────────────────────────────────
export interface Treatment {
  id: string;
  patientId: string;
  toothNumber?: number;
  procedure: string;
  diagnosis?: string;
  notes?: string;
  price: number;
  createdAt: string;
  doctor: { id: string; firstName: string; lastName: string };
  appointment?: { startTime: string; title: string };
}

export interface TreatmentSummary {
  id: string;
  procedure: string;
  price: number;
  createdAt: string;
  doctor: { firstName: string; lastName: string };
}

// ─── Billing ─────────────────────────────────────────────────────────────────
export type PaymentMethod = "CASH" | "CARD" | "TRANSFER" | "INSURANCE";
export type PaymentStatus = "PENDING" | "PAID" | "PARTIAL" | "REFUNDED";

export interface Payment {
  id: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  description?: string;
  receiptNumber?: string;
  paidAt?: string;
  createdAt: string;
  patient: { id: string; fullName: string; phone: string };
}

export interface Debt {
  id: string;
  amount: number;
  remaining: number;
  description?: string;
  dueDate?: string;
  isPaid: boolean;
  paidAt?: string;
  createdAt: string;
  patient?: { id: string; fullName: string; phone: string };
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  price: number;
  duration: number;
  isActive: boolean;
}

// ─── Reports ─────────────────────────────────────────────────────────────────
export interface RevenueReport {
  period: { from: string; to: string };
  totalRevenue: number;
  transactionCount: number;
  byMethod: Record<string, number>;
  byPeriod: { period: string; revenue: number }[];
  outstandingDebt: number;
  outstandingDebtCount: number;
}

export interface PatientStatsReport {
  period: { from: string; to: string };
  totalPatients: number;
  newPatients: number;
  activePatients: number;
  retentionRate: string;
  byGender: { gender: string; count: number }[];
  topPatientsByVisits: { id: string; fullName: string; _count: { appointments: number } }[];
}

export interface DoctorPerformanceReport {
  period: { from: string; to: string };
  doctors: {
    doctor: { id: string; name: string };
    appointments: number;
    completedAppointments: number;
    completionRate: string;
    treatments: number;
    revenue: number;
  }[];
  totals: { appointments: number; treatments: number; revenue: number };
}

// ─── File ────────────────────────────────────────────────────────────────────
export interface PatientFile {
  id: string;
  name: string;
  type: string;
  createdAt: string;
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}
