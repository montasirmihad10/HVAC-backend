/** Admin audience label ("All users", "Contractors", "Drivers") → app roles (undefined = everyone). */
export function rolesForAudience(audience: unknown): string[] | undefined {
  const a = String(audience ?? '').toLowerCase();
  if (a.includes('contractor')) return ['contractor'];
  if (a.includes('driver')) return ['driver'];
  return undefined;
}
