export type SaleLineForComputerCount = {
  serial_number?: string | null
  asset_id?: string | null
  asset?: {
    serial_number?: string | null
    internal_tag?: string | null
    asset_type?: string | null
  } | null
  line_status?: string | null
}

const SOLD_ORDER_STATUSES = new Set([
  'confirmed',
  'paid',
  'shipped',
  'delivered',
  'partially_refunded',
])

/** Líneas con equipo serializado (excluye servicios y líneas anuladas / devueltas). */
export function countSaleComputersInOrder(
  items: SaleLineForComputerCount[] | null | undefined
): number {
  if (!items?.length) return 0
  return items.filter((it) => {
    const status = (it.line_status || '').toLowerCase()
    if (status === 'voided' || status === 'refunded') return false
    if (it.asset_id) return true
    const serial =
      (it.serial_number || '').trim() ||
      (it.asset?.serial_number || '').trim() ||
      (it.asset?.internal_tag || '').trim()
    return Boolean(serial)
  }).length
}

function isActiveSaleLine(it: SaleLineForComputerCount): boolean {
  const status = (it.line_status || '').toLowerCase()
  return status !== 'voided' && status !== 'refunded'
}

function isLaptopAssetType(assetType: string | null | undefined): boolean {
  const t = (assetType || '').trim().toLowerCase()
  return t === 'laptop' || t === 'laptops' || t === 'notebook' || t === 'portátil' || t === 'portatil'
}

/** Laptops vendidas en el período (órdenes confirmadas/entregadas, líneas activas). */
export function countLaptopsSoldInOrders(
  orders: Array<{ status: string; items?: SaleLineForComputerCount[] | null }> | null | undefined
): number {
  if (!orders?.length) return 0
  let total = 0
  for (const order of orders) {
    if (!SOLD_ORDER_STATUSES.has(order.status)) continue
    for (const item of order.items ?? []) {
      if (!isActiveSaleLine(item)) continue
      if (!isLaptopAssetType(item.asset?.asset_type)) continue
      total += 1
    }
  }
  return total
}