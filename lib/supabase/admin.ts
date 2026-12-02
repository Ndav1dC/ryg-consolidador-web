import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { CasaReinoAdminDatabase } from "@/types/database"

let adminClient: SupabaseClient<CasaReinoAdminDatabase> | null = null

export function getSupabaseAdminClient() {
  if (adminClient) return adminClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error("Falta configurar Supabase para operaciones administrativas.")
  }

  adminClient = createClient<CasaReinoAdminDatabase>(url, serviceRoleKey)
  return adminClient
}