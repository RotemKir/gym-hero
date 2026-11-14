import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.ts';
import { ERROR_MESSAGES } from '../api/error-message.ts';
import { dismissToast, getToast, showErrorToast, subscribeToast } from './toast-store.ts';

afterEach(() => dismissToast());

describe('toast store', () => {
  it('shows the fixed message for the error', () => {
    showErrorToast(new ApiError(503, 'raw'));
    expect(getToast()?.message).toBe(ERROR_MESSAGES.server);
  });

  it('replaces the toast with a new error', () => {
    showErrorToast(new ApiError(503, 'x'));
    showErrorToast(new TypeError('Failed to fetch'));
    expect(getToast()?.message).toBe(ERROR_MESSAGES.network);
  });

  it('gives an identical repeated error a new id and keeps one toast', () => {
    showErrorToast(new ApiError(503, 'x'));
    const first = getToast();
    showErrorToast(new ApiError(503, 'x'));
    expect(getToast()?.message).toBe(first?.message);
    expect(getToast()?.id).not.toBe(first?.id);
  });

  it('dismisses the toast and tells listeners only when something changed', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToast(listener);
    dismissToast();
    expect(listener).not.toHaveBeenCalled();
    showErrorToast(new Error('x'));
    dismissToast();
    expect(getToast()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    showErrorToast(new Error('x'));
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
