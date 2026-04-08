import api from "./api";
import type {
  AuthTokens, User, Patient, PatientDetail, Appointment,
  Treatment, Payment, Debt, Service, RevenueReport,
  PatientStatsReport, DoctorPerformanceReport, PaginatedResult, ApiResponse,
} from "@/types";

// ─── Unwrap helper ────────────────────────────────────────────────────────────
const unwrap = <T>(res: { data: ApiResponse<T> }): T => res.data.data;

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authService = {
  login: (email: string, password: string) =>
    api.post<ApiResponse<AuthTokens>>("/auth/login", { email, password }).then(unwrap),

  register: (data: {
    firstName: string; lastName: string; email: string;
    password: string; phone?: string; role: string; clinicId?: string;
  }) => api.post<ApiResponse<AuthTokens>>("/auth/register", data).then(unwrap),

  refresh: (refreshToken: string) =>
    api.post<ApiResponse<AuthTokens>>("/auth/refresh", { refreshToken }).then(unwrap),

  logout: () => api.post("/auth/logout"),

  me: () => api.get<ApiResponse<User>>("/auth/me").then(unwrap),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.patch("/auth/change-password", { currentPassword, newPassword }),
};

// ─── Patients ─────────────────────────────────────────────────────────────────
export const patientService = {
  list: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    gender?: string;
    hasDebt?: string | boolean;
    dateFrom?: string;
    dateTo?: string;
  }) => api.get<ApiResponse<PaginatedResult<Patient>>>("/patients", { params }).then(unwrap),

  get: (id: string) =>
    api.get<ApiResponse<PatientDetail>>(`/patients/${id}`).then(unwrap),

  create: (data: Partial<Patient>) =>
    api.post<ApiResponse<Patient>>("/patients", data).then(unwrap),

  update: (id: string, data: Partial<Patient>) =>
    api.patch<ApiResponse<Patient>>(`/patients/${id}`, data).then(unwrap),

  delete: (id: string) => api.delete(`/patients/${id}`),

  getDebts: (id: string) =>
    api.get<ApiResponse<{ debts: Debt[]; totalOutstanding: number }>>(`/patients/${id}/debts`).then(unwrap),
};

// ─── Appointments ─────────────────────────────────────────────────────────────
export const appointmentService = {
  list: (params?: {
    page?: number; limit?: number; doctorId?: string;
    patientId?: string; status?: string; dateFrom?: string; dateTo?: string;
  }) => api.get<ApiResponse<PaginatedResult<Appointment>>>("/appointments", { params }).then(unwrap),

  get: (id: string) =>
    api.get<ApiResponse<Appointment>>(`/appointments/${id}`).then(unwrap),

  create: (data: {
    patientId: string; doctorId: string; serviceId?: string;
    title: string; notes?: string; startTime: string; endTime: string;
  }) => api.post<ApiResponse<Appointment>>("/appointments", data).then(unwrap),

  update: (id: string, data: Partial<Appointment & { cancelReason?: string }>) =>
    api.patch<ApiResponse<Appointment>>(`/appointments/${id}`, data).then(unwrap),

  delete: (id: string) => api.delete(`/appointments/${id}`),

  getDoctorSchedule: (doctorId: string, date: string) =>
    api.get<ApiResponse<Appointment[]>>(`/appointments/schedule/${doctorId}`, { params: { date } }).then(unwrap),
};

