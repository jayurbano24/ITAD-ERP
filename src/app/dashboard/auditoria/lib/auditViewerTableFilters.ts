import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { AuditLogDetailed } from '@/lib/types/audit'

export type AuditViewerColumnId =
  | 'fecha'
  | 'usuario'
  | 'accion'
  | 'descripcion'
  | 'referencia'

export function auditLogCellValue(
  log: AuditLogDetailed,
  columnId: AuditViewerColumnId
): string {
  switch (columnId) {
    case 'fecha':
      return format(new Date(log.created_at), 'dd/MM/yy HH:mm', { locale: es })
    case 'usuario':
      return log.user_name?.trim() || 'Sistema'
    case 'accion':
      return log.action || '—'
    case 'descripcion':
      return log.description?.trim() || '—'
    case 'referencia':
      return log.entity_reference?.trim() || '—'
    default:
      return '—'
  }
}

export function collectAuditColumnOptions(
  logs: AuditLogDetailed[],
  columnId: AuditViewerColumnId
): string[] {
  const values = new Set<string>()
  for (const log of logs) {
    values.add(auditLogCellValue(log, columnId))
  }
  return Array.from(values)
}

export function auditLogMatchesColumnFilters(
  log: AuditLogDetailed,
  filters: Record<string, Set<string> | null | undefined>
): boolean {
  for (const [columnId, selected] of Object.entries(filters)) {
    if (selected === null || selected === undefined) continue
    const cell = auditLogCellValue(log, columnId as AuditViewerColumnId)
    if (!selected.has(cell)) return false
  }
  return true
}

export function auditLogSortValue(
  log: AuditLogDetailed,
  columnId: AuditViewerColumnId
): string {
  if (columnId === 'fecha') {
    return log.created_at
  }
  return auditLogCellValue(log, columnId)
}