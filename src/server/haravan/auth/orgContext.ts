export function isOrgContextMismatch(expectedOrg: string | null | undefined, sessionOrg: unknown): boolean {
  const expected = expectedOrg?.trim();
  if (!expected || sessionOrg == null) return false;
  return expected !== String(sessionOrg);
}
