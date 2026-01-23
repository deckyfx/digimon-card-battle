/**
 * Eden API error handling utility
 * Wraps Eden Treaty API calls to provide consistent error handling
 * Uses double guard (try-catch + Eden error check) for maximum safety
 */

/**
 * Error object returned by tryEdenApi
 */
export interface EdenApiError {
  message: string;
  details?: unknown;
}

/**
 * Extract error message from Eden error response
 */
function getEdenErrorMessage(error: {
  status: number;
  value: {
    type?: string;
    on?: string;
    summary?: string;
    message?: string;
    [key: string]: unknown;
  };
}): string {
  return (
    error.value?.message ||
    error.value?.summary ||
    `Request failed with status ${error.status}`
  );
}

/**
 * Wrapper for Eden API calls that handles both network errors and API errors
 * Returns tuple format: [result, error]
 *
 * @param fn - Function that returns an Eden API promise
 * @returns Tuple of [result, null] on success or [null, error] on failure
 *
 * @example
 * ```typescript
 * const [data, error] = await tryEdenApi(() => Eden.api.players.get());
 *
 * if (error) {
 *   console.error("Failed:", error.message);
 *   return;
 * }
 *
 * // Use data safely
 * if (data.success) {
 *   console.log(data.data);
 * }
 * ```
 */
export async function tryEdenApi<T>(
  fn: () => Promise<{ data: T | null; error: unknown }>
): Promise<[T, null] | [null, EdenApiError]> {
  try {
    // First guard: try-catch for network errors and exceptions
    const response = await fn();

    // Second guard: check if Eden returned an error
    if (response.error) {
      const error = response.error as {
        status: number;
        value: {
          type?: string;
          on?: string;
          summary?: string;
          message?: string;
          [key: string]: unknown;
        };
      };

      return [
        null,
        {
          message: getEdenErrorMessage(error),
          details: error.value,
        },
      ];
    }

    // Check if data is null (shouldn't happen if no error, but just in case)
    if (response.data === null) {
      return [
        null,
        {
          message: "API returned null data without error",
        },
      ];
    }

    // Success case
    return [response.data, null];
  } catch (err) {
    // Outer catch: network errors, exceptions, or any unexpected errors
    return [
      null,
      {
        message: err instanceof Error ? err.message : "Unknown error occurred",
        details: err,
      },
    ];
  }
}
