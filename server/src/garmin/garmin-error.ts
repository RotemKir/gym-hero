export type GarminErrorCode =
  | 'missing_key'
  | 'rejected_key'
  | 'timeout'
  | 'unreachable'
  | 'unexpected_response';

// The message is shown to the user and saved on the sync run, so it never contains the key or a token.
export class GarminError extends Error {
  readonly code: GarminErrorCode;

  constructor(code: GarminErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'GarminError';
    this.code = code;
  }
}
