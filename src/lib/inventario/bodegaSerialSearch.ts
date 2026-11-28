/** Separadores: coma, espacio, punto y coma, barra, salto de línea (pegado desde Excel). */
export function parseSerialFilterList(raw?: string | null): string[] {
  if (!raw?.trim()) return []
  return Array.from(
    new Set(
      raw
        .split(/[\s,;|/\n\r\t]+/)
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length >= 2)
    )
  )
}

export function formatSerialFilterListForInput(tokens: string[]): string {
  return tokens.join('\n')
}

type AssetSerialFields = {
  serial_number?: string | null
  internal_tag?: string | null
}

export function assetMatchesSerialFilter(
  asset: AssetSerialFields,
  tokens: string[]
): boolean {
  if (tokens.length === 0) return true
  const serial = (asset.serial_number || '').toUpperCase()
  const tag = (asset.internal_tag || '').toUpperCase()
  return tokens.some(
    (t) =>
      serial === t ||
      tag === t ||
      (t.length >= 4 && (serial.includes(t) || tag.includes(t)))
  )
}

export function rowMatchesSerialFilter(
  serial: string | null | undefined,
  tokens: string[]
): boolean {
  if (tokens.length === 0) return true
  const s = (serial || '').toUpperCase()
  return tokens.some(
    (t) => s === t || (t.length >= 4 && s.includes(t))
  )
}