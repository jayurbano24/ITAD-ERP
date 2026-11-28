import type { InventoryItem } from '../actions'

const EMPTY = '—'

export type InventoryMasterColumnId =
  | 'product'
  | 'type'
  | 'disponibilidad'
  | 'caja'
  | 'reception'
  | 'location'
  | 'transport'
  | 'batch'
  | 'abc'

export type ItemWithABC = InventoryItem & { abcClass: 'A' | 'B' | 'C' }

export function getInventoryMasterFilterValue(
  item: ItemWithABC,
  columnId: InventoryMasterColumnId
): string {
  switch (columnId) {
    case 'product':
      return `${item.brand} ${item.model}`.trim() || EMPTY
    case 'type':
      return item.type || EMPTY
    case 'disponibilidad':
      return String(item.available_count)
    case 'caja':
      if (item.box_numbers && item.box_numbers.length > 0) {
        return item.box_numbers.map(String).join(', ')
      }
      return item.box_number != null && item.box_number > 0 ? String(item.box_number) : EMPTY
    case 'reception':
      return item.reception_date
        ? new Date(item.reception_date).toLocaleDateString('es-GT', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })
        : EMPTY
    case 'location':
      return item.location || EMPTY
    case 'transport':
      return item.driver_name || item.transport_guide || EMPTY
    case 'batch':
      return item.batch_code || EMPTY
    case 'abc':
      return item.abcClass
    default:
      return EMPTY
  }
}

export function collectInventoryMasterOptions(
  items: ItemWithABC[],
  columnId: InventoryMasterColumnId
): string[] {
  return Array.from(new Set(items.map((i) => getInventoryMasterFilterValue(i, columnId)))).sort(
    (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' })
  )
}

export function inventoryMasterMatchesFilters(
  item: ItemWithABC,
  filters: Record<string, Set<string> | null>
): boolean {
  for (const [columnId, selected] of Object.entries(filters)) {
    if (!selected) continue
    if (
      !selected.has(
        getInventoryMasterFilterValue(item, columnId as InventoryMasterColumnId)
      )
    ) {
      return false
    }
  }
  return true
}