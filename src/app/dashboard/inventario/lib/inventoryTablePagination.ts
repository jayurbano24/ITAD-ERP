export const INVENTORY_PAGE_SIZE_OPTIONS = [15, 25, 35, 50] as const
export type InventoryPageSize = (typeof INVENTORY_PAGE_SIZE_OPTIONS)[number]
export const DEFAULT_INVENTORY_PAGE_SIZE: InventoryPageSize = 15