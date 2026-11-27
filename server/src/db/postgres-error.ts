// SQLSTATE codes of the constraint violations a repository turns into a result.
export const UNIQUE_VIOLATION = '23505';
export const FOREIGN_KEY_VIOLATION = '23503';

// True when the error, or the error it wraps, is this violation of this named constraint.
// Drizzle wraps the driver error and keeps it as `cause`.
export function isViolationOf(error: unknown, code: string, constraint: string): boolean {
  let current: unknown = error;
  while (typeof current === 'object' && current !== null) {
    if (
      'code' in current &&
      current.code === code &&
      'constraint' in current &&
      current.constraint === constraint
    ) {
      return true;
    }
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}
