import { procesarRecordatoriosVisitas } from "@/lib/data/visitas-recordatorios"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error("Falta configurar CRON_SECRET para los recordatorios de visitas.")
    return Response.json(
      { error: "El cron no está configurado." },
      { status: 500 }
    )
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "No autorizado." }, { status: 401 })
  }

  const resultado = await procesarRecordatoriosVisitas()
  return Response.json({ ok: true, ...resultado })
}
