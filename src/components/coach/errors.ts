import { ApiError } from "../../api/client";
import { errorMessages } from "../../api/errors";

/** The coach service's messages are written for users (stale plan, LLM down, ...): show them. */
export function coachErrorText(error: unknown): string | null {
  if (error === null || error === undefined) return null;
  if (error instanceof ApiError && error.status !== 401 && error.message) {
    return error.message;
  }
  return errorMessages(error).join(" ");
}
