import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { WAREHOUSE_LABELS } from '@/lib/inventario/warehouseCodes'
import { resolveCanonicalAssetType } from '@/lib/inventario/normalizeAssetIdentity'

export const dynamic = 'force-dynamic'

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

type WarehouseRow = { code: string; name: string } | null

function sanitizeQuery(raw: string): string {
  return raw.trim().replace(/[%_,"'\\]/g, '').slice(0, 64)
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const q = sanitizeQuery(request.nextUrl.searchParams.get('q') || '')
  if (q.length < 2) {
    return NextResponse.json({ query: q, results: [] })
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
      current_warehouse_id,
      warehouses (
        code,
        name
      )
    `
    )
    .or(`serial_number.ilike.%${q}%,internal_tag.ilike.%${q}%`)
    .order('updated_at', { ascending: false })
    .limit(25)

  if (error) {
    console.error('[serial-search]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const results = (assets || []).map((row) => {
    const wh = (row.warehouses as WarehouseRow) ?? null
    const serial = row.serial_number || row.internal_tag || '—'
    const warehouseCode = wh?.code ?? null
    const warehouseName =
      wh?.name ?? (warehouseCode ? WAREHOUSE_LABELS[warehouseCode] : null)

    const serialsParam = encodeURIComponent(serial)
    let href: string
    if (warehouseCode) {
      href = `/dashboard/inventario/bodega?warehouse=${encodeURIComponent(warehouseCode)}&serials=${serialsParam}`
    } else {
      href = `/dashboard/inventario/bodega?serials=${serialsParam}`
    }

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

  return NextResponse.json({
    query: q,
    count: results.length,
    results,
  })
}