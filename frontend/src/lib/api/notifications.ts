import { apiFetch, buildQueryString } from "./client";

export type NotificationMetadata = Record<string, string | number | boolean | null | undefined>;

export interface NotificationItem {
  _id: string;
  user: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  metadata?: NotificationMetadata;
  createdAt: string;
}

export const getNotifications = (
  params: { page?: number; limit?: number; unreadOnly?: boolean } = {},
): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
  pagination: { page: number; limit: number; total: number; pages: number };
}> => {
  const query = buildQueryString(params);
  return apiFetch(`/api/v1/notifications${query ? `?${query}` : ""}`);
};

export const markAllNotificationsRead = () => apiFetch<{ message: string }>("/api/v1/notifications/read", { method: "PATCH" });

export const markNotificationRead = (id: string) =>
  apiFetch<{ message: string; notification: NotificationItem }>(`/api/v1/notifications/${id}/read`, { method: "PATCH" });
