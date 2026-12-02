import type { UserRole } from "@/types/user-role"

export const USER_ROLES = [
  "admin",
  "afirmador",
  "lider_casa_reino",
] as const satisfies readonly UserRole[]

export function normalizeUserRole(value: unknown): UserRole | null {
  if (value === "consolidador") return "afirmador"
  if (value === "lider_casa") return "lider_casa_reino"

  return USER_ROLES.find((role) => role === value) ?? null
}

export function normalizeUserRoles(
  roles: unknown,
  fallbackRole?: unknown
): UserRole[] {
  const values = Array.isArray(roles) ? roles : []
  const normalized = values
    .map((value) => USER_ROLES.find((role) => role === value))
    .filter((role): role is UserRole => role !== undefined)

  if (normalized.length > 0) {
    return Array.from(new Set(normalized))
  }

  const fallback = USER_ROLES.find((role) => role === fallbackRole)
  return fallback ? [fallback] : []
}

export function resolveActiveRole(
  cookieRole: unknown,
  roles: readonly UserRole[]
): UserRole {
  const normalizedCookieRole = normalizeUserRole(cookieRole)

  if (normalizedCookieRole && roles.includes(normalizedCookieRole)) {
    return normalizedCookieRole
  }

  return roles[0] ?? "afirmador"
}
