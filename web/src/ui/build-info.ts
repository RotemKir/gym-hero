const SHORT_COMMIT_LENGTH = 7;

export function formatBuildInfo(version: string, commit: string): string {
  // Native runs report the placeholder `dev`, which is not a version number.
  const label = /^\d/.test(version) ? `v${version}` : version;
  return `${label} (${commit.slice(0, SHORT_COMMIT_LENGTH)})`;
}
