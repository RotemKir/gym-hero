import { errorMessage } from '../api/error-message.ts';

export interface Toast {
  // A new id for every error, so an identical repeat replaces the toast and shows it afresh.
  id: number;
  message: string;
}

let current: Toast | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function set(toast: Toast | null): void {
  current = toast;
  listeners.forEach((listener) => listener());
}

// Only one toast shows. A new error replaces the current one.
export function showErrorToast(error: unknown): void {
  set({ id: nextId++, message: errorMessage(error) });
}

export function dismissToast(): void {
  if (current) {
    set(null);
  }
}

export const getToast = (): Toast | null => current;

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
