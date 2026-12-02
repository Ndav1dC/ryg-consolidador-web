"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { cookies } from "next/headers"
import { getCurrentUserProfile } from "@/lib/auth/get-user"
import {
  normalizeUserRole,
  normalizeUserRoles,
} from "@/lib/auth/roles"

function obtenerRutaInicial(roles: string[]) {
  if (roles.includes("admin")) {
    return "/admin"
  }

  return "/dashboard"
}

export async function loginAction(formData: FormData) {
  const supabase = await createClient()

  const email = String(
    formData.get("email") || ""
  ).trim()

  const password = String(
    formData.get("password") || ""
  )

  if (!email || !password) {
    redirect(
      "/login?error=Debes%20completar%20todos%20los%20campos"
    )
  }

  const {
    data: authData,
    error: authError,
  } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (authError || !authData.user) {
    redirect(
      "/login?error=Credenciales%20inv%C3%A1lidas"
    )
  }

  const {
    data: usuario,
    error: usuarioError,
  } = await supabase
    .from("usuarios")
    .select("id, nombre, rol, roles")
    .eq("auth_id", authData.user.id)
    .maybeSingle()

  if (usuarioError || !usuario) {
    await supabase.auth.signOut()

    redirect(
      "/login?error=Usuario%20no%20encontrado"
    )
  }

  const roles = normalizeUserRoles(usuario.roles, usuario.rol)

  if (roles.length === 0) {
    await supabase.auth.signOut()
    redirect("/login?error=El%20usuario%20no%20tiene%20un%20rol%20permitido")
  }

  const rutaInicial = obtenerRutaInicial(roles)
  const rolInicial = roles.includes("admin") ? "admin" : roles[0]

  const userData = {
    id: usuario.id,
    nombre: usuario.nombre || "Usuario",
    roles,
  }

  const cookieStore = await cookies()

  cookieStore.set(
    "user_data",
    JSON.stringify(userData),
    {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    }
  )

  cookieStore.set(
    "rol_activo",
    rolInicial,
    {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    }
  )

  redirect(rutaInicial)
}

export async function setActiveRoleAction(role: string) {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    throw new Error("Debes iniciar sesión para cambiar de rol.")
  }

  const normalizedRole = normalizeUserRole(role)

  if (!normalizedRole || !currentUser.profile.roles.includes(normalizedRole)) {
    throw new Error("No tienes permiso para activar ese rol.")
  }

  const cookieStore = await cookies()
  cookieStore.set("rol_activo", normalizedRole, {
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  })
}

export async function logoutAction() {
  const supabase = await createClient()

  await supabase.auth.signOut()

  const cookieStore = await cookies()

  cookieStore.delete("user_data")
  cookieStore.delete("rol_activo")

  redirect("/login")
}