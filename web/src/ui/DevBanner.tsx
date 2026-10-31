// Vite replaces import.meta.env.DEV with a constant, so the banner is dead code in the production bundle.
export function DevBanner() {
  if (!import.meta.env.DEV) {
    return null;
  }
  return (
    <div
      role="note"
      style={{
        position: 'sticky',
        top: 0,
        padding: '0.25rem 0.5rem',
        background: 'Mark',
        color: 'MarkText',
        textAlign: 'center',
        fontWeight: 'bold',
      }}
    >
      DEV: local development run
    </div>
  );
}
