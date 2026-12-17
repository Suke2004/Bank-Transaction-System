export const BASE_PATH = "/v2";

export interface ApiError {
  status?: number;
  message: string;
  errors?: Array<{ field: string; message: string }>;
}

export function getErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg.length > 0) return msg;
  }
  return fallback;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      sp.append(key, String(value));
    }
  }
  return sp.toString();
}

interface ApiFetchOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

interface RefreshSubscriber {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}

let isRefreshing = false;
let refreshSubscribers: RefreshSubscriber[] = [];

const subscribeTokenRefresh = (subscriber: RefreshSubscriber) => {
  refreshSubscribers.push(subscriber);
};

const onRefreshed = () => {
  refreshSubscribers.forEach((sub) => sub.resolve(true));
  refreshSubscribers = [];
};

const onRefreshFailed = (err: unknown) => {
  refreshSubscribers.forEach((sub) => sub.reject(err));
  refreshSubscribers = [];
};

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const errorJson = (await res.json().catch(() => ({}))) as Partial<ApiError>;
    return Promise.reject({
      status: res.status,
      message: errorJson.message || "Something went wrong",
      errors: errorJson.errors || [],
    } satisfies ApiError);
  }

  const contentType = res.headers.get("content-type");
  if (contentType && contentType.includes("text/csv")) {
    return (await res.text()) as unknown as T;
  }

  return (await res.json().catch(() => ({}))) as T;
}

/**
 * Custom fetch wrapper that includes credentials, processes JSON requests,
 * and handles 401 token refresh rotation transparently.
 */
export const apiFetch = async <T = unknown>(endpoint: string, options: ApiFetchOptions = {}): Promise<T> => {
  const url = endpoint.startsWith("http") ? endpoint : `${BASE_PATH}${endpoint}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const fetchOptions: RequestInit = {
    ...options,
    headers,
    credentials: "include",
  };

  const response = await fetch(url, fetchOptions);

  if (response.status === 401 && !options.skipAuthRefresh && endpoint !== "/api/v1/auth/refresh") {
    if (!isRefreshing) {
      isRefreshing = true;

      try {
        const refreshRes = await fetch(`${BASE_PATH}/api/v1/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (refreshRes.ok) {
          isRefreshing = false;
          onRefreshed();
        } else {
          isRefreshing = false;
          const sessionErr: ApiError = { status: 401, message: "Session expired. Please log in again." };
          onRefreshFailed(sessionErr);
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("unauthorized-session-expired"));
          }
          return Promise.reject(sessionErr);
        }
      } catch (refreshErr) {
        isRefreshing = false;
        onRefreshFailed(refreshErr);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("unauthorized-session-expired"));
        }
        return Promise.reject(refreshErr);
      }
    }

    return new Promise<T>((resolve, reject) => {
      subscribeTokenRefresh({
        resolve: () => {
          const retriedHeaders = new Headers(options.headers || {});
          if (!retriedHeaders.has("Content-Type") && !(options.body instanceof FormData)) {
            retriedHeaders.set("Content-Type", "application/json");
          }
          fetch(url, { ...fetchOptions, headers: retriedHeaders })
            .then((res) => parseResponse<T>(res))
            .then(resolve)
            .catch(reject);
        },
        reject,
      });
    });
  }

  return parseResponse<T>(response);
};
