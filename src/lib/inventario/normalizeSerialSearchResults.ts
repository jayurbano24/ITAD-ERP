import type { GlobalSerialSearchResult } from '@/lib/inventario/globalSerialSearch.types'

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined) return null
  return typeof value === 'string' ? value : null
}

/** Normaliza filas del API para que el UI no reviente si falta un campo. */
export function normalizeSerialSearchResults(
  raw: unknown
): GlobalSerialSearchResult[] {
  if (!Array.isArray(raw)) return []

  return raw
    .map((item, index): GlobalSerialSearchResult | null => {
      if (!item || typeof item !== 'object') return null
      const row = item as Record<string, unknown>

      const serial =
        asString(row.serial) ||
        asString(row.serial_number) ||
        asString(row.internal_tag) ||
        asString(row.internalTag) ||
        '—'

      const warehouseCode =
        asNullableString(row.warehouseCode) ??
        asNullableString(row.warehouse_code)

      const hrefRaw = asString(row.href)
      const href =
        hrefRaw ||
        (warehouseCode
          ? `/dashboard/inventario/bodega?warehouse=${encodeURIComponent(warehouseCode)}&serials=${encodeURIComponent(serial)}`
          : `/dashboard/inventario/bodega?serials=${encodeURIComponent(serial)}`)

      const id = asString(row.id) || `serial-result-${index}-${serial}`

      return {
        id,
        serial,
        internalTag: asNullableString(row.internalTag ?? row.internal_tag),
        manufacturer: asNullableString(row.manufacturer),
        model: asNullableString(row.model),
        assetType: asNullableString(row.assetType ?? row.asset_type),
        status: asString(row.status, 'unknown'),
        statusLabel:
          asString(row.statusLabel) ||
          asString(row.status_label) ||
          asString(row.status, '—'),
        warehouseCode,
        warehouseName:
          asNullableString(row.warehouseName) ??
          asNullableString(row.warehouse_name),
        href,
      }
    })
    .filter((r): r is GlobalSerialSearchResult => r !== null)
}