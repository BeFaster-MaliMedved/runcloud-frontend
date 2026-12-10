import { ApiError } from "../../api/client";

/** The value of a 404 answer is "nothing there", not an error. */
export async function orNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function isConflict(error: unknown, code: string): error is ApiError {
  return error instanceof ApiError && error.status === 409 && error.code === code;
}

/** Today's calendar date in the browser's time zone. */
export function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${String(now.getFullYear())}-${month}-${day}`;
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}
