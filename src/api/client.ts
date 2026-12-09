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
