export type GlobalSerialSearchResult = {
  id: string
  serial: string
  internalTag: string | null
  manufacturer: string | null
  model: string | null
  assetType: string | null
  status: string
  statusLabel: string
  warehouseCode: string | null
  warehouseName: string | null
  href: string
}

export type GlobalSerialSearchPayload = {
  query: string
  results: GlobalSerialSearchResult[]
  error: string | null
}