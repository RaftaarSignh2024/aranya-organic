export interface ApiEnvelope<T = unknown> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  errorCode?: string;
  details?: string[];
  timestamp?: string;
}

const TOKEN_KEY = "aranya_token_v1";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function unwrapApi<T = Record<string, unknown>>(json: unknown): T {
  if (
    json &&
    typeof json === "object" &&
    "success" in json &&
    "data" in json
  ) {
    return (json as ApiEnvelope<T>).data;
  }
  return json as T;
}

export function getApiError(json: unknown, fallback = "Something went wrong"): string {
  if (!json || typeof json !== "object") return fallback;
  const obj = json as { message?: string | string[]; error?: string };
  if (Array.isArray(obj.message)) return obj.message[0] || fallback;
  return obj.message || obj.error || fallback;
}

export async function apiJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; message: string; data: T }> {
  const token = getStoredToken();
  const headers = new Headers(init?.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });
  const raw = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    status: res.status,
    message: getApiError(raw, res.ok ? "Success" : "Request failed"),
    data: unwrapApi<T>(raw),
  };
}
