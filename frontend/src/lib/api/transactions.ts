import { apiFetch, BASE_PATH, buildQueryString } from "./client";

export interface Transaction {
  _id: string;
  fromAccount: {
    _id: string;
    nickname: string;
    user: { _id?: string; name: string; email: string };
  };
  toAccount: {
    _id: string;
    nickname: string;
    user: { _id?: string; name: string; email: string };
  };
  status: "PENDING" | "COMPLETED" | "FAILED" | "REVERSED";
  amount: number;
  idempotencyKey: string;
  description: string;
  rail?: string;
  utr?: string;
  flagged: boolean;
  flagReason?: string;
  reversedBy?: string;
  reversedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionPayload {
  fromAccount: string;
  toAccount: string;
  amount: number;
  pin: string;
  idempotencyKey: string;
  description?: string;
  otpToken?: string;
  rail?: "INTERNAL" | "IMPS" | "NEFT" | "RTGS";
}

export const createTransaction = (
  body: TransactionPayload,
): Promise<{
  pendingOtp?: boolean;
  thresholdRupees?: number;
  message: string;
  transaction?: Transaction;
}> => apiFetch("/api/v1/transaction", { method: "POST", body: JSON.stringify(body) });

export const getTransactions = (
  params: { status?: string; direction?: "SENT" | "RECEIVED"; from?: string; to?: string; search?: string; page?: number; limit?: number } = {},
): Promise<{
  transactions: Transaction[];
  pagination: { page: number; limit: number; total: number; pages: number };
}> => {
  const query = buildQueryString(params);
  return apiFetch(`/api/v1/transaction${query ? `?${query}` : ""}`);
};

export const exportTransactionsCsvUrl = (
  params: { status?: string; direction?: "SENT" | "RECEIVED"; from?: string; to?: string; search?: string } = {},
): string => {
  const query = buildQueryString(params);
  return `${BASE_PATH}/api/v1/transaction/export/csv${query ? `?${query}` : ""}`;
};

export const getTransactionDetail = (id: string): Promise<{ transaction: Transaction }> =>
  apiFetch(`/api/v1/transaction/${id}`);

export const fundAccountInitial = (body: { toAccount: string; amount: number; idempotencyKey: string }) =>
  apiFetch<{ message: string; transaction: Transaction }>("/api/v1/transaction/system/initial-funds", {
    method: "POST",
    body: JSON.stringify(body),
  });
