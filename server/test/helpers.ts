import type { LightMyRequestResponse } from 'fastify';

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// A database error keeps the violated constraint name in a property, not in the message.
export function describeError(error: unknown): string {
  return JSON.stringify(error, Object.getOwnPropertyNames(Object(error)));
}

// light-my-request types the body as `any`, so tests read it as `unknown` and narrow it.
export function jsonBody(response: LightMyRequestResponse): unknown {
  const body: unknown = response.json();
  return body;
}

export async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the promise to reject');
}
