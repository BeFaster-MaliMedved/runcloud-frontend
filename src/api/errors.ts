import { AuthenticationRequiredError } from "../auth/AuthContext";
import { ApiError, ApiTimeoutError } from "./client";

/** User-facing messages for any error thrown by the API layer. */
export function errorMessages(error: unknown): string[] {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return ["Your session is no longer valid. Please sign in again."];
    }
    if (error.status === 503) {
      return ["The service is temporarily unavailable. Please try again shortly."];
    }
    const fields = error.fieldErrors;
    return fields.length > 0 ? fields : [error.message];
  }
  if (error instanceof ApiTimeoutError) {
    return ["The server took too long to respond. Please try again."];
  }
  if (error instanceof AuthenticationRequiredError) {
    return [error.message];
  }
  if (error instanceof TypeError) {
    return ["Cannot reach the RunCloud API. Check your connection and try again."];
  }
  return [error instanceof Error ? error.message : "Something went wrong."];
}
