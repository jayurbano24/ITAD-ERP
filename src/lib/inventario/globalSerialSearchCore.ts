import type { SupabaseClient } from '@supabase/supabase-js'
import { WAREHOUSE_LABELS } from '@/lib/inventario/warehouseCodes'
import { resolveCanonicalAssetType } from '@/lib/inventario/normalizeAssetIdentity'
import type {
  GlobalSerialSearchPayload,
  GlobalSerialSearchResult,
} from '@/lib/inventario/globalSerialSearch.types'

export type { GlobalSerialSearchPayload, GlobalSerialSearchResult }

const STATUS_LABELS: Record<string, string> = {
  sold: 'Vendido',
  destroyed: 'Destruido',
  scrapped: 'Desechado',
  received: 'Recibido',
  wiping: 'Borrando',
  wiped: 'Borrado',
  ready_for_sale: 'Listo para venta',
  diagnosing: 'En diagnóstico',
}

function sanitizeQuery(raw: string): string {
  return raw.trim().replace(/[%_,"'\\]/g, '').slice(0, 64)
}

export async function executeGlobalSerialSearch(
  supabase: SupabaseClient,
  rawQuery: string
): Promise<GlobalSerialSearchPayload> {
  const q = sanitizeQuery(rawQuery)
  if (q.length < 2) {
    return { query: q, results: [], error: null }
  }

  const { data: assets, error } = await supabase
    .from('assets')
    .select(
      `
      id,
      internal_tag,
      serial_number,
      status,
      asset_type,
      manufacturer,
      model,
      current_warehouse_id
    `
    )
    .or(`serial_number.ilike.%${q}%,internal_tag.ilike.%${q}%`)
    .order('updated_at', { ascending: false })
    .limit(25)

  if (error) {
    console.error('[globalSerialSearch]', error)
    return { query: q, results: [], error: error.message }
  }

  const warehouseIds = Array.from(
    new Set((assets || []).map((a) => a.current_warehouse_id).filter(Boolean))
  ) as string[]

  const warehouseMap: Record<string, { code: string; name: string }> = {}
  if (warehouseIds.length > 0) {
    const { data: warehouses } = await supabase
      .from('warehouses')
      .select('id, code, name')
      .in('id', warehouseIds)
    warehouses?.forEach((w) => {
      warehouseMap[w.id] = { code: w.code, name: w.name }
    })
  }

  const results: GlobalSerialSearchResult[] = (assets || []).map((row) => {
    const wh = row.current_warehouse_id ? warehouseMap[row.current_warehouse_id] : null
    const serial = row.serial_number || row.internal_tag || '—'
    const warehouseCode = wh?.code ?? null
    const warehouseName =
      wh?.name ?? (warehouseCode ? WAREHOUSE_LABELS[warehouseCode] : null)

    const serialsParam = encodeURIComponent(serial)
    const href = warehouseCode
      ? `/dashboard/inventario/bodega?warehouse=${encodeURIComponent(warehouseCode)}&serials=${serialsParam}`
      : `/dashboard/inventario/bodega?serials=${serialsParam}`

    return {
      id: row.id,
      serial,
      internalTag: row.internal_tag,
      manufacturer: row.manufacturer,
      model: row.model,
      assetType: resolveCanonicalAssetType(
        row.asset_type,
        row.manufacturer,
        row.model
      ),
      status: row.status,
      statusLabel: STATUS_LABELS[row.status] ?? row.status,
      warehouseCode,
      warehouseName,
      href,
    }
  })

  return { query: q, results, error: null }
}