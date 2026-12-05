const MAX_NAME_LENGTH = 24;

export function firstName(username: string | undefined): string {
  const first = username?.trim().split(/\s+/)[0] ?? "";
  if (!first) return "there";
  return first.length > MAX_NAME_LENGTH ? `${first.slice(0, MAX_NAME_LENGTH)}...` : first;
}
