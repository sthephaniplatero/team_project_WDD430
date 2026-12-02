import type { ApiErrorBody } from "@/lib/api-response";

/** Reads the API's { error } body (SPECIFICATION.md §7.2) from a failed fetch response. */
export async function readApiError(response: Response): Promise<ApiErrorBody["error"]> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body?.error?.message) return body.error;
  } catch {
    // Not JSON (e.g. a gateway error page): fall through to the generic message.
  }
  return { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." };
}
