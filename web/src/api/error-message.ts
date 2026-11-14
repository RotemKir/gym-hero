import { ApiError } from './client.ts';

export const ERROR_MESSAGES = {
  network: 'Cannot reach the server. Check that it is running.',
  server: 'The server had a problem. Try again.',
  conflict: 'This changed elsewhere. Reload the page and try again.',
  rejected: 'The server did not accept the request.',
  other: 'Something went wrong. Try again.',
} as const;

// One fixed message per kind of failure. The server's own text is never shown.
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status >= 500) {
      return ERROR_MESSAGES.server;
    }
    if (error.status === 409 || error.status === 412) {
      return ERROR_MESSAGES.conflict;
    }
    return error.status >= 400 ? ERROR_MESSAGES.rejected : ERROR_MESSAGES.other;
  }
  // fetch rejects with a TypeError when the server cannot be reached.
  return error instanceof TypeError ? ERROR_MESSAGES.network : ERROR_MESSAGES.other;
}
