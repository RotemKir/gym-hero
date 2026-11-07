// Left and Right move to the neighbouring tab and wrap around. Other keys give null.
export function nextTabIndex(current: number, count: number, key: string): number | null {
  if (count < 2 || (key !== 'ArrowLeft' && key !== 'ArrowRight')) {
    return null;
  }
  return (current + (key === 'ArrowRight' ? 1 : -1) + count) % count;
}
