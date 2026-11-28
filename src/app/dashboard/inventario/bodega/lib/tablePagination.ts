/** Opciones compartidas de paginación en tablas de bodega */
export const BODEGA_PAGE_SIZE_OPTIONS = [20, 30, 50] as const
export type BodegaPageSize = (typeof BODEGA_PAGE_SIZE_OPTIONS)[number]
export const DEFAULT_BODEGA_PAGE_SIZE: BodegaPageSize = 20