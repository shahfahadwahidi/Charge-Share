/**
 * The one error type thrown by the data layer, whichever backend is active.
 * UI code can switch on `code` without knowing about Supabase or Demo Mode.
 */
export type DataServiceErrorCode =
  /** The action needs a signed-in user. */
  | 'not_authenticated'
  /** Sign-in or sign-up was refused (wrong credentials, email already used, ...). */
  | 'auth'
  /** The row does not exist, or the signed-in user is not allowed to see or change it. */
  | 'not_found'
  /** The signed-in user is not allowed to do this. */
  | 'forbidden'
  /** The data breaks a rule (bad value, missing field, broken reference). */
  | 'invalid'
  /** Anything else — network failure, unexpected server error. */
  | 'unknown';

export class DataServiceError extends Error {
  readonly code: DataServiceErrorCode;

  constructor(code: DataServiceErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DataServiceError';
    this.code = code;
  }
}

export function isDataServiceError(error: unknown): error is DataServiceError {
  return error instanceof DataServiceError;
}
