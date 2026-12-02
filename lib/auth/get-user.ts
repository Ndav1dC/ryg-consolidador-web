import "server-only"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { normalizeUserRoles, resolveActiveRole } from "./roles"
import type { UserRole } from "@/types/user-role"

export type UserProfile = {
  id: string
  nombre: string
  roles: UserRole[]
  email?: string | null
  auth_id?: string
  created_at?: string
  activo?: boolean
  rol?: UserRole
}

export async function getCurrentUserProfile() {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return null
  }

  const { data: profileData, error: profileError } = await supabase
    .from("usuarios")
    .select("*")
    .eq("auth_id", user.id)
    .maybeSingle()

  if (profileError || !profileData) {
    return null
  }

  const roles = normalizeUserRoles(
    profileData.roles,
    profileData.rol
  )

  if (roles.length === 0) {
    return null
  }

  return {
    authId: user.id,
    email: user.email ?? null,
    profile: {
      ...profileData,
      rol: normalizeUserRoles([], profileData.rol)[0],
      roles,
    },
  }
}

export async function getActiveRole(roles: readonly UserRole[]) {
  const cookieStore = await cookies()
  return resolveActiveRole(
    cookieStore.get("rol_activo")?.value,
    roles
  )
}

export async function requireCurrentUserProfile() {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  return currentUser
}