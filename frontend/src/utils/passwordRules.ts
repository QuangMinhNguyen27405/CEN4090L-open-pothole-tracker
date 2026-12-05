export const MIN_PASSWORD_LENGTH = 8;

// Mirrors the backend rule: bcrypt ignores bytes past 72.
export function passwordProblem(next: string, confirm: string): string {
  if (next.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (new TextEncoder().encode(next).length > 72) return "That password is too long.";
  if (next !== confirm) return "The new passwords do not match.";
  return "";
}
