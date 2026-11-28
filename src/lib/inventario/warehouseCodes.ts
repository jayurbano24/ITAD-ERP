/** Códigos de bodega estándar del ERP ITAD. */
export const WAREHOUSE_RECEIVING = 'BOD-REC'
export const WAREHOUSE_REPAIR = 'BOD-REP'
export const WAREHOUSE_REPLACEMENT = 'BOD-RPL'
export const WAREHOUSE_REMARKETING = 'BOD-REM'
export const WAREHOUSE_VALUATION = 'BOD-VAL'
export const WAREHOUSE_HARVESTING = 'BOD-HARV'
export const WAREHOUSE_DESTRUCTION = 'BOD-DES'
/**
 * Vista virtual en inventario: cola de borrado (estado received/wiping).
 * No es obligatorio trasladar el activo a esta bodega física.
 */
export const WAREHOUSE_PENDING_WIPE = 'BOD-PWB'

export const WAREHOUSE_DISPLAY_ORDER: string[] = [
  WAREHOUSE_RECEIVING,
  WAREHOUSE_PENDING_WIPE,
  WAREHOUSE_REPAIR,
  WAREHOUSE_REPLACEMENT,
  WAREHOUSE_REMARKETING,
  WAREHOUSE_VALUATION,
  WAREHOUSE_HARVESTING,
  WAREHOUSE_DESTRUCTION,
]

export const WAREHOUSE_LABELS: Record<string, string> = {
  [WAREHOUSE_RECEIVING]: 'Bodega Recepción',
  [WAREHOUSE_PENDING_WIPE]: 'Pendiente de Borrar',
  [WAREHOUSE_REPAIR]: 'Por Reparación',
  [WAREHOUSE_REPLACEMENT]: 'Bodega de Remplazo',
  [WAREHOUSE_REMARKETING]: 'Bodega Remarketing',
  [WAREHOUSE_VALUATION]: 'Bodega Valorización',
  [WAREHOUSE_HARVESTING]: 'Bodega Hardvesting',
  [WAREHOUSE_DESTRUCTION]: 'Bodega Destrucción',
}