export type Language = "en" | "pcm";
export type Difficulty = "simple" | "intermediate" | "complex";

export interface CaseSummary {
  id: string;
  department: string;
  difficulty: Difficulty;
  title: string;
  presentation: string;
  image?: { url: string; modality: string; alt: string; credit: string };
}

export interface ImageReading {
  rating: "good" | "partial" | "needs_work";
  correct: string[];
  missed: string[];
  teachingPoint: string;
  imageMismatch: boolean;
}

export interface Feedback {
  overallSummary: string;
  strengths: string[];
  missed: { item: string; whyItMatters: string }[];
  reasoningFeedback: string;
  redFlagsMissed: string[];
  diagnosisAssessment: "supported" | "partially_supported" | "not_supported";
  improvements: string[];
  suggestedStudy: string[];
}

export interface PatientRecord {
  presentingComplaint: string;
  historyOfComplaint: string;
  associatedSymptoms: string[];
  pastMedicalHistory: string;
  medications: string;
  allergies: string;
  unknown: string[];
  suggestedUrgency: "emergency_now" | "urgent_in_person" | "consultation" | "general_info";
  clinicianNote: string;
}

export type TestId = "bp" | "fbc" | "glucose" | "urinalysis" | "malaria" | "lipid";
export interface LabParameter { name: string; value: string; unit?: string; reference?: string; flag: "normal" | "high" | "low" | "abnormal" }
export interface LabResult { test: TestId; label: string; parameters: LabParameter[]; note?: string }

export type Role = "student" | "intern" | "patient" | "doctor" | "admin" | "viewer";
export type AdminUser = {
  id: string; name: string; email: string; role: Role; verified: boolean; emailVerified: boolean;
  suspended: boolean; createdAt: number; lastLogin: number | null;
};
export type AuditEvent = { id: number; user_id: string | null; user_email: string | null; event: string; detail: string | null; ip: string | null; created_at: number };
export type FeedbackItem = {
  id: string; role: Role; rating: number | null; category: "idea" | "problem" | "praise" | "other"; message: string;
  page: string | null; status: "new" | "done"; createdAt: number; userName: string | null; userEmail: string | null;
};
export type PlatformStats = {
  users: { students: number; interns: number; patients: number; doctors: number; total: number };
  doctorsVerified: number; doctorsPending: number; newLast7: number; newLast30: number;
  simulations: number; intakes: number; consultations: number; daily: { date: string; count: number }[];
};
export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  verified: boolean;
  /** Admins only. The owner has every permission; staff have the ones the owner gave them. */
  scopes?: string[];
  owner?: boolean;
}

export type TeamMember = { id: string; name: string; email: string; role: Role; owner: boolean; scopes: string[]; suspended: boolean; createdAt: number; lastLogin: number | null };

/** Backend origin. Empty in local dev (Vite proxies /api); set VITE_API_URL for a separate backend (e.g. Render). */
const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/$/, "");
export const apiUrl = (path: string) => `${API_BASE}${path}`;

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // The session lives in an httpOnly cookie that the browser sends for us; JavaScript never sees the token.
  const res = await fetch(apiUrl(`/api${path}`), {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `Request failed (${res.status})`, res.status, (data as { code?: string }).code);
  return data as T;
}

const del = <T,>(path: string, body: unknown) =>
  request<T>(path, { method: "DELETE", body: JSON.stringify(body) });
const put = <T,>(path: string, body: unknown) =>
  request<T>(path, { method: "PUT", body: JSON.stringify(body) });
const post = <T,>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) });

export interface LearningHistory {
  totals: { started: number; completed: number };
  recurringOmissions: { item: string; count: number }[];
  sessions: {
    id: string;
    title: string;
    department?: string;
    difficulty?: Difficulty;
    submitted: boolean;
    diagnosisAssessment: string | null;
    createdAt: number;
  }[];
}

export type ConsultStatus = "requested" | "accepted" | "declined" | "completed" | "cancelled";
export interface Consultation {
  id: string;
  status: ConsultStatus;
  reason: string;
  doctorNote: string | null;
  createdAt: number;
  doctorName?: string;
  specialty?: string | null;
  patientName?: string;
}
export interface ChatMessageView { id: string; mine: boolean; from: "doctor" | "patient"; body: string; createdAt: number }
export interface DoctorEntry { id: string; name: string; specialty: string; bio: string }
export interface PendingDoctor { user_id: string; name: string; email: string; mdcn_number: string; specialty: string; bio: string; status: string }

