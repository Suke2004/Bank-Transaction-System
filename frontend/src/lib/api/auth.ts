import { apiFetch } from "./client";

export interface NotificationPreferences {
  emailOnLogin: boolean;
  emailOnTransaction: boolean;
  emailOnSuspicious: boolean;
}

export interface User {
  _id: string;
  email: string;
  name: string;
  role: "customer" | "teller" | "manager" | "admin" | "superAdmin";
  createdAt?: string;
  notificationPreferences: NotificationPreferences;
  totpEnabled?: boolean;
  kycStatus?: "PENDING" | "VERIFIED" | "RESTRICTED";
  lastLoginAt?: string | null;
  lastLoginIp?: string;
}

export interface Session {
  _id: string;
  deviceInfo: string;
  ipAddress: string;
  lastUsedAt: string;
  createdAt: string;
}

export interface AuthOtpInitResponse {
  message: string;
  pendingOtp?: boolean;
  userId?: string;
}

export interface AuthLoginSuccessResponse {
  message?: string;
  user: User;
  token: string;
}

export const registerUser = (body: { name: string; email: string; password: string }) =>
  apiFetch<AuthOtpInitResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(body),
    skipAuthRefresh: true,
  });

export const verifyEmail = (body: { userId: string; otp: string }) =>
  apiFetch<AuthLoginSuccessResponse>("/api/v1/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ ...body, purpose: "REGISTER" }),
    skipAuthRefresh: true,
  });

export const loginUser = (body: { email: string; password: string }) =>
  apiFetch<AuthOtpInitResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
    skipAuthRefresh: true,
  });

export const verifyLoginOtp = (body: { userId: string; otp: string }) =>
  apiFetch<AuthLoginSuccessResponse>("/api/v1/auth/verify-login-otp", {
    method: "POST",
    body: JSON.stringify({ ...body, purpose: "LOGIN" }),
    skipAuthRefresh: true,
  });

export const logoutUser = () => apiFetch<{ message: string }>("/api/v1/auth/logout", { method: "POST" });

export const getMe = () => apiFetch<{ user: User; hasPinSetup: boolean }>("/api/v1/auth/me");

export const changePassword = (body: { currentPassword: string; newPassword: string; otp: string }) =>
  apiFetch<{ message: string }>("/api/v1/auth/change-password", { method: "PATCH", body: JSON.stringify(body) });

export const changeName = (body: { name: string; password: string }) =>
  apiFetch<{ message: string; user: User }>("/api/v1/auth/change-name", { method: "PATCH", body: JSON.stringify(body) });

export const forgotPassword = (body: { email: string }) =>
  apiFetch<{ message: string }>("/api/v1/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(body),
    skipAuthRefresh: true,
  });

export const resetPassword = (body: { email?: string; userId?: string; otp: string; newPassword: string }) =>
  apiFetch<{ message: string }>("/api/v1/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(body),
    skipAuthRefresh: true,
  });

export const resendOtp = (body: { userId?: string; email?: string; purpose: "LOGIN" | "REGISTER" | "FORGOT_PASSWORD" }) =>
  apiFetch<{ message: string }>("/api/v1/auth/resend-otp", {
    method: "POST",
    body: JSON.stringify(body),
    skipAuthRefresh: true,
  });

export const sendAuthOtp = (purpose: "CHANGE_PASSWORD" | "CHANGE_PIN" | "ADD_BENEFICIARY" | "CLOSE_ACCOUNT" | "HIGH_VALUE_TRANSFER") =>
  apiFetch<{ message: string }>("/api/v1/auth/send-otp", { method: "POST", body: JSON.stringify({ purpose }) });

// PIN setup & verification
export const setupPin = (pin: string) =>
  apiFetch<{ message: string }>("/api/v1/auth/pin/setup", { method: "POST", body: JSON.stringify({ pin }) });

// Authenticator TOTP (2FA)
export const setupTotp = () =>
  apiFetch<{ secret: string; otpauthUrl: string }>("/api/v1/auth/totp/setup", { method: "POST" });

export const verifyTotpSetup = (code: string) =>
  apiFetch<{ message: string; totpEnabled: boolean }>("/api/v1/auth/totp/verify", {
    method: "POST",
    body: JSON.stringify({ code }),
  });

export const disableTotp = (code: string) =>
  apiFetch<{ message: string; totpEnabled: boolean }>("/api/v1/auth/totp/disable", {
    method: "POST",
    body: JSON.stringify({ code }),
  });

export const verifyPin = (pin: string) =>
  apiFetch<{ message: string; valid: boolean }>("/api/v1/auth/pin/verify", { method: "POST", body: JSON.stringify({ pin }) });

export const changePin = (body: { currentPin: string; newPin: string; otp: string }) =>
  apiFetch<{ message: string }>("/api/v1/auth/pin/change", { method: "PUT", body: JSON.stringify(body) });

export const sendPinChangeOtp = () => apiFetch<{ message: string }>("/api/v1/auth/pin/send-otp", { method: "POST" });

// Session management
export const getSessions = (): Promise<{ sessions: Session[] }> => apiFetch("/api/v1/auth/sessions");

export const revokeSession = (id: string) =>
  apiFetch<{ message: string }>(`/api/v1/auth/sessions/${id}`, { method: "DELETE" });

export const revokeAllSessions = () =>
  apiFetch<{ message: string }>("/api/v1/auth/sessions", { method: "DELETE" });

// Notification Preferences
export const updateNotificationPrefs = (prefs: Partial<NotificationPreferences>) =>
  apiFetch<{ message: string; notificationPreferences: NotificationPreferences }>("/api/v1/auth/notifications", {
    method: "PATCH",
    body: JSON.stringify(prefs),
  });
