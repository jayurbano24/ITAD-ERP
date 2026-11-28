import { WAREHOUSE_LABELS } from '@/lib/inventario/warehouseCodes'
import type { FilteredAsset } from '../actions'

const EMPTY = '—'

const statusLabels: Record<string, string> = {
  open: 'Abierto',
  received: 'Recibido',
  in_stock: 'En stock',
  diagnosing: 'En diagnóstico',
  in_progress: 'En reparación',
  waiting_parts: 'Esperando piezas',
  waiting_seedstock: 'Seedstock',
  waiting_quote: 'Cotización pendiente',
  quote_approved: 'Cotización aprobada',
  quote_rejected: 'Cotización rechazada',
  qc_pending: 'QC pendiente',
  qc_passed: 'QC aprobado',
  qc_failed: 'QC fallido',
  ready_to_ship: 'Listo para entrega',
  completed: 'Completado',
  cancelled: 'Cancelado',
  wiped: 'Borrado de datos',
  wiping: 'Borrando',
  ready_for_sale: 'Listo para venta',
  sold: 'Vendido',
  scrapped: 'Desechado',
  destroyed: 'Destruido',
}

export type ActivoEstadoBadge = {
  key: string
  label: string
  className: string
}

export function getBodegaDisplay(asset: FilteredAsset): string {
  if (asset.status === 'sold') {
    return asset.warehouse_code
      ? `${WAREHOUSE_LABELS[asset.warehouse_code] ?? asset.warehouse_name ?? asset.warehouse_code} (vendido)`
      : 'Vendido — sin bodega'
  }
  if (!asset.warehouse_code) return 'Sin bodega asignada'
  const name = WAREHOUSE_LABELS[asset.warehouse_code] ?? asset.warehouse_name ?? asset.warehouse_code
  return `${asset.warehouse_code} — ${name}`
}

export function getEstadoSummary(asset: FilteredAsset): string {
  if (asset.status === 'sold') return 'Vendido'
  if (asset.warehouse_code === 'BOD-REM') return 'Remarketing'
  const wo = asset.work_order_status
  if (wo && statusLabels[wo]) return statusLabels[wo]
  if (statusLabels[asset.status]) return statusLabels[asset.status]
  return asset.status || EMPTY
}

export function getEstadoBadges(asset: FilteredAsset): ActivoEstadoBadge[] {
  const badges: ActivoEstadoBadge[] = []

  if (asset.status === 'sold') {
    badges.push({
      key: 'sold',
      label: 'VENDIDO',
      className: 'bg-slate-500/20 text-slate-300 border border-slate-500/40',
    })
  }

  if (asset.warehouse_code) {
    const isRem = asset.warehouse_code === 'BOD-REM'
    badges.push({
      key: 'warehouse',
      label: isRem
        ? 'REMARKETING'
        : `${asset.warehouse_code}`,
      className: isRem
        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
        : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40',
    })
    const whName = WAREHOUSE_LABELS[asset.warehouse_code] ?? asset.warehouse_name
    if (whName && !isRem) {
      badges.push({
        key: 'warehouse-name',
        label: whName.replace(/^Bodega\s+/i, '').slice(0, 24),
        className: 'bg-surface-800 text-surface-300 border border-surface-700',
      })
    }
  } else if (asset.status !== 'sold') {
    badges.push({
      key: 'no-wh',
      label: 'SIN BODEGA',
      className: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
    })
  }

  if (asset.status === 'ready_for_sale' && asset.status !== 'sold') {
    badges.push({
      key: 'rfs',
      label: 'LISTO PARA VENTA',
      className: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
    })
  }

  const woKey = asset.work_order_status
  if (woKey && woKey !== 'open' && asset.status !== 'sold') {
    const woLabel = statusLabels[woKey] ?? woKey
    badges.push({
      key: 'wo',
      label: woLabel.toUpperCase(),
      className: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
    })
  } else if (
    asset.status &&
    asset.status !== 'sold' &&
    asset.status !== 'ready_for_sale' &&
    !asset.warehouse_code &&
    statusLabels[asset.status]
  ) {
    badges.push({
      key: 'status',
      label: statusLabels[asset.status].toUpperCase(),
      className: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
    })
  }

  if (badges.length === 0) {
    badges.push({
      key: 'unknown',
      label: asset.status?.toUpperCase() || 'SIN ESTADO',
      className: 'bg-surface-700 text-surface-400 border border-surface-600',
    })
  }

  return badges
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export function getWorkshopRecLabel(asset: FilteredAsset): string {
  if (!isRecord(asset.specifications)) return asset.condition_grade || EMPTY
  const raw = asset.specifications.workshop_classifications
  if (isRecord(raw) && typeof raw.rec === 'string') return raw.rec
  return asset.condition_grade || EMPTY
}

export function summarizeHardwareSpecs(specifications?: Record<string, unknown> | null): string | null {
  if (!isRecord(specifications)) return null
  const raw = specifications.hardware_specs
  if (!isRecord(raw)) return null
  const pieces: string[] = []
  if (typeof raw.processor === 'string' && raw.processor.trim()) pieces.push(raw.processor.trim())
  if (typeof raw.ram_capacity === 'string' && raw.ram_capacity.trim()) {
    const type = typeof raw.ram_type === 'string' && raw.ram_type.trim() ? ` (${raw.ram_type.trim()})` : ''
    pieces.push(`${raw.ram_capacity.trim()}${type}`)
  }
  if (typeof raw.disk_capacity === 'string' && raw.disk_capacity.trim()) {
    const type = typeof raw.disk_type === 'string' && raw.disk_type.trim() ? ` (${raw.disk_type.trim()})` : ''
    pieces.push(`${raw.disk_capacity.trim()}${type}`)
  }
  return pieces.length > 0 ? pieces.join(' • ') : null
}

export type ActivoColumnId =
  | 'serial'
  | 'product'
  | 'box'
  | 'ubicacion'
  | 'transporte'
  | 'batch'
  | 'rec'
  | 'bodega'
  | 'estado'

export function getActivoColumnValue(asset: FilteredAsset, columnId: ActivoColumnId): string {
  switch (columnId) {
    case 'serial':
      return asset.serial_number || asset.internal_tag || EMPTY
    case 'product':
      return `${asset.manufacturer ?? ''} ${asset.model ?? ''}`.trim() || EMPTY
    case 'box':
      return asset.box_number != null && asset.box_number > 0 ? String(asset.box_number) : EMPTY
    case 'ubicacion':
      return asset.batch_location || EMPTY
    case 'transporte':
      return asset.driver_name || asset.transport_guide || EMPTY
    case 'batch':
      return asset.batch_code || EMPTY
    case 'rec':
      return getWorkshopRecLabel(asset)
    case 'bodega':
      return getBodegaDisplay(asset)
    case 'estado':
      return getEstadoSummary(asset)
    default:
      return EMPTY
  }
}

export function collectActivoOptions(assets: FilteredAsset[], columnId: ActivoColumnId): string[] {
  return Array.from(new Set(assets.map((a) => getActivoColumnValue(a, columnId)))).sort((a, b) =>
    a.localeCompare(b, 'es', { numeric: true })
  )
}

export function activoMatchesFilters(
  asset: FilteredAsset,
  filters: Record<string, Set<string> | null>
): boolean {
  for (const [columnId, selected] of Object.entries(filters)) {
    if (!selected) continue
    if (!selected.has(getActivoColumnValue(asset, columnId as ActivoColumnId))) return false
  }
  return true
}