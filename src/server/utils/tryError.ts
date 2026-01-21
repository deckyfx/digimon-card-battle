/**
 * Functional error handling utility
 * Converts try-catch blocks into tuple returns [result, error]
 *
 * @example
 * // Before:
 * try {
 *   const data = await fetchData();
 *   return data;
 * } catch (error) {
 *   console.error(error);
 *   return null;
 * }
 *
 * // After:
 * const [data, error] = await tryError(() => fetchData());
 * if (error) {
 *   console.error(error);
 *   return null;
 * }
 * return data;
 */

/**
 * Execute an async function and return [result, null] on success or [null, error] on failure
 *
 * @param fn - Async function to execute
 * @returns Tuple of [result, error] where one is always null
 */
export async function tryError<TResult = void, TError = Error>(
  fn: () => Promise<TResult>,
): Promise<[TResult, null] | [null, TError]> {
  try {
    const result = await fn();
    return [result, null];
  } catch (error) {
    return [null, error as TError];
  }
}

/**
 * Synchronous version of tryError for non-async operations
 *
 * @param fn - Synchronous function to execute
 * @returns Tuple of [result, error] where one is always null
 */
export function tryErrorSync<TResult = void, TError = Error>(
  fn: () => TResult,
): [TResult, null] | [null, TError] {
  try {
    const result = fn();
    return [result, null];
  } catch (error) {
    return [null, error as TError];
  }
}