export const api = {
  doctorProfile: () => request<{ profile: { status: string; specialty: string; mdcn_number: string } | null }>("/doctor/profile"),
  saveDoctorProfile: (b: { mdcnNumber: string; specialty: string; bio: string }) =>
    post<{ status: string; notice: string }>("/doctor/profile", b),
  adminUsers: (p: { q?: string; role?: string; offset?: number }) => {
    const s = new URLSearchParams(); if (p.q) s.set("q", p.q); if (p.role) s.set("role", p.role); if (p.offset) s.set("offset", String(p.offset));
    return request<{ users: AdminUser[]; total: number }>(`/admin/users?${s}`);
  },
  suspendUser: (id: string, suspend: boolean) => post<{ ok: boolean }>(`/admin/users/${id}/suspend`, { suspend }),
  signOutUser: (id: string) => post<{ ok: boolean }>(`/admin/users/${id}/signout`, {}),
  team: () => request<{ members: TeamMember[] }>("/admin/team"),
  addTeamMember: (b: { email: string; name: string; kind: "staff" | "viewer"; scopes: string[] }) => post<{ id: string; email: string; password: string }>("/admin/team", b),
  setScopes: (id: string, scopes: string[]) => post<{ ok: boolean }>(`/admin/team/${id}/scopes`, { scopes }),
  adminCounts: () => request<{ feedbackNew: number | null; doctorsPending: number | null }>("/admin/counts"),
  announcement: () => request<{ message: string }>("/announcement"),
  setAnnouncement: (message: string) => put<{ ok: boolean }>("/admin/announcement", { message }),
  adminAudit: () => request<{ events: AuditEvent[] }>("/admin/audit?limit=200"),
  sendFeedback: (b: { rating?: number; category: string; message: string; page?: string }) => post<{ ok: boolean }>("/feedback", b),
  adminFeedback: (status: "new" | "done" | "all") => request<{ items: FeedbackItem[]; newCount: number; doneCount: number; averageRating: number | null }>(`/admin/feedback?status=${status}`),
  setFeedbackStatus: (id: string, status: "new" | "done") => post<{ ok: boolean }>(`/admin/feedback/${id}/status`, { status }),
  adminStats: () => request<PlatformStats>("/admin/stats"),
  adminDoctors: (status = "pending") => request<{ doctors: PendingDoctor[] }>(`/admin/doctors?status=${status}`),
  reviewDoctor: (userId: string, approve: boolean) => post<{ ok: boolean }>(`/admin/doctors/${userId}/review`, { approve }),
  doctors: () => request<{ doctors: DoctorEntry[] }>("/doctors"),
  requestConsult: (b: { doctorId: string; triageSessionId: string; reason: string; shareSummary: boolean }) =>
    post<{ id: string; status: string; notice: string }>("/consultations", b),
  consultations: () => request<{ consultations: Consultation[] }>("/consultations"),
  consultation: (id: string) =>
    request<Consultation & { record: PatientRecord | null; recordShared: boolean; notice: string }>(`/consultations/${id}`),
  respondConsult: (id: string, action: "accept" | "decline" | "complete", note?: string) =>
    post<{ status: ConsultStatus }>(`/consultations/${id}/respond`, { action, note }),
  consultMessages: (id: string) => request<{ status: ConsultStatus; messages: ChatMessageView[] }>(`/consultations/${id}/messages`),
  sendConsultMessage: (id: string, body: string) =>
    post<{ messages: ChatMessageView[]; emergencyNotice?: string }>(`/consultations/${id}/messages`, { body }),
  cancelConsult: (id: string) => post<{ status: string }>(`/consultations/${id}/cancel`, {}),
  register: (b: { email: string; password: string; name: string; role: Exclude<Role, "admin">; acceptTerms: true }) =>
    post<{ user?: User; pending?: boolean; message?: string }>("/auth/register", b),
  login: (email: string, password: string) => post<{ user: User }>("/auth/login", { email, password }),
  logout: () => post<{ ok: boolean }>("/auth/logout", {}),
  deleteAccount: (password: string) => del<{ ok: boolean }>("/me", { password }),
  verifyEmail: (token: string) => post<{ ok: boolean }>("/auth/verify-email", { token }),
  resendVerification: (email: string) => post<{ message: string }>("/auth/resend-verification", { email }),
  forgotPassword: (email: string) => post<{ message: string }>("/auth/forgot-password", { email }),
  resetPassword: (token: string, password: string) => post<{ ok: boolean }>("/auth/reset-password", { token, password }),
  me: () => request<{ user: User }>("/auth/me"),
  learning: () => request<LearningHistory>("/me/learning"),
  records: () =>
    request<{ records: { id: string; createdAt: number; emergency: boolean; record: PatientRecord | null }[] }>("/me/records"),
  health: () => request<{ ok: boolean; mockLlm: boolean; demo?: boolean }>("/health"),
  readImage: (id: string, interpretation: string) =>
    post<{ reading: ImageReading; disclaimer: string }>(`/simulation/${id}/image-read`, { interpretation }),
  cases: () => request<{ departments: string[]; cases: CaseSummary[] }>("/cases"),
  startSim: (caseId: string, language: Language) =>
    post<{ sessionId: string; case: CaseSummary; notice: string }>("/simulation/start", { caseId, language }),
  labTests: () => request<{ tests: { id: TestId; label: string }[]; disclaimer: string }>("/simulation/tests"),
  requestTest: (id: string, test: TestId) => post<{ result: LabResult; disclaimer: string }>(`/simulation/${id}/test`, { test }),
  simMessage: (id: string, message: string) => post<{ reply: string }>(`/simulation/${id}/message`, { message }),
  simSubmit: (
    id: string,
    body: { historySummary: string; diagnosis: string; differentials: string[]; reasoning?: string },
  ) =>
    post<{
      feedback: Feedback;
      reveal: { diagnosis: string; differentials: string[]; learningPoints: string[] };
      disclaimer: string;
    }>(`/simulation/${id}/submit`, body),
  startTriage: (language: Language, consent: boolean) =>
    post<{ sessionId: string; disclaimer: string; message: string }>("/triage/start", { language, consent }),
  triageMessage: (id: string, message: string) =>
    post<{ emergency: boolean; message: string }>(`/triage/${id}/message`, { message }),
  triageRecord: (id: string) =>
    post<{ record: PatientRecord; status: string; notice: string }>(`/triage/${id}/record`, {}),
};
