import { config } from "../config";

export interface ApiResponse {
  status: number;
  ok: boolean;
  body: unknown;
}

export class ApiTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs} ms`);
    this.name = "ApiTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/**
 * GET a JSON resource through the API gateway. Resolves for any HTTP status (callers decide
 * what a non-2xx means); rejects on network failure or timeout.
 */
export async function getJson(path: string, timeoutMs = 5000): Promise<ApiResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${config.apiBaseUrl}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    return { status: response.status, ok: response.ok, body: await readJson(response) };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiTimeoutError(timeoutMs);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** A non-2xx answer from the API, carrying the backend's JSON error envelope. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly details: unknown;

  constructor(status: number, message: string, code: string | null, details: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Field-level validation messages from a 422 response, if any. */
  get fieldErrors(): string[] {
    if (!Array.isArray(this.details)) {
      return [];
    }
    return this.details.flatMap((item: unknown) => {
      if (item && typeof item === "object" && "msg" in item && typeof item.msg === "string") {
        return [item.msg.replace(/^Value error, /, "")];
      }
      return [];
    });
  }
}

export type TokenProvider = () => Promise<string>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
}

/**
 * Authenticated JSON request through the gateway. Adds the bearer token, parses the backend's
 * error envelope into ApiError, and returns null for 204 responses.
 */
export async function apiRequest<T>(
  path: string,
  getToken: TokenProvider,
  { method = "GET", body, timeoutMs = 10000 }: RequestOptions = {},
): Promise<T> {
  const token = await getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${config.apiBaseUrl}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiTimeoutError(timeoutMs);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) {
    return null as T;
  }
  const payload = await readJson(response);
  if (!response.ok) {
    throw toApiError(response.status, payload);
  }
  return payload as T;
}

function toApiError(status: number, payload: unknown): ApiError {
  const envelope =
    payload && typeof payload === "object" && "error" in payload ? payload.error : null;
  if (envelope && typeof envelope === "object") {
    const message = "message" in envelope ? String(envelope.message) : `HTTP ${status}`;
    const code = "code" in envelope ? String(envelope.code) : null;
    const details = "details" in envelope ? envelope.details : null;
    return new ApiError(status, message, code, details);
  }
  return new ApiError(status, `Request failed (HTTP ${status}).`, null, null);
}