// ─── Treatments ───────────────────────────────────────────────────────────────
export const treatmentService = {
  listByPatient: (patientId: string, params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<PaginatedResult<Treatment>>>(`/treatments/patient/${patientId}`, { params }).then(unwrap),

  get: (id: string) =>
    api.get<ApiResponse<Treatment>>(`/treatments/${id}`).then(unwrap),

  create: (data: {
    patientId: string; appointmentId?: string; toothNumber?: number;
    procedure: string; diagnosis?: string; notes?: string; price: number;
  }) => api.post<ApiResponse<Treatment>>("/treatments", data).then(unwrap),

  update: (id: string, data: Partial<Treatment>) =>
    api.patch<ApiResponse<Treatment>>(`/treatments/${id}`, data).then(unwrap),
};

// ─── Billing ──────────────────────────────────────────────────────────────────
export const billingService = {
  listPayments: (params?: { page?: number; limit?: number; patientId?: string; status?: string }) =>
    api.get<ApiResponse<PaginatedResult<Payment>>>("/payments", { params }).then(unwrap),

  createPayment: (data: {
    patientId: string; amount: number; method: string; description?: string; debtId?: string;
  }) => api.post<ApiResponse<Payment>>("/payments", data).then(unwrap),

  listDebts: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<PaginatedResult<Debt> & { totalOutstanding: number }>>("/debts", { params }).then(unwrap),

  createDebt: (data: { patientId: string; amount: number; description?: string; dueDate?: string }) =>
    api.post<ApiResponse<Debt>>("/debts", data).then(unwrap),

  listServices: (params?: { page?: number; limit?: number; search?: string }) =>
    api.get<ApiResponse<PaginatedResult<Service>>>("/services", { params }).then(unwrap),

  createService: (data: { name: string; price: number; duration: number; description?: string }) =>
    api.post<ApiResponse<Service>>("/services", data).then(unwrap),

  updateService: (id: string, data: Partial<Service>) =>
    api.patch<ApiResponse<Service>>(`/services/${id}`, data).then(unwrap),

  deleteService: (id: string) => api.delete(`/services/${id}`),
};

// ─── Reports ──────────────────────────────────────────────────────────────────
export const reportService = {
  revenue: (from: string, to: string, groupBy?: string) =>
    api.get<ApiResponse<RevenueReport>>("/reports/revenue", { params: { from, to, groupBy } }).then(unwrap),

  patients: (from: string, to: string) =>
    api.get<ApiResponse<PatientStatsReport>>("/reports/patients", { params: { from, to } }).then(unwrap),

  doctors: (from: string, to: string) =>
    api.get<ApiResponse<DoctorPerformanceReport>>("/reports/doctors", { params: { from, to } }).then(unwrap),

  doctorDetails: (doctorId: string) =>
    api.get<ApiResponse<any>>(`/reports/doctor/${doctorId}`).then(unwrap),
};

// ─── Users ────────────────────────────────────────────────────────────────────

export const userService = {
  list: (params?: { page?: number; limit?: number; clinicId?: string }) =>
    api.get<ApiResponse<any>>("/users", { params }).then(unwrap),

  get: (id: string) => api.get<ApiResponse<User>>(`/users/${id}`).then(unwrap),

  create: (data: any) => api.post<ApiResponse<User>>("/users", data).then(unwrap),

  update: (id: string, data: Partial<User>) =>
    api.patch<ApiResponse<User>>(`/users/${id}`, data).then(unwrap),

  deactivate: (id: string) => api.delete(`/users/${id}`),

  // Klinikalar
  listClinics: (params?: { district?: string; search?: string }) =>
    api.get<ApiResponse<any>>("/users/clinics/all", { params: params || {} }).then(unwrap),

  getClinicsByDistrict: (district: string) =>
    api.get<ApiResponse<any>>(`/users/clinics/by-district/${encodeURIComponent(district)}`).then(unwrap),

  createClinic: (data: any) =>
    api.post<ApiResponse<any>>("/users/clinics/create", data).then(unwrap),

  updateClinic: (clinicId: string, data: any) =>
    api.patch<ApiResponse<any>>(`/users/clinics/${clinicId}`, data).then(unwrap),

  getClinic: (clinicId: string) =>
    api.get<ApiResponse<any>>(`/users/clinics/${clinicId}`).then(unwrap),

  getClinicStats: (clinicId: string) =>
    api.get<ApiResponse<any>>(`/users/clinics/${clinicId}/stats`).then(unwrap),

  deleteClinic: (clinicId: string) =>
    api.delete(`/users/clinics/${clinicId}`),

  doctorDetails: (doctorId: string) =>
    api.get<ApiResponse<any>>(`/reports/doctor/${doctorId}`).then(unwrap),
};

export const fileService = {
  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<ApiResponse<{ avatarUrl: string }>>('/files/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(unwrap);
  },

  getAvatar: (userId: string) =>
    api.get<ApiResponse<{ avatarUrl: string }>>(`/files/avatar/${userId}`).then(unwrap),

  deleteClinic: (clinicId: string) =>
    api.delete(`/users/clinics/${clinicId}`),
};