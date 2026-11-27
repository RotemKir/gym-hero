// The display name: trimmed, with inner runs of whitespace collapsed to one space.
export function normalizeName(name: string): string {
  return name.trim().replaceAll(/\s+/g, ' ');
}

// The key that makes names unique without regard to case.
export function nameKey(name: string): string {
  return normalizeName(name).toLowerCase();
}
