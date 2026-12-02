"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { MobileNav } from "@/components/dashboard/mobile-nav"
import { Sidebar } from "@/components/dashboard/sidebar"
import { RoleSwitcher } from "@/components/dashboard/RoleSwitcher"
import { setActiveRoleAction } from "@/app/(auth)/login/actions"
import {
  normalizeUserRole,
  normalizeUserRoles,
  resolveActiveRole,
} from "@/lib/auth/roles"
import type { UserRole } from "@/types/user-role"

type Props = {
  children: React.ReactNode
}

export default function DashboardLayout({ children }: Props) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [userNombre, setUserNombre] = useState("Usuario")
  const [roles, setRoles] = useState<UserRole[]>([])
  const [rolActivo, setRolActivo] = useState<UserRole>("afirmador")

  useEffect(() => {
    const loadUserData = () => {
      try {
        const getCookie = (name: string) => {
          const cookies = document.cookie.split(";")

          for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim()

            if (cookie.startsWith(`${name}=`)) {
              return cookie.substring(name.length + 1)
            }
          }

          return null
        }

        const userDataCookie = getCookie("user_data")

        if (userDataCookie) {
          try {
            const userData = JSON.parse(
              decodeURIComponent(userDataCookie)
            )

            setUserNombre(userData.nombre || "Usuario")
            const rolesDeCookie = Array.isArray(userData.roles)
              ? userData.roles
                  .map((role: unknown) => normalizeUserRole(role))
                  .filter(
                    (role: UserRole | null): role is UserRole =>
                      role !== null
                  )
              : []
            const rolesPermitidos = normalizeUserRoles(
              rolesDeCookie,
              userData.rol
            )
            setRoles(rolesPermitidos)

            const rolCookie = getCookie("rol_activo")
            const rolPermitido = resolveActiveRole(
              rolCookie,
              rolesPermitidos
            )
            setRolActivo(rolPermitido)

            if (rolCookie !== rolPermitido) {
              document.cookie = `rol_activo=${rolPermitido}; path=/; max-age=${
                60 * 60 * 24 * 7
              }`
            }
          } catch (error) {
            console.error("Error parseando user_data:", error)
          }
        }
      } catch (error) {
        console.error("Error cargando datos del usuario:", error)
      } finally {
        setMounted(true)
      }
    }

    loadUserData()
  }, [])

  const handleRolChange = async (nuevoRol: string) => {
    await setActiveRoleAction(nuevoRol)
    setRolActivo(resolveActiveRole(nuevoRol, roles))
    router.refresh()
  }

  useEffect(() => {
    const tituloPorRol: Record<UserRole, string> = {
      afirmador: "Afirmadores",
      lider_casa_reino: "Líder de Casa del Reino",
      admin: "Administrador",
    }

    document.title = `Reino y Gloria | ${tituloPorRol[rolActivo]}`
  }, [rolActivo])

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50">
        <div className="text-stone-500">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-stone-50">
      <div className="lg:grid lg:min-h-screen lg:grid-cols-[288px_minmax(0,1fr)]">
        <Sidebar
          userNombre={userNombre}
          userRol={rolActivo}
          roles={roles}
        />

        <div className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0">
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3 lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate text-sm text-stone-500">
                {rolActivo === "afirmador" && "Afirmador"}
                {rolActivo === "lider_casa_reino" && "Líder de Casa del Reino"}
                {rolActivo === "admin" && "Administrador"}
              </span>
            </div>

            <RoleSwitcher
              roles={roles}
              rolActual={rolActivo}
              onRolChange={handleRolChange}
            />
          </div>

          {children}
        </div>
      </div>

      <MobileNav userRol={rolActivo} />
    </div>
  )
}