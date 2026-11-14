import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { ApiError } from './client.ts';
import { ERROR_MESSAGES, errorMessage } from './error-message.ts';

describe('errorMessage', () => {
  it('names a network error', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe(ERROR_MESSAGES.network);
  });

  it.each([500, 502, 503, 599])('names a %i as a server problem', (status) => {
    expect(errorMessage(new ApiError(status, 'x'))).toBe(ERROR_MESSAGES.server);
  });

  it.each([409, 412])('names a %i as a change elsewhere', (status) => {
    expect(errorMessage(new ApiError(status, 'x'))).toBe(ERROR_MESSAGES.conflict);
  });

  it.each([400, 404, 422, 499])('names a %i as a rejected request', (status) => {
    expect(errorMessage(new ApiError(status, 'x'))).toBe(ERROR_MESSAGES.rejected);
  });

  it('uses the general message for a status below 400', () => {
    expect(errorMessage(new ApiError(302, 'x'))).toBe(ERROR_MESSAGES.other);
  });

  it('uses the general message for an unknown error, such as an answer the schema rejects', () => {
    expect(errorMessage(new ZodError([]))).toBe(ERROR_MESSAGES.other);
    expect(errorMessage('boom')).toBe(ERROR_MESSAGES.other);
  });

  it('never shows the raw server text', () => {
    expect(errorMessage(new ApiError(500, 'GET /api/x failed with 500'))).not.toContain('/api/x');
  });
});
