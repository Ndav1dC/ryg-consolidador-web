export function normalizarEtapaAfirmador(
  etapa: number | null | undefined
): 1 | 2 | 3 {
  const valor = Number(etapa)
  if (!Number.isFinite(valor) || valor <= 1) return 1
  if (valor === 2) return 2
  return 3
}
