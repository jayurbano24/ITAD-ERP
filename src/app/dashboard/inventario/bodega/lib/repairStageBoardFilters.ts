import type { RepairBoardRow } from '../components/RepairStageBoard'

export type RepairBoardColumnId =
  | 'serial'
  | 'product'
  | 'tipo'
  | 'os'
  | 'status'
  | 'stage'

const STATUS_LABELS: Record<string, string> = {
  open: 'Por diagnosticar',
  waiting_quote: 'Cotizando',
  quote_rejected: 'Cotización rechazada',
  in_progress: 'En reparación',
  waiting_parts: 'Esperando piezas',
  waiting_seedstock: 'Seedstock',
  quote_approved: 'Cotización aprobada',
  qc_pending: 'QC pendiente',
  qc_failed: 'QC fallido',
  qc_passed: 'QC aprobado',
  diagnosing: 'En diagnóstico',
}

const STAGE_LABELS: Record<string, string> = {
  diagnostico: 'Diagnóstico',
  reparacion: 'Reparación',
  control_calidad: 'Control de Calidad',
}

export function repairStatusLabel(status: string): string {
  return STATUS_LABELS[status] || status || '—'
}

export function repairStageLabel(stage: string): string {
  return STAGE_LABELS[stage] || stage || '—'
}

export function repairBoardCellValue(
  row: RepairBoardRow,
  columnId: RepairBoardColumnId
): string {
  switch (columnId) {
    case 'serial':
      return row.serial || '—'
    case 'product':
      return `${row.manufacturer || ''} ${row.model || ''}`.trim() || '—'
    case 'tipo':
      return (row.assetType || '—').toUpperCase()
    case 'os':
      return row.workOrderNumber || 'Sin OS'
    case 'status':
      return repairStatusLabel(row.status)
    case 'stage':
      return repairStageLabel(row.stage)
    default:
      return '—'
  }
}

export function collectRepairBoardOptions(
  rows: RepairBoardRow[],
  columnId: RepairBoardColumnId
): string[] {
  const set = new Set<string>()
  rows.forEach((row) => set.add(repairBoardCellValue(row, columnId)))
  return Array.from(set)
}

const ALL_FILTER_COLUMNS: RepairBoardColumnId[] = [
  'serial',
  'product',
  'tipo',
  'os',
  'status',
  'stage',
]

export function repairBoardMatchesFilters(
  row: RepairBoardRow,
  filters: Record<string, Set<string> | null>
): boolean {
  return ALL_FILTER_COLUMNS.every((col) => {
    const selected = filters[col]
    if (selected === undefined || selected === null) return true
    if (selected.size === 0) return false
    return selected.has(repairBoardCellValue(row, col))
  })
}