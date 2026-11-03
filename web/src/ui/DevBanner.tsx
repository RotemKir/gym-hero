// Vite replaces import.meta.env.DEV with a constant, so the banner is dead code in the production bundle.
export function DevBanner() {
  if (!import.meta.env.DEV) {
    return null;
  }
  return (
    <div role="note" className="dev-banner">
      DEV: local development run
    </div>
  );
}
